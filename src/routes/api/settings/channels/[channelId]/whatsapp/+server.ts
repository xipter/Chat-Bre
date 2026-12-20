import { json, type RequestHandler } from '@sveltejs/kit';
import QRCode from 'qrcode';
import { createAdminClient } from '#lib/server/supabase.js';
import { getPairingState } from '#lib/server/whatsapp/repository.js';
import { isWorkspaceAdmin, requireWorkspaceContext } from '#lib/server/workspace.js';

export const GET: RequestHandler = async ({ locals, params, setHeaders }) => {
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

	let pairingState;
	try {
		pairingState = await getPairingState(createAdminClient(), channel.id);
	} catch {
		return json({ error: 'Status pairing tidak tersedia.' }, { status: 503 });
	}

	if (!pairingState) {
		return json({ error: 'Status pairing tidak tersedia.' }, { status: 503 });
	}

	let qrDataUrl: string | null = null;
	if (
		pairingState.qr_payload &&
		pairingState.qr_expires_at &&
		new Date(pairingState.qr_expires_at).getTime() > Date.now()
	) {
		try {
			qrDataUrl = await QRCode.toDataURL(pairingState.qr_payload, {
				errorCorrectionLevel: 'M',
				margin: 1,
				width: 280
			});
		} catch {
			return json({ error: 'QR pairing gagal dibuat.' }, { status: 500 });
		}
	}

	return json({
		connectionStatus: pairingState.connection_status,
		qrDataUrl,
		qrExpiresAt: qrDataUrl ? pairingState.qr_expires_at : null,
		lastConnectedAt: pairingState.last_connected_at,
		errorCode: pairingState.last_error_code
	});
};
