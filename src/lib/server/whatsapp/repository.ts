import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '#lib/types/database.types.js';

export type WhatsAppConnectionStatus =
	| 'disconnected'
	| 'qr_pending'
	| 'connecting'
	| 'connected'
	| 'reconnecting'
	| 'logged_out'
	| 'error';

export interface PairingCommand {
	command_id: number;
	channel_id: number;
	command: 'pair' | 'stop';
	requested_by: string | null;
}

export type PairingCancellationResult = 'stopping' | 'stopped' | 'connected' | 'not_pairing';

export interface PairingState {
	connection_status: WhatsAppConnectionStatus;
	qr_payload: string | null;
	qr_expires_at: string | null;
	last_connected_at: string | null;
	last_error_code: string | null;
}

const CONNECTION_STATUSES = new Set<string>([
	'disconnected',
	'qr_pending',
	'connecting',
	'connected',
	'reconnecting',
	'logged_out',
	'error'
]);

function isConnectionStatus(value: string): value is WhatsAppConnectionStatus {
	return CONNECTION_STATUSES.has(value);
}

function assertRpcSuccess(error: unknown, message: string): void {
	if (error) throw new Error(message);
}

export async function enqueuePairing(
	client: SupabaseClient<Database>,
	channelId: number,
	requestedBy: string
): Promise<number> {
	const { data, error } = await client.rpc('whatsapp_enqueue_pairing', {
		p_channel_id: channelId,
		p_requested_by: requestedBy
	});
	assertRpcSuccess(error, 'Could not queue WhatsApp pairing');
	if (typeof data !== 'number') throw new Error('WhatsApp pairing request was not accepted');
	return data;
}

export async function claimPairingCommand(
	client: SupabaseClient<Database>,
	workerId: string
): Promise<PairingCommand | null> {
	const { data, error } = await client.rpc('whatsapp_claim_pairing_command', {
		p_worker_id: workerId
	});
	assertRpcSuccess(error, 'Could not claim WhatsApp pairing work');
	const command = data?.[0];
	if (!command) return null;
	if (command.command !== 'pair' && command.command !== 'stop') {
		throw new Error('WhatsApp worker command is invalid');
	}
	return { ...command, command: command.command };
}

export async function cancelPairing(
	client: SupabaseClient<Database>,
	channelId: number,
	requestedBy: string
): Promise<PairingCancellationResult> {
	const { data, error } = await client.rpc('whatsapp_cancel_pairing', {
		p_channel_id: channelId,
		p_requested_by: requestedBy
	});
	assertRpcSuccess(error, 'Could not cancel WhatsApp pairing');
	if (
		data !== 'stopping' &&
		data !== 'stopped' &&
		data !== 'connected' &&
		data !== 'not_pairing'
	) {
		throw new Error('WhatsApp pairing cancellation returned an invalid state');
	}
	return data;
}

export async function isPairingCommandActive(
	client: SupabaseClient<Database>,
	commandId: number
): Promise<boolean> {
	const { data, error } = await client.rpc('whatsapp_is_pairing_command_active', {
		p_command_id: commandId
	});
	assertRpcSuccess(error, 'Could not verify WhatsApp pairing work');
	return data === true;
}

export async function finishPairingCommand(
	client: SupabaseClient<Database>,
	commandId: number,
	succeeded: boolean,
	errorCode: string | null = null
): Promise<void> {
	const { error } = await client.rpc('whatsapp_finish_pairing_command', {
		p_command_id: commandId,
		p_succeeded: succeeded,
		p_error_code: errorCode
	});
	assertRpcSuccess(error, 'Could not finish WhatsApp pairing work');
}

export async function acquireChannelLease(
	client: SupabaseClient<Database>,
	channelId: number,
	workerId: string,
	leaseToken: string
): Promise<boolean> {
	const { data, error } = await client.rpc('whatsapp_acquire_channel_lease', {
		p_channel_id: channelId,
		p_worker_id: workerId,
		p_lease_token: leaseToken,
		p_ttl_seconds: 45
	});
	assertRpcSuccess(error, 'Could not acquire WhatsApp channel lease');
	return data === true;
}

export async function renewChannelLease(
	client: SupabaseClient<Database>,
	channelId: number,
	leaseToken: string
): Promise<boolean> {
	const { data, error } = await client.rpc('whatsapp_renew_channel_lease', {
		p_channel_id: channelId,
		p_lease_token: leaseToken,
		p_ttl_seconds: 45
	});
	assertRpcSuccess(error, 'Could not renew WhatsApp channel lease');
	return data === true;
}

export async function releaseChannelLease(
	client: SupabaseClient<Database>,
	channelId: number,
	leaseToken: string
): Promise<void> {
	const { error } = await client.rpc('whatsapp_release_channel_lease', {
		p_channel_id: channelId,
		p_lease_token: leaseToken
	});
	assertRpcSuccess(error, 'Could not release WhatsApp channel lease');
}

export async function publishConnectionState(
	client: SupabaseClient<Database>,
	input: {
		channelId: number;
		leaseToken: string;
		status: WhatsAppConnectionStatus;
		qrPayload?: string | null;
		qrExpiresAt?: string | null;
		errorCode?: string | null;
		identifier?: string | null;
	}
): Promise<void> {
	const { error } = await client.rpc('whatsapp_publish_connection_state', {
		p_channel_id: input.channelId,
		p_lease_token: input.leaseToken,
		p_connection_status: input.status,
		p_qr_payload: input.qrPayload ?? null,
		p_qr_expires_at: input.qrExpiresAt ?? null,
		p_error_code: input.errorCode ?? null,
		p_identifier: input.identifier ?? null
	});
	assertRpcSuccess(error, 'Could not update WhatsApp connection state');
}

export async function getPairingState(
	client: SupabaseClient<Database>,
	channelId: number
): Promise<PairingState | null> {
	const { data, error } = await client.rpc('whatsapp_get_pairing_state', {
		p_channel_id: channelId
	});
	assertRpcSuccess(error, 'Could not read WhatsApp pairing state');
	const row = data?.[0];
	if (!row) return null;

	if (!isConnectionStatus(row.connection_status)) {
		throw new Error('WhatsApp connection status is invalid');
	}

	return {
		connection_status: row.connection_status,
		qr_payload: row.qr_payload,
		qr_expires_at: row.qr_expires_at,
		last_connected_at: row.last_connected_at,
		last_error_code: row.last_error_code
	};
}

export async function listChannelsWithAuth(
	client: SupabaseClient<Database>
): Promise<number[]> {
	const { data, error } = await client.rpc('whatsapp_list_channels_with_auth');
	assertRpcSuccess(error, 'Could not list WhatsApp sessions');
	return data ?? [];
}

export async function clearAuthState(
	client: SupabaseClient<Database>,
	channelId: number,
	leaseToken: string
): Promise<void> {
	const { error } = await client.rpc('whatsapp_clear_auth_state', {
		p_channel_id: channelId,
		p_lease_token: leaseToken
	});
	assertRpcSuccess(error, 'Could not clear WhatsApp authentication state');
}
