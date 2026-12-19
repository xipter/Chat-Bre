import type { ShellUser } from '#lib/data/shell.js';
import {
	dbPresenceToUi,
	dbRoleToUi,
	getActiveWorkspaceContext
} from '#lib/server/workspace.js';
import { toInternalNotificationUrl } from '#lib/utils/notifications.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const ctx = await getActiveWorkspaceContext(locals);

	let shellUser: ShellUser | null = null;
	let inboxUnreadTotal = 0;
	let notificationContext: {
		userId: string;
		workspaceId: number;
		preferences: {
			inAppEnabled: boolean;
			soundEnabled: boolean;
			desktopEnabled: boolean;
			scheduleEnabled: boolean;
			scheduleDays: number[];
			scheduleStartTime: string;
			scheduleEndTime: string;
			scheduleTimezone: string;
		};
		unreadCount: number;
		notifications: {
			id: number;
			title: string;
			body: string;
			url: string;
			isRead: boolean;
			createdAt: string;
		}[];
	} | null = null;

	if (ctx) {
		shellUser = {
			name: ctx.profile.full_name,
			initials: ctx.profile.initials,
			email: ctx.profile.email,
			role: ctx.jobTitle || dbRoleToUi(ctx.role),
			team: ctx.workspace.name,
			status: dbPresenceToUi(ctx.profile.presence_status),
			avatarUrl: ctx.profile.avatar_url ?? undefined
		};

		const { data: unreadRows } = await locals.supabase
			.from('conversations')
			.select('unread_count')
			.eq('workspace_id', ctx.workspaceId)
			.gt('unread_count', 0);

		inboxUnreadTotal = (unreadRows ?? []).reduce((sum, row) => sum + row.unread_count, 0);

		const { data: preferences, error: preferencesError } = await locals.supabase
			.from('user_notification_preferences')
			.select(
				'in_app_enabled, sound_enabled, desktop_enabled, schedule_enabled, schedule_days, schedule_start, schedule_end, timezone'
			)
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', ctx.userId)
			.maybeSingle();
		if (preferencesError) {
			throw new Error(`Failed to load layout notification preferences: ${preferencesError.message}`);
		}

		const [notificationsResult, unreadNotificationsResult] = await Promise.all([
			locals.supabase
				.from('user_notifications')
				.select('id, title, body, url, is_read, created_at')
				.eq('workspace_id', ctx.workspaceId)
				.eq('user_id', ctx.userId)
				.order('created_at', { ascending: false })
				.limit(20),
			locals.supabase
				.from('user_notifications')
				.select('id', { count: 'exact', head: true })
				.eq('workspace_id', ctx.workspaceId)
				.eq('user_id', ctx.userId)
				.eq('is_read', false)
		]);
		const { data: notifications, error: notificationsError } = notificationsResult;
		if (notificationsError) {
			throw new Error(`Failed to load in-app notifications: ${notificationsError.message}`);
		}
		if (unreadNotificationsResult.error) {
			throw new Error(
				`Failed to count unread in-app notifications: ${unreadNotificationsResult.error.message}`
			);
		}

		notificationContext = {
			userId: ctx.userId,
			workspaceId: ctx.workspaceId,
			preferences: {
				inAppEnabled: preferences?.in_app_enabled ?? true,
				soundEnabled: preferences?.sound_enabled ?? true,
				desktopEnabled: preferences?.desktop_enabled ?? true,
				scheduleEnabled: preferences?.schedule_enabled ?? false,
				scheduleDays: preferences?.schedule_days ?? [1, 2, 3, 4, 5],
				scheduleStartTime: preferences?.schedule_start.slice(0, 5) ?? '08:00',
				scheduleEndTime: preferences?.schedule_end.slice(0, 5) ?? '17:00',
				scheduleTimezone: preferences?.timezone ?? ctx.workspace.timezone
			},
			unreadCount: unreadNotificationsResult.count ?? 0,
			notifications: (notifications ?? []).map((item) => ({
				id: item.id,
				title: item.title,
				body: item.body,
				url: toInternalNotificationUrl(item.url),
				isRead: item.is_read,
				createdAt: item.created_at
			}))
		};
	}

	return {
		claims: locals.claims,
		cookies: cookies.getAll(),
		shellUser,
		inboxUnreadTotal,
		notificationContext
	};
};
