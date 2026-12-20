import {
	DEFAULT_CONNECTION_CONFIG,
	DisconnectReason,
	getCodeFromWSError,
	makeWASocket,
	type ConnectionState,
	type WASocket
} from '@whiskeysockets/baileys';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { randomUUID } from 'node:crypto';
import type { Database } from '#lib/types/database.types.js';
import { createWhatsAppAuthState, type WhatsAppAuthState } from './auth-state.js';
import { parseWhatsAppEncryptionKeys, type WhatsAppEncryptionKeys } from './crypto.js';
import { silentBaileysLogger } from './logger.js';
import {
	acquireChannelLease,
	claimPairingCommand,
	clearAuthState,
	finishPairingCommand,
	isPairingCommandActive,
	listChannelsWithAuth,
	publishConnectionState,
	releaseChannelLease,
	renewChannelLease,
	type PairingCommand,
	type WhatsAppConnectionStatus
} from './repository.js';

const LEASE_RENEW_INTERVAL_MS = 15_000;
const COMMAND_POLL_INTERVAL_MS = 2_000;
const QR_TTL_MS = 60_000;

interface ManagedChannel {
	channelId: number;
	leaseToken: string;
	auth: WhatsAppAuthState;
	commandId: number | null;
	socket: WASocket | null;
	heartbeat: ReturnType<typeof setInterval> | null;
	reconnectTimer: ReturnType<typeof setTimeout> | null;
	reconnectAttempt: number;
	generation: number;
	hasConnected: boolean;
	stopping: boolean;
}

function requiredEnvironmentValue(name: string): string {
	const value = process.env[name]?.trim();
	if (!value) throw new Error(`${name} environment variable is required`);
	return value;
}

function safeErrorCode(code: number | undefined): string {
	if (code === DisconnectReason.connectionReplaced) return 'connection_conflict';
	if (code === DisconnectReason.forbidden) return 'forbidden';
	if (code === DisconnectReason.multideviceMismatch) return 'device_mismatch';
	if (code === DisconnectReason.badSession) return 'bad_session';
	if (code === DisconnectReason.restartRequired) return 'restart_required';
	if (code === DisconnectReason.timedOut) return 'connection_timeout';
	return 'connection_lost';
}

function isTerminalDisconnect(code: number | undefined): boolean {
	return (
		code === DisconnectReason.connectionReplaced ||
		code === DisconnectReason.forbidden ||
		code === DisconnectReason.multideviceMismatch ||
		code === DisconnectReason.badSession
	);
}

function delay(milliseconds: number): Promise<void> {
	return new Promise((resolve) => setTimeout(resolve, milliseconds));
}

export class WhatsAppWorker {
	private readonly sessions = new Map<number, ManagedChannel>();
	private readonly workerId = `${process.env.HOSTNAME ?? 'worker'}-${randomUUID()}`;
	private stopping = false;

	constructor(
		private readonly client: SupabaseClient<Database>,
		private readonly encryptionKeys: WhatsAppEncryptionKeys
	) {}

	async run(): Promise<void> {
		await this.restoreStoredSessions();
		console.info(JSON.stringify({ event: 'whatsapp_worker_started', workerId: this.workerId }));

		while (!this.stopping) {
			try {
				const command = await claimPairingCommand(this.client, this.workerId);
				if (command) {
					if (command.command === 'stop') {
						await this.handleStopCommand(command);
					} else {
						await this.handlePairingCommand(command);
					}
				}
			} catch {
				console.error(JSON.stringify({ event: 'whatsapp_worker_poll_failed' }));
				await delay(5_000);
			}
			if (!this.stopping) await delay(COMMAND_POLL_INTERVAL_MS);
		}
	}

	async shutdown(): Promise<void> {
		if (this.stopping) return;
		this.stopping = true;

		await Promise.all([...this.sessions.values()].map((session) => this.stopSession(session, true)));
		console.info(JSON.stringify({ event: 'whatsapp_worker_stopped', workerId: this.workerId }));
	}

