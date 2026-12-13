import { fail } from '@sveltejs/kit';
import type {
	ChannelProvider,
	ConnectedChannel,
	NotificationPreference,
	OdooIntegration,
	WorkspaceSettings
} from '#lib/data/settings.js';
import {
	formatLastInteraction,
	isWorkspaceAdmin,
	requireWorkspaceContext
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

const VALID_PROVIDERS = new Set<ChannelProvider>(['whatsapp', 'email', 'instagram', 'facebook']);

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);
	const tz = ctx.workspace.timezone || 'Asia/Jakarta';
	const canEditWorkspace = isWorkspaceAdmin(ctx.role);

	const [channelsRes, teamsRes, odooRes, notifRes] = await Promise.all([
		locals.supabase
			.from('channels')
			.select('*')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('teams')
			.select('id, name')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		canEditWorkspace
			? locals.supabase
					.from('workspace_integrations')
					.select('*')
					.eq('workspace_id', ctx.workspaceId)
					.eq('provider', 'odoo')
					.maybeSingle()
			: Promise.resolve({ data: null }),
		locals.supabase
			.from('user_notification_preferences')
			.select('*')
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', ctx.userId)
			.maybeSingle()
	]);

	const teamNameById = new Map((teamsRes.data ?? []).map((t) => [t.id, t.name]));

	const channels: ConnectedChannel[] = (channelsRes.data ?? [])
		.filter((ch) => VALID_PROVIDERS.has(ch.provider as ChannelProvider))
		.map((ch) => ({
			id: String(ch.id),
			provider: ch.provider as ChannelProvider,
			accountName: ch.account_name,
			identifier: ch.identifier,
			assignedTeam: ch.assigned_team_id
				? (teamNameById.get(ch.assigned_team_id) ?? 'Belum ditugaskan')
				: 'Belum ditugaskan',
			connected: ch.is_connected
		}));

	const odooRow = odooRes.data;
	const odoo: OdooIntegration = {
		connected: odooRow?.is_connected ?? false,
		url: odooRow?.base_url ?? '',
		database: odooRow?.database_name ?? '',
		username: odooRow?.username ?? '',
		apiKey: '',
		syncContacts: odooRow?.sync_contacts ?? true,
		syncSalesOrders: odooRow?.sync_sales_orders ?? true,
		lastSync: odooRow?.last_synced_at
			? formatLastInteraction(odooRow.last_synced_at, tz)
			: 'Belum pernah disinkronkan'
	};

	const notifRow = notifRes.data;
	const notifications: NotificationPreference[] = [
		{
			id: 'sound_enabled',
			title: 'Suara Pesan Baru',
			description: 'Putar nada notifikasi saat percakapan baru masuk ke kotak masuk.',
			enabled: notifRow?.sound_enabled ?? true
		},
		{
			id: 'desktop_enabled',
			title: 'Notifikasi Browser Desktop',
			description: 'Tampilkan popup notifikasi saat tab Chat Bre berjalan di latar belakang.',
			enabled: notifRow?.desktop_enabled ?? true
		},
		{
			id: 'sla_warning_enabled',
			title: 'Peringatan SLA Menunggu',
			description: 'Beri peringatan jika pesan pelanggan belum dibalas lebih dari 10 menit.',
			enabled: notifRow?.sla_warning_enabled ?? true
		},
		{
			id: 'daily_digest_enabled',
			title: 'Ringkasan Harian via Email',
			description: 'Kirim rekap performa percakapan setiap hari pukul 18:00 WIB.',
			enabled: notifRow?.daily_digest_enabled ?? false
		}
	];

	const settings: WorkspaceSettings = {
		workspaceName: ctx.workspace.name,
		timezone: ctx.workspace.timezone,
		roundRobin: ctx.workspace.round_robin_enabled,
		afterHoursAutoReply: ctx.workspace.after_hours_auto_reply,
		afterHoursSchedule:
			ctx.workspace.after_hours_schedule || 'Aktif Senin–Jumat pukul 17:00 – 08:00 WIB.',
		webhookUrl: ctx.workspace.webhook_url || 'https://api.chatbre.id/v1/webhooks/incoming',
		channels,
		odoo,
		notifications
	};

	return {
		settings,
		teams: (teamsRes.data ?? []).map((t) => ({ id: String(t.id), name: t.name })),
		canEditWorkspace
	};
};

