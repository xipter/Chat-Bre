import { self } from '$app/service-worker';

type PushPayload = {
	title?: unknown;
	body?: unknown;
	url?: unknown;
	notification?: {
		title?: unknown;
		body?: unknown;
		url?: unknown;
	};
	data?: {
		url?: unknown;
	};
};

self.addEventListener('install', (event) => {
	event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
	event.waitUntil(self.clients.claim());
});

self.addEventListener('push', (event) => {
	const payload = parsePayload(event.data);
	const title = asText(payload.notification?.title ?? payload.title) || 'New notification';
	const body = asText(payload.notification?.body ?? payload.body);
	const url = payload.data?.url ?? payload.notification?.url ?? payload.url;

	event.waitUntil(
		self.registration.showNotification(title, {
			body,
			data: { url: safeSameOriginUrl(url) }
		})
	);
});

self.addEventListener('notificationclick', (event) => {
	event.notification.close();
	const targetUrl = safeSameOriginUrl(event.notification.data?.url);

	event.waitUntil(
		(async () => {
			const windows = await self.clients.matchAll({
				type: 'window',
				includeUncontrolled: true
			});

			for (const client of windows) {
				if (new URL(client.url).origin !== self.location.origin) continue;

				if ('navigate' in client && typeof client.navigate === 'function') {
					await client.navigate(targetUrl);
				}
				await client.focus();
				return;
			}

			await self.clients.openWindow(targetUrl);
		})()
	);
});

function parsePayload(data: PushMessageData | null): PushPayload {
	if (!data) return {};

	try {
		const value: unknown = data.json();
		return typeof value === 'object' && value !== null ? (value as PushPayload) : {};
	} catch {
		return { body: data.text() };
	}
}

function asText(value: unknown): string {
	return typeof value === 'string' ? value : '';
}

function safeSameOriginUrl(value: unknown): string {
	if (typeof value !== 'string' || value.length === 0) return self.location.origin;

	try {
		const url = new URL(value, self.location.origin);
		return url.origin === self.location.origin ? url.href : self.location.origin;
	} catch {
		return self.location.origin;
	}
}