	private async restoreStoredSessions(): Promise<void> {
		const channelIds = await listChannelsWithAuth(this.client);
		for (const channelId of channelIds) {
			if (this.stopping) return;
			await this.openChannel(channelId, null, true);
		}
	}

	private async handlePairingCommand(command: PairingCommand): Promise<void> {
		await this.openChannel(command.channel_id, command.command_id, false);
	}

	private async openChannel(
		channelId: number,
		commandId: number | null,
		restoring: boolean
	): Promise<void> {
		if (this.sessions.has(channelId)) {
			if (commandId) await this.finishCommand(commandId, false, 'already_running');
			return;
		}

		const leaseToken = randomUUID();
		let leaseAcquired = false;
		try {
			leaseAcquired = await acquireChannelLease(
				this.client,
				channelId,
				this.workerId,
				leaseToken
			);
			if (!leaseAcquired) {
				if (commandId) await this.finishCommand(commandId, false, 'channel_owned');
				return;
			}

			const auth = await createWhatsAppAuthState(
				this.client,
				channelId,
				leaseToken,
				this.encryptionKeys
			);

			if (commandId && !(await isPairingCommandActive(this.client, commandId))) {
				await releaseChannelLease(this.client, channelId, leaseToken);
				return;
			}

			if (restoring && !auth.state.creds.me?.id) {
				await publishConnectionState(this.client, {
					channelId,
					leaseToken,
					status: 'disconnected',
					errorCode: null
				});
				await releaseChannelLease(this.client, channelId, leaseToken);
				return;
			}

			const session: ManagedChannel = {
				channelId,
				leaseToken,
				auth,
				commandId,
				socket: null,
				heartbeat: null,
				reconnectTimer: null,
				reconnectAttempt: 0,
				generation: 0,
				hasConnected: false,
				stopping: false
			};
			this.sessions.set(channelId, session);

			await publishConnectionState(this.client, {
				channelId,
				leaseToken,
				status: restoring ? 'reconnecting' : 'connecting'
			});
			this.startSocket(session);
			session.heartbeat = setInterval(() => {
				void this.renewSessionLease(session);
			}, LEASE_RENEW_INTERVAL_MS);
		} catch {
			if (commandId) await this.finishCommand(commandId, false, 'pairing_failed');
			console.error(
				JSON.stringify({ event: 'whatsapp_channel_start_failed', channelId })
			);
			if (leaseAcquired) {
				try {
					await publishConnectionState(this.client, {
						channelId,
						leaseToken,
						status: 'error',
						errorCode: 'pairing_failed'
					});
					await releaseChannelLease(this.client, channelId, leaseToken);
				} catch {
					console.error(
						JSON.stringify({ event: 'whatsapp_channel_cleanup_failed', channelId })
					);
				}
			}
			this.sessions.delete(channelId);
		}
	}

	private startSocket(session: ManagedChannel): void {
		const generation = ++session.generation;
		const socket = makeWASocket({
			...DEFAULT_CONNECTION_CONFIG,
			auth: session.auth.state,
			logger: silentBaileysLogger,
			markOnlineOnConnect: false,
			qrTimeout: QR_TTL_MS,
			syncFullHistory: false
		});
		session.socket = socket;

		socket.ev.on('creds.update', (update) => {
			void session.auth.persistCredentialsUpdate(update).catch(() => {
				console.error(
					JSON.stringify({
						event: 'whatsapp_credentials_persist_failed',
						channelId: session.channelId
					})
				);
				void this.failSession(session, 'auth_persistence_failed');
			});
		});

		socket.ev.on('connection.update', (update) => {
			void this.handleConnectionUpdate(session, generation, update).catch(() => {
				console.error(
					JSON.stringify({
						event: 'whatsapp_connection_update_failed',
						channelId: session.channelId
					})
				);
				void this.failSession(session, 'connection_state_failed');
			});
		});
	}

