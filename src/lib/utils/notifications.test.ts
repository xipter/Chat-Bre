import { describe, expect, test } from 'bun:test';
import { isAllowedPushEndpoint, toInternalNotificationUrl } from './notifications.js';

describe('toInternalNotificationUrl', () => {
	test('keeps safe same-origin app paths and query parameters', () => {
		expect(toInternalNotificationUrl('/?conversationId=42')).toBe('/?conversationId=42');
		expect(toInternalNotificationUrl('/percakapan?scope=all#chat')).toBe(
			'/percakapan?scope=all#chat'
		);
	});

	test('rejects external and protocol-relative URLs', () => {
		expect(toInternalNotificationUrl('https://evil.example')).toBe('/');
		expect(toInternalNotificationUrl('//evil.example/path')).toBe('/');
		expect(toInternalNotificationUrl('/\\evil.example')).toBe('/');
	});
});

describe('isAllowedPushEndpoint', () => {
	test('allows HTTPS browser push service endpoints', () => {
		expect(isAllowedPushEndpoint('https://fcm.googleapis.com/fcm/send/token')).toBe(true);
		expect(
			isAllowedPushEndpoint('https://updates.push.services.mozilla.com/wpush/v2/token')
		).toBe(true);
		expect(isAllowedPushEndpoint('https://web.push.apple.com/token')).toBe(true);
	});

	test('rejects non-HTTPS and arbitrary hosts', () => {
		expect(isAllowedPushEndpoint('http://fcm.googleapis.com/fcm/send/token')).toBe(false);
		expect(isAllowedPushEndpoint('https://127.0.0.1/latest/meta-data')).toBe(false);
		expect(isAllowedPushEndpoint('https://attacker.example/push')).toBe(false);
	});
});
