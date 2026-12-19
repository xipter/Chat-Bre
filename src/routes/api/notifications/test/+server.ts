import { json, type RequestHandler } from '@sveltejs/kit';
import { createAdminClient } from '#lib/server/supabase.js';
import {
	NoPushSubscriptionError,
	PushTestDeliveryError,
	sendTestPush,
	VapidConfigurationError
} from '#lib/server/notifications.js';
import { requireWorkspaceContext } from '#lib/server/workspace.js';

export const POST: RequestHandler = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

	try {
		const sent = await sendTestPush(createAdminClient(), ctx.userId, ctx.workspaceId);
		return json({ success: true, sent });
	} catch (error) {
		if (error instanceof VapidConfigurationError) {
			return json({ error: 'Web Push belum dikonfigurasi oleh administrator.' }, { status: 503 });
		}
		if (error instanceof NoPushSubscriptionError) {
			return json({ error: 'Aktifkan notifikasi browser pada perangkat ini terlebih dahulu.' }, { status: 404 });
		}
		if (error instanceof PushTestDeliveryError) {
			return json({ error: 'Notifikasi push gagal dikirim ke perangkat terdaftar.' }, { status: 502 });
		}

		console.error('[chat-bre:push] Unexpected test push failure.', {
			userId: ctx.userId,
			error: error instanceof Error ? error.message : String(error)
		});
		return json({ error: 'Gagal mengirim notifikasi uji.' }, { status: 500 });
	}
};