	private async handleConnectionUpdate(
		session: ManagedChannel,
		generation: number,
		update: Partial<ConnectionState>
	): Promise<void> {
		if (session.stopping || generation !== session.generation) return;

		if (update.qr) {
			await publishConnectionState(this.client, {
				channelId: session.channelId,
				leaseToken: session.leaseToken,
				status: 'qr_pending',
				qrPayload: update.qr,
				qrExpiresAt: new Date(Date.now() + QR_TTL_MS).toISOString()
			});
			return;
		}

		if (update.connection === 'connecting') {
			await this.publishStatus(session, 'connecting');
			return;
		}

		if (update.connection === 'open') {
			session.hasConnected = true;
			await session.auth.flush();
			await publishConnectionState(this.client, {
				channelId: session.channelId,
				leaseToken: session.leaseToken,
				status: 'connected',
				identifier: session.socket?.user?.id ?? session.auth.state.creds.me?.id ?? null
			});
			session.reconnectAttempt = 0;
			if (session.commandId) {
				await this.finishCommand(session.commandId, true);
				session.commandId = null;
			}
			return;
		}

		if (update.connection === 'close') {
			await this.handleSocketClose(session, update.lastDisconnect?.error);
		}
	}

	private async handleStopCommand(command: PairingCommand): Promise<void> {
		const session = this.sessions.get(command.channel_id);
		if (!session) {
			await this.finishCommand(command.command_id, true);
			return;
		}

		if (session.hasConnected) {
			try {
				await this.publishStatus(session, 'connected');
			} catch {
				console.error(
					JSON.stringify({
						event: 'whatsapp_pairing_cancel_restore_failed',
						channelId: session.channelId
					})
				);
			}
			await this.finishCommand(command.command_id, true);
			return;
		}

		try {
			await this.publishStatus(session, 'disconnected', 'pairing_cancelled');
		} catch {
			console.error(
				JSON.stringify({
					event: 'whatsapp_pairing_cancel_state_failed',
					channelId: session.channelId
				})
			);
		}
		if (session.hasConnected) {
			try {
				await this.publishStatus(session, 'connected');
			} catch {
				console.error(
					JSON.stringify({
						event: 'whatsapp_pairing_cancel_restore_failed',
						channelId: session.channelId
					})
				);
			}
			await this.finishCommand(command.command_id, true);
			return;
		}

		session.commandId = null;
		await this.stopSession(session, false);
		await this.finishCommand(command.command_id, true);
	}

	private async handleSocketClose(session: ManagedChannel, error?: Error): Promise<void> {
		if (session.stopping) return;

		const code = error ? getCodeFromWSError(error) : undefined;
		session.socket = null;
		await publishConnectionState(this.client, {
			channelId: session.channelId,
			leaseToken: session.leaseToken,
			status: 'disconnected',
			errorCode: safeErrorCode(code)
		});

		if (code === DisconnectReason.loggedOut) {
			await clearAuthState(this.client, session.channelId, session.leaseToken);
			await this.publishStatus(session, 'logged_out', 'logged_out');
			await this.finishCommandIfPending(session, 'logged_out');
			await this.stopSession(session, false);
			return;
		}

		if (isTerminalDisconnect(code)) {
			if (code === DisconnectReason.badSession) {
				await clearAuthState(this.client, session.channelId, session.leaseToken);
			}
			await this.publishStatus(session, 'error', safeErrorCode(code));
			await this.finishCommandIfPending(session, safeErrorCode(code));
			await this.stopSession(session, false);
			return;
		}

		const hasSession = Boolean(session.auth.state.creds.me?.id);
		if (!hasSession) {
			await this.publishStatus(session, 'disconnected', 'qr_expired');
			await this.finishCommandIfPending(session, 'qr_expired');
			await this.stopSession(session, false);
			return;
		}

		await this.publishStatus(session, 'reconnecting', safeErrorCode(code));
		this.scheduleReconnect(session, code === DisconnectReason.restartRequired);
	}

