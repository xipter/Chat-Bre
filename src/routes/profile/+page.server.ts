import { fail } from '@sveltejs/kit';
import type { ProfileData } from '#lib/data/settings.js';
import { TIMEZONE_OPTIONS } from '#lib/data/settings.js';
import { getVapidPublicKey } from '#lib/server/notifications.js';
import {
	buildInitials,
	dbPresenceToUi,
	dbRoleToUi,
	requireWorkspaceContext,
	uiPresenceToDb
} from '#lib/server/workspace.js';
import { isValidScheduleTime, parseScheduleDays } from '#lib/utils/work-hours.js';
import type { Actions, PageServerLoad } from './$types';

const VALID_TIMEZONES = new Set<string>(TIMEZONE_OPTIONS.map((item) => item.value));

function isValidTimezone(value: string): boolean {
	if (!VALID_TIMEZONES.has(value)) return false;
	try {
		new Intl.DateTimeFormat('id-ID', { timeZone: value });
		return true;
	} catch {
		return false;
	}
}

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

	const [teamMemberRes, resolvedCountRes, notificationRes] = await Promise.all([
		locals.supabase
			.from('team_members')
			.select('team_id')
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', ctx.userId)
			.limit(1)
			.maybeSingle(),
		locals.supabase
			.from('conversations')
			.select('id', { count: 'exact', head: true })
			.eq('workspace_id', ctx.workspaceId)
			.eq('assigned_agent_id', ctx.userId)
			.eq('status', 'resolved'),
		locals.supabase
			.from('user_notification_preferences')
			.select(
				'sound_enabled, desktop_enabled, sla_warning_enabled, daily_digest_enabled, in_app_enabled, notify_on_assigned_individual, notify_on_assigned_team, schedule_enabled, schedule_days, schedule_start, schedule_end, timezone'
			)
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', ctx.userId)
			.maybeSingle()
	]);
	if (notificationRes.error) {
		throw new Error(`Failed to load profile notification preferences: ${notificationRes.error.message}`);
	}

	let teamName = ctx.workspace.name;
	if (teamMemberRes.data?.team_id) {
		const { data: team } = await locals.supabase
			.from('teams')
			.select('name')
			.eq('id', teamMemberRes.data.team_id)
			.maybeSingle();
		if (team?.name) teamName = team.name;
	}

	const profile: ProfileData = {
		fullName: ctx.profile.full_name,
		initials: ctx.profile.initials,
		email: ctx.profile.email,
		phone: ctx.profile.phone,
		role: ctx.jobTitle || dbRoleToUi(ctx.role),
		team: teamName,
		status: dbPresenceToUi(ctx.profile.presence_status),
		twoFactorEnabled: false,
		stats: {
			resolved: String(resolvedCountRes.count ?? 0),
			rating: '98%',
			responseTime: '2m'
		}
	};

	return {
		profile,
		notificationSettings: {
			soundEnabled: notificationRes.data?.sound_enabled ?? true,
			desktopEnabled: notificationRes.data?.desktop_enabled ?? true,
			slaWarningEnabled: notificationRes.data?.sla_warning_enabled ?? true,
			dailyDigestEnabled: notificationRes.data?.daily_digest_enabled ?? false,
			inAppEnabled: notificationRes.data?.in_app_enabled ?? true,
			notifyOnAssignedIndividual:
				notificationRes.data?.notify_on_assigned_individual ?? true,
			notifyOnAssignedTeam: notificationRes.data?.notify_on_assigned_team ?? true,
			scheduleEnabled: notificationRes.data?.schedule_enabled ?? false,
			scheduleDays: notificationRes.data?.schedule_days ?? [1, 2, 3, 4, 5],
			scheduleStartTime: notificationRes.data?.schedule_start.slice(0, 5) ?? '08:00',
			scheduleEndTime: notificationRes.data?.schedule_end.slice(0, 5) ?? '17:00',
			scheduleTimezone: notificationRes.data?.timezone ?? ctx.workspace.timezone
		},
		vapidPublicKey: getVapidPublicKey()
	};
};

export const actions: Actions = {
	save: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const verifiedUser = await locals.safeGetUser();
		if (!verifiedUser) {
			return fail(401, { errorMessage: 'Sesi tidak valid. Silakan masuk ulang.' });
		}

		const formData = await request.formData();
		const fullName = String(formData.get('fullName') ?? '').trim();
		const phone = String(formData.get('phone') ?? '').trim();
		const status = uiPresenceToDb(String(formData.get('status') ?? 'Online'));

		if (!fullName) {
			return fail(400, { errorMessage: 'Nama lengkap wajib diisi.' });
		}

		const initials = buildInitials(fullName);

		const { error } = await locals.supabase
			.from('profiles')
			.update({
				full_name: fullName,
				initials,
				phone,
				presence_status: status
			})
			.eq('id', ctx.userId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal memperbarui profil Anda.' });
		}

		await locals.supabase.auth.updateUser({
			data: { full_name: fullName }
		});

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
			console.error('[chat-bre:profile] Failed to save notification preferences.', {
				userId: ctx.userId,
				error: error.message
			});
			return fail(500, { errorMessage: 'Gagal menyimpan preferensi notifikasi.' });
		}

		return { savedNotifications: true };
	}
};
