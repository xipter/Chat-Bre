import { json, type RequestHandler } from '@sveltejs/kit';
import { createAdminClient } from '#lib/server/supabase.js';
import { cancelPairing } from '#lib/server/whatsapp/repository.js';
import { isWorkspaceAdmin, requireWorkspaceContext } from '#lib/server/workspace.js';

export const POST: RequestHandler = async ({ locals, params, setHeaders }) => {
	setHeaders({
		'cache-control': 'private, no-store, max-age=0',
		'referrer-policy': 'no-referrer'
	});

	const ctx = await requireWorkspaceContext(locals);
	if (!isWorkspaceAdmin(ctx.role)) {
		return json({ error: 'Akses ditolak.' }, { status: 403 });
	}

	const channelId = Number(params.channelId);
	if (!Number.isInteger(channelId) || channelId <= 0) {
		return json({ error: 'Kanal tidak valid.' }, { status: 400 });
	}

	const { data: channel, error: channelError } = await locals.supabase
		.from('channels')
		.select('id, provider')
		.eq('id', channelId)
		.eq('workspace_id', ctx.workspaceId)
		.maybeSingle();

	if (channelError) {
		return json({ error: 'Gagal memeriksa kanal.' }, { status: 500 });
	}
	if (!channel || channel.provider !== 'whatsapp') {
		return json({ error: 'Kanal WhatsApp tidak ditemukan.' }, { status: 404 });
	}

	try {
		const result = await cancelPairing(createAdminClient(), channel.id, ctx.userId);
		return json({ result });
	} catch {
		return json({ error: 'Gagal membatalkan pairing WhatsApp.' }, { status: 503 });
	}
};
