import { json, type RequestHandler } from '@sveltejs/kit';
import { readJsonObject } from '#lib/server/http.js';
import { processInboundCustomerMessage } from '#lib/server/inbound-messages.js';
import { isWorkspaceAdmin, requireWorkspaceContext } from '#lib/server/workspace.js';

const MAX_BODY_BYTES = 8_192;

export const POST: RequestHandler = async ({ request, locals }) => {
	const ctx = await requireWorkspaceContext(locals);
	if (!isWorkspaceAdmin(ctx.role)) {
		return json({ error: 'Hanya admin workspace yang dapat menjalankan simulasi.' }, { status: 403 });
	}

	const parsedBody = await readJsonObject(request, MAX_BODY_BYTES);
	if (!parsedBody.ok) {
		return json(
			{ error: parsedBody.reason === 'too_large' ? 'Ukuran request terlalu besar.' : 'Body JSON tidak valid.' },
			{ status: parsedBody.reason === 'too_large' ? 413 : 400 }
		);
	}

	const rawChannelId = parsedBody.body.channelId;
	if (
		rawChannelId !== undefined &&
		(typeof rawChannelId !== 'number' || !Number.isInteger(rawChannelId) || rawChannelId <= 0)
	) {
		return json({ error: 'ID kanal simulasi tidak valid.' }, { status: 400 });
	}
	const channelId =
		typeof rawChannelId === 'number' && Number.isInteger(rawChannelId) && rawChannelId > 0
			? rawChannelId
			: null;
	if (
		parsedBody.body.contactName !== undefined &&
		typeof parsedBody.body.contactName !== 'string'
	) {
		return json({ error: 'Nama kontak simulasi tidak valid.' }, { status: 400 });
	}
	if (parsedBody.body.message !== undefined && typeof parsedBody.body.message !== 'string') {
		return json({ error: 'Isi pesan simulasi tidak valid.' }, { status: 400 });
	}
	const contactName =
		typeof parsedBody.body.contactName === 'string'
			? parsedBody.body.contactName.trim()
			: 'Pelanggan Uji Notifikasi';
	const message =
		typeof parsedBody.body.message === 'string'
			? parsedBody.body.message.trim()
			: 'Ini adalah pesan simulasi untuk menguji routing dan notifikasi.';

	if (!contactName || contactName.length > 200 || !message || message.length > 1000) {
		return json({ error: 'Nama kontak atau isi pesan simulasi tidak valid.' }, { status: 400 });
	}

	let channelQuery = locals.supabase
		.from('channels')
		.select('id')
		.eq('workspace_id', ctx.workspaceId)
		.eq('is_connected', true)
		.order('created_at', { ascending: true })
		.limit(1);
	if (channelId) channelQuery = channelQuery.eq('id', channelId);

	const { data: channel, error: channelError } = await channelQuery.maybeSingle();
	if (channelError) {
		console.error('[chat-bre:notifications] Failed to load simulation channel.', {
			workspaceId: ctx.workspaceId,
			error: channelError.message
		});
		return json({ error: 'Gagal memuat kanal untuk simulasi.' }, { status: 500 });
	}
	if (!channel) {
		return json(
			{ error: 'Tambahkan atau aktifkan kanal terlebih dahulu untuk menjalankan simulasi.' },
			{ status: 409 }
		);
	}

	try {
		const result = await processInboundCustomerMessage({
			channelId: channel.id,
			contact: {
				name: contactName,
				externalId: `chatbre-simulation-${channel.id}`,
				phone: '+620000000000'
			},
			message,
			externalMessageId: `simulation-${crypto.randomUUID()}`
		});
		return json({
			success: true,
			conversationId: result.conversationId,
			autoReplySent: result.autoReplySent,
			warningCount: result.warnings.length,
			warnings: result.warnings.length
				? ['Pesan tersimpan, tetapi sebagian notifikasi atau balasan otomatis gagal diproses.']
				: []
		});
	} catch (error) {
		console.error('[chat-bre:notifications] Inbound message simulation failed.', {
			workspaceId: ctx.workspaceId,
			channelId: channel.id,
			error: error instanceof Error ? error.message : String(error)
		});
		return json({ error: 'Gagal menjalankan simulasi pesan masuk.' }, { status: 500 });
	}
};
