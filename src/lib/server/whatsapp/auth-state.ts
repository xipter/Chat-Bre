import {
	addTransactionCapability,
	initAuthCreds,
	makeCacheableSignalKeyStore,
	type AuthenticationCreds,
	type AuthenticationState,
	type SignalDataSet,
	type SignalDataType,
	type SignalDataTypeMap,
	type SignalKeyStore
} from '@whiskeysockets/baileys';
import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Json } from '#lib/types/database.types.js';
import {
	decryptWhatsAppStateWithKeyring,
	encryptWhatsAppState,
	type WhatsAppEncryptionKeys
} from './crypto.js';

const CREDS_TYPE = 'creds';
const CREDS_ID = '__creds__';
const SIGNAL_KEY_TYPES: SignalDataType[] = [
	'pre-key',
	'session',
	'sender-key',
	'sender-key-memory',
	'app-state-sync-key',
	'app-state-sync-version',
	'lid-mapping',
	'device-list',
	'tctoken',
	'identity-key',
	'message-secret'
];

const quietLogger = {
	level: 'silent',
	child() {
		return quietLogger;
	},
	trace() {},
	debug() {},
	info() {},
	warn() {},
	error() {}
};

interface EncryptedAuthRecord {
	record_id: string;
	encrypted_value: string;
}

interface PendingAuthWrite {
	record_type: string;
	record_id: string;
	encrypted_value: string | null;
}

export interface WhatsAppAuthState {
	state: AuthenticationState;
	persistCredentialsUpdate(update: Partial<AuthenticationCreds>): Promise<void>;
	flush(): Promise<void>;
}

