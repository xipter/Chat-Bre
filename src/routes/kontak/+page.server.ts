import { fail, redirect } from '@sveltejs/kit';
import type { ContactItem } from '#lib/data/contacts.js';
import {
	buildInitials,
	dbChannelToUi,
	dbSegmentToUi,
	formatLastInteraction,
	requireWorkspaceContext,
	uiChannelToDb,
	uiSegmentToDb
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);
	const tz = ctx.workspace.timezone || 'Asia/Jakarta';

	const { data } = await locals.supabase
		.from('contacts')
		.select('*')
		.eq('workspace_id', ctx.workspaceId)
		.order('last_interaction_at', { ascending: false, nullsFirst: false })
		.order('created_at', { ascending: false });

	const contacts: ContactItem[] = (data ?? []).map((row) => ({
		id: String(row.id),
		name: row.name,
		initials: row.initials,
		city: row.city || '-',
		phone: row.phone || '-',
		email: row.email || '-',
		channel: dbChannelToUi(row.primary_channel),
		segment: dbSegmentToUi(row.segment),
		lastInteraction: formatLastInteraction(row.last_interaction_at, tz)
	}));

	return {
		contacts
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();

		const name = String(formData.get('name') ?? '').trim();
		const city = String(formData.get('city') ?? '').trim();
		const phone = String(formData.get('phone') ?? '').trim();
		const email = String(formData.get('email') ?? '').trim();
		const channel = uiChannelToDb(String(formData.get('channel') ?? 'WhatsApp'));
		const segment = uiSegmentToDb(String(formData.get('segment') ?? 'Pelanggan'));

		if (!name || !phone) {
			return fail(400, {
				errorMessage: 'Nama lengkap dan nomor telepon wajib diisi.'
			});
		}

		const { error } = await locals.supabase.from('contacts').insert({
			workspace_id: ctx.workspaceId,
			name,
			initials: buildInitials(name),
			city: city || 'Jakarta',
			phone,
			email,
			primary_channel: channel,
			segment,
			last_interaction_at: new Date().toISOString()
		});

		if (error) {
			return fail(500, {
				errorMessage: 'Gagal menyimpan kontak baru ke database.'
			});
		}

		return { created: true };
	},

	openChat: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const contactId = Number(formData.get('contactId'));

		if (!Number.isInteger(contactId) || contactId <= 0) {
			return fail(400, { errorMessage: 'Kontak tidak valid.' });
		}

		const { data: existing } = await locals.supabase
			.from('conversations')
			.select('id')
			.eq('workspace_id', ctx.workspaceId)
			.eq('contact_id', contactId)
			.order('last_message_at', { ascending: false })
			.limit(1)
			.maybeSingle();

		if (existing) {
			redirect(303, `/?conversationId=${existing.id}`);
		}

		const { data: contact } = await locals.supabase
			.from('contacts')
			.select('id, primary_channel')
			.eq('id', contactId)
			.eq('workspace_id', ctx.workspaceId)
			.maybeSingle();

		if (!contact) {
			return fail(404, { errorMessage: 'Kontak tidak ditemukan.' });
		}

		const { data: created, error } = await locals.supabase
			.from('conversations')
			.insert({
				workspace_id: ctx.workspaceId,
				contact_id: contact.id,
				channel_type: contact.primary_channel,
				assigned_agent_id: ctx.userId,
				status: 'active'
			})
			.select('id')
			.single();

		if (error || !created) {
			return fail(500, { errorMessage: 'Gagal memulai percakapan baru.' });
		}

		redirect(303, `/?conversationId=${created.id}`);
	}
};
