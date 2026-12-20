import { describe, expect, test } from 'bun:test';
import {
	decryptWhatsAppState,
	decryptWhatsAppStateWithKeyring,
	encryptWhatsAppState,
	parseWhatsAppEncryptionKey,
	parseWhatsAppEncryptionKeys
} from './crypto.js';

describe('WhatsApp session encryption', () => {
	const key = Buffer.alloc(32, 7);

	test('preserves binary state and binds ciphertext to its record identity', () => {
		const value = { key: Buffer.from([1, 2, 3]), nested: { ok: true } };
		const encrypted = encryptWhatsAppState(value, key, '12:session:abc');

		expect(decryptWhatsAppState<typeof value>(encrypted, key, '12:session:abc')).toEqual(value);
		expect(() => decryptWhatsAppState(encrypted, key, '13:session:abc')).toThrow(
			'WhatsApp session record could not be decrypted'
		);
	});

	test('requires an exact 32-byte base64 key', () => {
		expect(parseWhatsAppEncryptionKey(key.toString('base64'))).toEqual(key);
		expect(() => parseWhatsAppEncryptionKey('short')).toThrow(
			'WHATSAPP_AUTH_ENCRYPTION_KEY must be a base64-encoded 32-byte key'
		);
	});

	test('supports decrypting the previous key while a session is being rotated', () => {
		const previousKey = Buffer.alloc(32, 3);
		const encrypted = encryptWhatsAppState({ linked: true }, previousKey, '21:creds:__creds__');
		const result = decryptWhatsAppStateWithKeyring(
			encrypted,
			{ current: key, previous: [previousKey] },
			'21:creds:__creds__'
		);

		expect(result.value).toEqual({ linked: true });
		expect(result.usedPreviousKey).toBe(true);
		expect(() => parseWhatsAppEncryptionKeys(key.toString('base64'), key.toString('base64'))).toThrow(
			'Current and previous WhatsApp encryption keys must differ'
		);
	});
});