export async function createWhatsAppAuthState(
	client: SupabaseClient<Database>,
	channelId: number,
	leaseToken: string,
	encryptionKeys: WhatsAppEncryptionKeys
): Promise<WhatsAppAuthState> {
	const getRecords = async (
		recordType: string,
		recordIds: string[]
	): Promise<EncryptedAuthRecord[]> => {
		const { data, error } = await client.rpc('whatsapp_get_auth_state', {
			p_channel_id: channelId,
			p_lease_token: leaseToken,
			p_record_type: recordType,
			p_record_ids: recordIds
		});
		if (error) {
			throw new Error('Failed to read WhatsApp authentication state');
		}
		return data ?? [];
	};

	const writeRecords = async (records: PendingAuthWrite[]): Promise<void> => {
		if (records.length === 0) return;
		const { error } = await client.rpc('whatsapp_write_auth_state', {
			p_channel_id: channelId,
			p_lease_token: leaseToken,
			p_records: records.map((record) => ({
				record_type: record.record_type,
				record_id: record.record_id,
				encrypted_value: record.encrypted_value
			})) satisfies Json
		});
		if (error) {
			throw new Error('Failed to persist WhatsApp authentication state');
		}
	};

	const credentialRows = await getRecords(CREDS_TYPE, [CREDS_ID]);
	const storedCredentials = credentialRows[0];
	const decodedCredentials = storedCredentials
		? decryptWhatsAppStateWithKeyring<AuthenticationCreds>(
				storedCredentials.encrypted_value,
				encryptionKeys,
				`${channelId}:${CREDS_TYPE}:${CREDS_ID}`
			)
		: { value: initAuthCreds(), usedPreviousKey: false };
	const creds = decodedCredentials.value;

	if (!storedCredentials) {
		await writeRecords([
			{
				record_type: CREDS_TYPE,
				record_id: CREDS_ID,
				encrypted_value: encryptWhatsAppState(
					creds,
					encryptionKeys.current,
					`${channelId}:${CREDS_TYPE}:${CREDS_ID}`
				)
			}
		]);
	} else if (decodedCredentials.usedPreviousKey) {
		await writeRecords([
			{
				record_type: CREDS_TYPE,
				record_id: CREDS_ID,
				encrypted_value: encryptWhatsAppState(
					creds,
					encryptionKeys.current,
					`${channelId}:${CREDS_TYPE}:${CREDS_ID}`
				)
			}
		]);
	}

	const keyStore: SignalKeyStore = {
		get: async <T extends SignalDataType>(
			type: T,
			ids: string[]
		): Promise<Record<string, SignalDataTypeMap[T]>> => {
			if (ids.length === 0) return {};

			const rows = await getRecords(type, ids);
			const result: Record<string, SignalDataTypeMap[T]> = {};
			const rotatedRecords: PendingAuthWrite[] = [];
			for (const row of rows) {
				const decoded = decryptWhatsAppStateWithKeyring<SignalDataTypeMap[T]>(
					row.encrypted_value,
					encryptionKeys,
					`${channelId}:${type}:${row.record_id}`
				);
				result[row.record_id] = decoded.value;
				if (decoded.usedPreviousKey) {
					rotatedRecords.push({
						record_type: type,
						record_id: row.record_id,
						encrypted_value: encryptWhatsAppState(
							decoded.value,
							encryptionKeys.current,
							`${channelId}:${type}:${row.record_id}`
						)
					});
				}
			}
			await writeRecords(rotatedRecords);
			return result;
		},
		set: async (data: SignalDataSet): Promise<void> => {
			const records: PendingAuthWrite[] = [];
			for (const [type, values] of Object.entries(data) as [
				SignalDataType,
				Record<string, unknown> | undefined
			][]) {
				if (!values) continue;

				for (const [id, value] of Object.entries(values)) {
					records.push({
						record_type: type,
						record_id: id,
						encrypted_value:
							value === null
								? null
								: encryptWhatsAppState(
										value,
										encryptionKeys.current,
										`${channelId}:${type}:${id}`
									)
					});
				}
			}

			await writeRecords(records);
		},
		listIds: async function* <T extends SignalDataType>(type: T): AsyncIterable<string> {
			const { data, error } = await client.rpc('whatsapp_list_auth_ids', {
				p_channel_id: channelId,
				p_lease_token: leaseToken,
				p_record_type: type
			});
			if (error) {
				throw new Error('Failed to list WhatsApp authentication keys');
			}
			for (const id of data ?? []) yield id;
		},
		list: async function* <T extends SignalDataType>(
			type: T
		): AsyncIterable<readonly [string, SignalDataTypeMap[T]]> {
			const listIds = keyStore.listIds;
			if (!listIds) throw new Error('WhatsApp authentication key listing is unavailable');
			for await (const id of listIds(type)) {
				const value = (await keyStore.get(type, [id]))[id];
				if (value !== undefined) yield [id, value] as const;
			}
		},
		clear: async (): Promise<void> => {
			const { error } = await client.rpc('whatsapp_clear_auth_state', {
				p_channel_id: channelId,
				p_lease_token: leaseToken
			});
			if (error) {
				throw new Error('Failed to clear WhatsApp authentication state');
			}
		}
	};

	const transactionKeys = addTransactionCapability(keyStore, quietLogger, {
		maxCommitRetries: 3,
		delayBetweenTriesMs: 200
	});

	if (encryptionKeys.previous.length > 0) {
		for (const type of SIGNAL_KEY_TYPES) {
			const listIds = keyStore.listIds;
			if (!listIds) throw new Error('WhatsApp authentication key listing is unavailable');
			const batch: string[] = [];

			const rotateBatch = async (): Promise<void> => {
				if (batch.length === 0) return;
				const rows = await getRecords(type, batch.splice(0));
				const rotatedRecords: PendingAuthWrite[] = [];
				for (const row of rows) {
					const decoded = decryptWhatsAppStateWithKeyring<SignalDataTypeMap[typeof type]>(
						row.encrypted_value,
						encryptionKeys,
						`${channelId}:${type}:${row.record_id}`
					);
					if (decoded.usedPreviousKey) {
						rotatedRecords.push({
							record_type: type,
							record_id: row.record_id,
							encrypted_value: encryptWhatsAppState(
								decoded.value,
								encryptionKeys.current,
								`${channelId}:${type}:${row.record_id}`
							)
						});
					}
				}
				await writeRecords(rotatedRecords);
			};

			for await (const id of listIds(type)) {
				batch.push(id);
				if (batch.length >= 100) await rotateBatch();
			}
			await rotateBatch();
		}
	}

	let credentialWrite = Promise.resolve();
	const persistCredentialsUpdate = (update: Partial<AuthenticationCreds>): Promise<void> => {
		credentialWrite = credentialWrite.then(async () => {
			Object.assign(creds, update);
			await writeRecords([
				{
					record_type: CREDS_TYPE,
					record_id: CREDS_ID,
					encrypted_value: encryptWhatsAppState(
						creds,
						encryptionKeys.current,
						`${channelId}:${CREDS_TYPE}:${CREDS_ID}`
					)
				}
			]);
		});
		return credentialWrite;
	};

	return {
		state: {
			creds,
			keys: makeCacheableSignalKeyStore(transactionKeys, quietLogger)
		},
		persistCredentialsUpdate,
		flush: () => credentialWrite
	};
}