export const actions: Actions = {
	saveGeneral: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat mengubah pengaturan workspace.' });
		}

		const formData = await request.formData();
		const name = String(formData.get('workspaceName') ?? '').trim();
		const timezone = String(formData.get('timezone') ?? 'Asia/Jakarta').trim();
		const roundRobin = formData.get('roundRobin') === '1';
		const afterHoursAutoReply = formData.get('afterHoursAutoReply') === '1';

		if (!name) {
			return fail(400, { errorMessage: 'Nama workspace tidak boleh kosong.' });
		}

		const { error } = await locals.supabase
			.from('workspaces')
			.update({
				name,
				timezone,
				round_robin_enabled: roundRobin,
				after_hours_auto_reply: afterHoursAutoReply
			})
			.eq('id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal menyimpan pengaturan umum.' });
		}

		return { saved: true };
	},

	addChannel: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat menambahkan kanal.' });
		}

		const formData = await request.formData();
		const provider = String(formData.get('provider') ?? 'whatsapp') as ChannelProvider;
		const accountName = String(formData.get('accountName') ?? '').trim();
		const identifier = String(formData.get('identifier') ?? '').trim();
		const teamId = Number(formData.get('assignedTeamId'));

		if (!VALID_PROVIDERS.has(provider) || !accountName || !identifier) {
			return fail(400, { errorMessage: 'Lengkapi jenis kanal, nama akun, dan identitas akun.' });
		}

		const { error } = await locals.supabase.from('channels').insert({
			workspace_id: ctx.workspaceId,
			provider,
			account_name: accountName,
			identifier,
			assigned_team_id: Number.isInteger(teamId) && teamId > 0 ? teamId : null,
			is_connected: true
		});

		if (error) {
			return fail(500, { errorMessage: 'Gagal menambahkan kanal baru.' });
		}

		return { saved: true };
	},

	toggleChannel: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat mengubah status kanal.' });
		}

		const formData = await request.formData();
		const channelId = Number(formData.get('channelId'));
		const connected = formData.get('connected') === '1';

		if (!Number.isInteger(channelId) || channelId <= 0) {
			return fail(400, { errorMessage: 'Kanal tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('channels')
			.update({ is_connected: connected })
			.eq('id', channelId)
			.eq('workspace_id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal memperbarui status kanal.' });
		}

		return { saved: true };
	},

	deleteChannel: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat menghapus kanal.' });
		}

		const formData = await request.formData();
		const channelId = Number(formData.get('channelId'));

		if (!Number.isInteger(channelId) || channelId <= 0) {
			return fail(400, { errorMessage: 'Kanal tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('channels')
			.delete()
			.eq('id', channelId)
			.eq('workspace_id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal menghapus kanal.' });
		}

		return { saved: true };
	},

	saveOdoo: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat mengatur integrasi Odoo.' });
		}

		const formData = await request.formData();
		const connected = formData.get('connected') === '1';
		const baseUrl = String(formData.get('url') ?? '').trim();
		const databaseName = String(formData.get('database') ?? '').trim();
		const username = String(formData.get('username') ?? '').trim();
		const syncContacts = formData.get('syncContacts') === '1';
		const syncSalesOrders = formData.get('syncSalesOrders') === '1';

		const { error } = await locals.supabase.from('workspace_integrations').upsert(
			{
				workspace_id: ctx.workspaceId,
				provider: 'odoo',
				is_connected: connected,
				base_url: baseUrl,
				database_name: databaseName,
				username,
				sync_contacts: syncContacts,
				sync_sales_orders: syncSalesOrders,
				last_synced_at: new Date().toISOString()
			},
			{ onConflict: 'workspace_id,provider' }
		);

		if (error) {
			return fail(500, { errorMessage: 'Gagal menyimpan konfigurasi Odoo.' });
		}

		return { saved: true };
	},

	saveNotifications: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();

		const { error } = await locals.supabase.from('user_notification_preferences').upsert(
			{
				user_id: ctx.userId,
				workspace_id: ctx.workspaceId,
				sound_enabled: formData.get('sound_enabled') === '1',
				desktop_enabled: formData.get('desktop_enabled') === '1',
				sla_warning_enabled: formData.get('sla_warning_enabled') === '1',
				daily_digest_enabled: formData.get('daily_digest_enabled') === '1'
			},
			{ onConflict: 'user_id,workspace_id' }
		);

		if (error) {
			return fail(500, { errorMessage: 'Gagal menyimpan preferensi notifikasi.' });
		}

		return { saved: true };
	}
};
