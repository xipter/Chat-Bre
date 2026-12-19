import { fail } from '@sveltejs/kit';
import type {
	ChannelProvider,
	ConnectedChannel,
	NotificationPreference,
	OdooIntegration,
	WorkspaceSettings
} from '#lib/data/settings.js';
import { TIMEZONE_OPTIONS as timezones } from '#lib/data/settings.js';
import { getVapidPublicKey } from '#lib/server/notifications.js';
import {
	formatLastInteraction,
	isWorkspaceAdmin,
	requireWorkspaceContext
} from '#lib/server/workspace.js';
import { isValidScheduleTime, parseScheduleDays } from '#lib/utils/work-hours.js';
import type { Actions, PageServerLoad } from './$types';

const VALID_PROVIDERS = new Set<ChannelProvider>(['whatsapp', 'email', 'instagram', 'facebook']);
const VALID_TIMEZONES = new Set<string>(timezones.map((item) => item.value));
const DAY_LABELS = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function isValidTimezone(value: string): boolean {
	if (!VALID_TIMEZONES.has(value)) return false;
	try {
		new Intl.DateTimeFormat('id-ID', { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

function formatBusinessSchedule(days: number[], start: string, end: string, timezone: string): string {
	const daySummary =
		days.length === 7 ? 'Setiap hari' : days.map((day) => DAY_LABELS[day - 1]).join(', ');
	const timezoneLabel = timezones.find((item) => item.value === timezone)?.label.match(/\(([^,]+)/)?.[1]
		?? timezone;
	return `${daySummary} pukul ${start.slice(0, 5)}–${end.slice(0, 5)} ${timezoneLabel}`;
}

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

	if (notifRes.error) {
		throw new Error(`Failed to load notification preferences: ${notifRes.error.message}`);
	}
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
		afterHoursSchedule: formatBusinessSchedule(
			ctx.workspace.business_days,
			ctx.workspace.business_hours_start,
			ctx.workspace.business_hours_end,
			ctx.workspace.timezone
		),
		businessDays: ctx.workspace.business_days,
		businessStartTime: ctx.workspace.business_hours_start.slice(0, 5),
		businessEndTime: ctx.workspace.business_hours_end.slice(0, 5),
		afterHoursReplyMessage: ctx.workspace.after_hours_message,
		afterHoursReplyCooldownMinutes: ctx.workspace.after_hours_cooldown_minutes,
		notificationSchedule: {
			enabled: notifRow?.schedule_enabled ?? false,
			days: notifRow?.schedule_days ?? [1, 2, 3, 4, 5],
			startTime: notifRow?.schedule_start.slice(0, 5) ?? '08:00',
			endTime: notifRow?.schedule_end.slice(0, 5) ?? '17:00',
			timezone: notifRow?.timezone ?? ctx.workspace.timezone,
			inAppEnabled: notifRow?.in_app_enabled ?? true,
			notifyOnAssignedIndividual: notifRow?.notify_on_assigned_individual ?? true,
			notifyOnAssignedTeam: notifRow?.notify_on_assigned_team ?? true
		},
		webhookUrl: ctx.workspace.webhook_url || 'https://api.chatbre.id/v1/webhooks/incoming',
		channels,
		odoo,
		notifications
	};

	return {
		settings,
		teams: (teamsRes.data ?? []).map((t) => ({ id: String(t.id), name: t.name })),
		canEditWorkspace,
		vapidPublicKey: getVapidPublicKey()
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
		const businessDays = parseScheduleDays(String(formData.get('businessDays') ?? ''));
		const businessStartTime = String(formData.get('businessStartTime') ?? '');
		const businessEndTime = String(formData.get('businessEndTime') ?? '');
		const afterHoursReplyMessage = String(formData.get('afterHoursReplyMessage') ?? '').trim();
		const afterHoursReplyCooldownMinutes = Number(
			formData.get('afterHoursReplyCooldownMinutes')
		);

		if (!name) {
			return fail(400, { errorMessage: 'Nama workspace tidak boleh kosong.' });
		}
		if (!isValidTimezone(timezone)) {
			return fail(400, { errorMessage: 'Zona waktu workspace tidak valid.' });
		}
		if (
			!businessDays?.length ||
			!isValidScheduleTime(businessStartTime) ||
			!isValidScheduleTime(businessEndTime)
		) {
			return fail(400, { errorMessage: 'Hari dan rentang jam kerja tidak valid.' });
		}
		if (
			afterHoursReplyMessage.length > 1000 ||
			(afterHoursAutoReply && !afterHoursReplyMessage) ||
			!Number.isInteger(afterHoursReplyCooldownMinutes) ||
			afterHoursReplyCooldownMinutes < 0 ||
			afterHoursReplyCooldownMinutes > 10080
		) {
			return fail(400, { errorMessage: 'Pesan atau cooldown balasan otomatis tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('workspaces')
			.update({
				name,
				timezone,
				round_robin_enabled: roundRobin,
				after_hours_auto_reply: afterHoursAutoReply,
				business_days: businessDays,
				business_hours_start: businessStartTime,
				business_hours_end: businessEndTime,
				after_hours_message: afterHoursReplyMessage,
				after_hours_cooldown_minutes: afterHoursReplyCooldownMinutes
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
		const scheduleDays = parseScheduleDays(String(formData.get('scheduleDays') ?? ''));
		const scheduleStartTime = String(formData.get('scheduleStartTime') ?? '');
		const scheduleEndTime = String(formData.get('scheduleEndTime') ?? '');
		const scheduleTimezone = String(
			formData.get('scheduleTimezone') ?? ctx.workspace.timezone
		).trim();

		if (
			!scheduleDays?.length ||
			!isValidScheduleTime(scheduleStartTime) ||
			!isValidScheduleTime(scheduleEndTime) ||
			!isValidTimezone(scheduleTimezone)
		) {
			return fail(400, { errorMessage: 'Jadwal notifikasi personal tidak valid.' });
		}

		const { error } = await locals.supabase.from('user_notification_preferences').upsert(
			{
				user_id: ctx.userId,
				workspace_id: ctx.workspaceId,
				sound_enabled: formData.get('sound_enabled') === '1',
				desktop_enabled: formData.get('desktop_enabled') === '1',
				sla_warning_enabled: formData.get('sla_warning_enabled') === '1',
				daily_digest_enabled: formData.get('daily_digest_enabled') === '1',
				in_app_enabled: formData.get('inAppEnabled') === '1',
				notify_on_assigned_individual:
					formData.get('notifyOnAssignedIndividual') === '1',
				notify_on_assigned_team: formData.get('notifyOnAssignedTeam') === '1',
				schedule_enabled: formData.get('scheduleEnabled') === '1',
				schedule_days: scheduleDays,
				schedule_start: scheduleStartTime,
				schedule_end: scheduleEndTime,
				timezone: scheduleTimezone
			},
			{ onConflict: 'user_id,workspace_id' }
		);

		if (error) {
			return fail(500, { errorMessage: 'Gagal menyimpan preferensi notifikasi.' });
		}

		return { saved: true };
	}
};
