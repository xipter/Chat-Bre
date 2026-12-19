import { json, type RequestHandler } from '@sveltejs/kit';
import { readJsonObject } from '#lib/server/http.js';
import { isAllowedPushEndpoint } from '#lib/utils/notifications.js';
import { requireWorkspaceContext } from '#lib/server/workspace.js';

const MAX_BODY_BYTES = 16_384;

function isBase64Url(value: unknown, minLength: number, maxLength: number): value is string {
	return (
		typeof value === 'string' &&
		value.length >= minLength &&
		value.length <= maxLength &&
		/^[A-Za-z0-9_-]+$/.test(value)
	);
}

export const POST: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireWorkspaceContext(locals);
	const parsedBody = await readJsonObject(request, MAX_BODY_BYTES);
	if (!parsedBody.ok) {
		return json(
			{ error: parsedBody.reason === 'too_large' ? 'Ukuran request terlalu besar.' : 'Body JSON tidak valid.' },
			{ status: parsedBody.reason === 'too_large' ? 413 : 400 }
		);
	}
	const body = parsedBody.body;
	const subscription =
		body?.subscription && typeof body.subscription === 'object'
			? (body.subscription as Record<string, unknown>)
			: null;
	const keys =
		subscription?.keys && typeof subscription.keys === 'object'
			? (subscription.keys as Record<string, unknown>)
			: null;

	const endpoint = subscription?.endpoint;
	const p256dh = keys?.p256dh;
	const authKey = keys?.auth;
	if (
		!subscription ||
		typeof endpoint !== 'string' ||
		endpoint.length > 2048 ||
		!isAllowedPushEndpoint(endpoint) ||
		!isBase64Url(p256dh, 20, 256) ||
		!isBase64Url(authKey, 8, 128)
	) {
		return json({ error: 'Data langganan push tidak valid.' }, { status: 400 });
	}

	const { error } = await locals.supabase.from('push_subscriptions').upsert(
		{
			user_id: ctx.userId,
			workspace_id: ctx.workspaceId,
			endpoint,
			p256dh,
			auth: authKey,
			user_agent: request.headers.get('user-agent')?.slice(0, 512) ?? ''
		},
		{ onConflict: 'endpoint' }
	);
	if (error) {
		console.error('[chat-bre:push] Failed to save browser subscription.', {
			userId: ctx.userId,
			error: error.message
		});
		return json({ error: 'Gagal menyimpan langganan notifikasi browser.' }, { status: 500 });
	}

	return json({ success: true });
};

export const DELETE: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireWorkspaceContext(locals);
	const parsedBody = await readJsonObject(request, MAX_BODY_BYTES);
	if (!parsedBody.ok) {
		return json(
			{ error: parsedBody.reason === 'too_large' ? 'Ukuran request terlalu besar.' : 'Body JSON tidak valid.' },
			{ status: parsedBody.reason === 'too_large' ? 413 : 400 }
		);
	}
	const body = parsedBody.body;
	const endpoint = body?.endpoint;
	if (typeof endpoint !== 'string' || endpoint.length > 2048 || !isAllowedPushEndpoint(endpoint)) {
		return json({ error: 'Endpoint push tidak valid.' }, { status: 400 });
	}

	const { error } = await locals.supabase
		.from('push_subscriptions')
		.delete()
		.eq('endpoint', endpoint)
		.eq('user_id', ctx.userId)
		.eq('workspace_id', ctx.workspaceId);
	if (error) {
		console.error('[chat-bre:push] Failed to remove browser subscription.', {
			userId: ctx.userId,
			error: error.message
		});
		return json({ error: 'Gagal menghapus langganan notifikasi browser.' }, { status: 500 });
	}

	return json({ success: true });
};
