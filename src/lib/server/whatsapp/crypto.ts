import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { BufferJSON } from '@whiskeysockets/baileys';

const KEY_BYTES = 32;
const IV_BYTES = 12;

export interface WhatsAppEncryptionKeys {
	current: Buffer;
	previous: Buffer[];
}

export function parseWhatsAppEncryptionKey(value: string | undefined): Buffer {
	if (!value) {
		throw new Error('WHATSAPP_AUTH_ENCRYPTION_KEY is required');
	}

	const normalized = value.trim();
	const key = Buffer.from(normalized, 'base64');
	if (key.length !== KEY_BYTES || key.toString('base64') !== normalized) {
		throw new Error('WHATSAPP_AUTH_ENCRYPTION_KEY must be a base64-encoded 32-byte key');
	}

	return key;
}

export function parseWhatsAppEncryptionKeys(
	currentValue: string | undefined,
	previousValue?: string
): WhatsAppEncryptionKeys {
	const current = parseWhatsAppEncryptionKey(currentValue);
	const previous = previousValue?.trim() ? [parseWhatsAppEncryptionKey(previousValue)] : [];
	if (previous.some((key) => key.equals(current))) {
		throw new Error('Current and previous WhatsApp encryption keys must differ');
	}
	return { current, previous };
}

export function encryptWhatsAppState(
	value: unknown,
	key: Buffer,
	associatedData: string
): string {
	const serialized = JSON.stringify(value, BufferJSON.replacer);
	if (serialized === undefined) {
		throw new Error('WhatsApp session value could not be serialized');
	}

	const iv = randomBytes(IV_BYTES);
	const cipher = createCipheriv('aes-256-gcm', key, iv);
	cipher.setAAD(Buffer.from(associatedData));
	const ciphertext = Buffer.concat([cipher.update(serialized, 'utf8'), cipher.final()]);

	return [
		'v1',
		iv.toString('base64'),
		cipher.getAuthTag().toString('base64'),
		ciphertext.toString('base64')
	].join('.');
}

export function decryptWhatsAppState<T>(
	encrypted: string,
	key: Buffer,
	associatedData: string
): T {
	return decryptWithSingleKey<T>(encrypted, key, associatedData);
}

export function decryptWhatsAppStateWithKeyring<T>(
	encrypted: string,
	keys: WhatsAppEncryptionKeys,
	associatedData: string
): { value: T; usedPreviousKey: boolean } {
	try {
		return {
			value: decryptWithSingleKey<T>(encrypted, keys.current, associatedData),
			usedPreviousKey: false
		};
	} catch {
		for (const previous of keys.previous) {
			try {
				return {
					value: decryptWithSingleKey<T>(encrypted, previous, associatedData),
					usedPreviousKey: true
				};
			} catch {
				continue;
			}
		}
		throw new Error('WhatsApp session record could not be decrypted');
	}
}

function decryptWithSingleKey<T>(encrypted: string, key: Buffer, associatedData: string): T {
	const [version, encodedIv, encodedTag, encodedCiphertext, extra] = encrypted.split('.');
	if (
		version !== 'v1' ||
		!encodedIv ||
		!encodedTag ||
		!encodedCiphertext ||
		extra !== undefined
	) {
		throw new Error('WhatsApp session record has an unsupported format');
	}

	try {
		const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(encodedIv, 'base64'));
		decipher.setAAD(Buffer.from(associatedData));
		decipher.setAuthTag(Buffer.from(encodedTag, 'base64'));
		const plaintext = Buffer.concat([
			decipher.update(Buffer.from(encodedCiphertext, 'base64')),
			decipher.final()
		]).toString('utf8');

		return JSON.parse(plaintext, BufferJSON.reviver) as T;
	} catch {
		throw new Error('WhatsApp session record could not be decrypted');
	}
}
