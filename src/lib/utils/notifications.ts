export function isAllowedPushEndpoint(endpoint: string): boolean {
	let parsed: URL;
	try {
		parsed = new URL(endpoint);
	} catch {
		return false;
	}

	if (parsed.protocol !== 'https:' || parsed.username || parsed.password || parsed.port) {
		return false;
	}

	const hostname = parsed.hostname.toLowerCase();
	return (
		hostname === 'fcm.googleapis.com' ||
		hostname === 'web.push.apple.com' ||
		hostname === 'updates.push.services.mozilla.com' ||
		hostname === 'push.services.mozilla.com' ||
		hostname.endsWith('.push.services.mozilla.com') ||
		hostname.endsWith('.notify.windows.com')
	);
}

export function toInternalNotificationUrl(url: string): string {
	if (!url.startsWith('/') || url.startsWith('//') || url.startsWith('/\\')) return '/';

	try {
		const parsed = new URL(url, 'https://chatbre.invalid');
		if (parsed.origin !== 'https://chatbre.invalid') return '/';
		return `${parsed.pathname}${parsed.search}${parsed.hash}`;
	} catch {
		return '/';
	}
}
