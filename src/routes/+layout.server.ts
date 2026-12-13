import type { ShellUser } from '#lib/data/shell.js';
import {
	dbPresenceToUi,
	dbRoleToUi,
	getActiveWorkspaceContext
} from '#lib/server/workspace.js';
import type { LayoutServerLoad } from './$types';

export const load: LayoutServerLoad = async ({ locals, cookies }) => {
	const ctx = await getActiveWorkspaceContext(locals);

	let shellUser: ShellUser | null = null;
	let inboxUnreadTotal = 0;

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
	}

	return {
		claims: locals.claims,
		cookies: cookies.getAll(),
		shellUser,
		inboxUnreadTotal
	};
};