	private scheduleReconnect(session: ManagedChannel, immediate: boolean): void {
		if (session.stopping || session.reconnectTimer) return;
		const baseDelay = immediate
			? 100
			: Math.min(30_000, 1_000 * 2 ** Math.min(session.reconnectAttempt, 5));
		const delayMs = immediate ? baseDelay : Math.round(baseDelay * (0.8 + Math.random() * 0.4));
		session.reconnectAttempt += 1;
		session.reconnectTimer = setTimeout(() => {
			session.reconnectTimer = null;
			if (!session.stopping) {
				try {
					this.startSocket(session);
				} catch {
					console.error(
						JSON.stringify({
							event: 'whatsapp_reconnect_start_failed',
							channelId: session.channelId
						})
					);
					this.scheduleReconnect(session, false);
				}
			}
		}, delayMs);
	}

	private async renewSessionLease(session: ManagedChannel): Promise<void> {
		if (session.stopping) return;
		try {
			const renewed = await renewChannelLease(
				this.client,
				session.channelId,
				session.leaseToken
			);
			if (!renewed) {
				await this.stopSession(session, false);
			}
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_lease_renewal_failed', channelId: session.channelId })
			);
		}
	}

	private async publishStatus(
		session: ManagedChannel,
		status: WhatsAppConnectionStatus,
		errorCode: string | null = null
	): Promise<void> {
		await publishConnectionState(this.client, {
			channelId: session.channelId,
			leaseToken: session.leaseToken,
			status,
			errorCode
		});
	}

	private async finishCommand(
		commandId: number,
		succeeded: boolean,
		errorCode: string | null = null
	): Promise<void> {
		try {
			await finishPairingCommand(this.client, commandId, succeeded, errorCode);
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_command_finish_failed', commandId })
			);
		}
	}

	private async finishCommandIfPending(
		session: ManagedChannel,
		errorCode: string
	): Promise<void> {
		if (!session.commandId) return;
		await this.finishCommand(session.commandId, false, errorCode);
		session.commandId = null;
	}

	private async failSession(session: ManagedChannel, errorCode: string): Promise<void> {
		if (session.stopping) return;
		try {
			await this.publishStatus(session, 'error', errorCode);
			await this.finishCommandIfPending(session, errorCode);
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_session_failure_state_failed', channelId: session.channelId })
			);
		}
		await this.stopSession(session, false);
	}

	private async stopSession(session: ManagedChannel, graceful: boolean): Promise<void> {
		if (session.stopping) return;
		session.stopping = true;
		if (session.heartbeat) clearInterval(session.heartbeat);
		if (session.reconnectTimer) clearTimeout(session.reconnectTimer);

		if (graceful) {
			try {
				await this.publishStatus(session, 'reconnecting');
			} catch {
				console.error(
					JSON.stringify({
						event: 'whatsapp_shutdown_state_update_failed',
						channelId: session.channelId
					})
				);
			}
			await this.finishCommandIfPending(session, 'worker_shutdown');
		}

		try {
			await session.socket?.end(undefined);
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_socket_close_failed', channelId: session.channelId })
			);
		}

		try {
			await session.auth.flush();
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_session_flush_failed', channelId: session.channelId })
			);
		}

		try {
			await releaseChannelLease(this.client, session.channelId, session.leaseToken);
		} catch {
			console.error(
				JSON.stringify({ event: 'whatsapp_lease_release_failed', channelId: session.channelId })
			);
		}
		this.sessions.delete(session.channelId);
	}
}

const supabaseUrl = requiredEnvironmentValue('PUBLIC_SUPABASE_URL');
try {
	new URL(supabaseUrl);
} catch {
	throw new Error('PUBLIC_SUPABASE_URL must be a valid URL');
}

const client = createClient<Database>(
	supabaseUrl,
	requiredEnvironmentValue('SUPABASE_SECRET_KEY'),
	{
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			detectSessionInUrl: false
		}
	}
);
const worker = new WhatsAppWorker(
	client,
	parseWhatsAppEncryptionKeys(
		process.env.WHATSAPP_AUTH_ENCRYPTION_KEY,
		process.env.WHATSAPP_AUTH_ENCRYPTION_KEY_PREVIOUS
	)
);

process.once('SIGINT', () => void worker.shutdown());
process.once('SIGTERM', () => void worker.shutdown());

await worker.run();
