import { fail } from '@sveltejs/kit';
import type { MessageTemplateItem } from '#lib/data/templates.js';
import {
	dbCategoryToUi,
	requireWorkspaceContext,
	uiCategoryToDb
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

	const { data } = await locals.supabase
		.from('message_templates')
		.select('*')
		.eq('workspace_id', ctx.workspaceId)
		.order('usage_count', { ascending: false })
		.order('created_at', { ascending: false });

	const templates: MessageTemplateItem[] = (data ?? []).map((row) => ({
		id: String(row.id),
		shortcut: row.shortcut,
		title: row.title,
		body: row.body,
		category: dbCategoryToUi(row.category),
		usageCount: row.usage_count,
		tone: (row.tone as 'success' | 'brand' | 'warning') || 'brand'
	}));

	return {
		templates
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();

		const rawId = String(formData.get('id') ?? '').trim();
		const rawShortcut = String(formData.get('shortcut') ?? '').trim();
		const title = String(formData.get('title') ?? '').trim();
		const body = String(formData.get('body') ?? '').trim();
		const category = uiCategoryToDb(String(formData.get('category') ?? 'Umum'));

		if (!title || !body) {
			return fail(400, { errorMessage: 'Judul dan isi pesan template wajib diisi.' });
		}

		const normalizedShortcut = rawShortcut.startsWith('/')
			? rawShortcut.toLowerCase()
			: `/${(rawShortcut || 'template').toLowerCase()}`;
		const tone = category === 'pembayaran' ? 'brand' : category === 'pengiriman' ? 'brand' : 'success';

		if (rawId) {
			const id = Number(rawId);
			if (!Number.isInteger(id) || id <= 0) {
				return fail(400, { errorMessage: 'ID template tidak valid.' });
			}

			const { error } = await locals.supabase
				.from('message_templates')
				.update({
					shortcut: normalizedShortcut,
					title,
					body,
					category,
					tone
				})
				.eq('id', id)
				.eq('workspace_id', ctx.workspaceId);

			if (error) {
				return fail(400, {
					errorMessage:
						error.code === '23505'
							? `Shortcut ${normalizedShortcut} sudah digunakan oleh template lain.`
							: 'Gagal memperbarui template.'
				});
			}

			return { saved: true };
		}

		const { error } = await locals.supabase.from('message_templates').insert({
			workspace_id: ctx.workspaceId,
			shortcut: normalizedShortcut,
			title,
			body,
			category,
			tone,
			created_by: ctx.userId
		});

		if (error) {
			return fail(400, {
				errorMessage:
					error.code === '23505'
						? `Shortcut ${normalizedShortcut} sudah ada. Gunakan shortcut lain.`
						: 'Gagal membuat template baru.'
			});
		}

		return { saved: true };
	},

	incrementUsage: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const id = Number(formData.get('id'));

		if (!Number.isInteger(id) || id <= 0) {
			return fail(400, { errorMessage: 'ID template tidak valid.' });
		}

		const { data: current } = await locals.supabase
			.from('message_templates')
			.select('usage_count')
			.eq('id', id)
			.eq('workspace_id', ctx.workspaceId)
			.maybeSingle();

		if (current) {
			await locals.supabase
				.from('message_templates')
				.update({ usage_count: current.usage_count + 1 })
				.eq('id', id)
				.eq('workspace_id', ctx.workspaceId);
		}

		return { copied: true };
	}
};
