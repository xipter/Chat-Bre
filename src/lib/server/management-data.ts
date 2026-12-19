import type { SupabaseClient } from '@supabase/supabase-js';
import type { MessageTemplateItem } from '#lib/data/templates.js';
import type { TeamItem, TeamMemberAvatar } from '#lib/data/teams.js';
import type { WorkspaceUser } from '#lib/data/users.js';
import { createAdminClient } from '#lib/server/supabase.js';
import {
	dbCategoryToUi,
	dbPresenceToUi,
	dbRoleToUi,
	dbRoutingToUi,
	isWorkspaceAdmin,
	isWorkspaceManager,
	type ActiveWorkspaceContext
} from '#lib/server/workspace.js';
import type { Database } from '#lib/types/database.types.js';

type UserTeamOption = { id: string; name: string };

export async function loadMessageTemplateManagementData(
	locals: App.Locals,
	ctx: ActiveWorkspaceContext
): Promise<{ templates: MessageTemplateItem[] }> {
	const { data } = await locals.supabase
		.from('message_templates')
		.select('*')
		.eq('workspace_id', ctx.workspaceId)
		.order('usage_count', { ascending: false })
		.order('created_at', { ascending: false });

	return {
		templates: (data ?? []).map((row) => ({
			id: String(row.id),
			shortcut: row.shortcut,
			title: row.title,
			body: row.body,
			category: dbCategoryToUi(row.category),
			usageCount: row.usage_count,
			tone: (row.tone as MessageTemplateItem['tone']) || 'brand'
		}))
	};
}

export async function loadTeamManagementData(
	locals: App.Locals,
	ctx: ActiveWorkspaceContext
): Promise<{ teams: TeamItem[]; canManage: boolean }> {
	const [teamsRes, teamMembersRes, profilesRes, activeConvRes] = await Promise.all([
		locals.supabase
			.from('teams')
			.select('*')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('team_members')
			.select('team_id, user_id')
			.eq('workspace_id', ctx.workspaceId),
		locals.supabase.from('profiles').select('id, full_name, initials, presence_status'),
		locals.supabase
			.from('conversations')
			.select('assigned_team_id')
			.eq('workspace_id', ctx.workspaceId)
			.neq('status', 'resolved')
	]);

	const profilesById = new Map((profilesRes.data ?? []).map((profile) => [profile.id, profile]));
	const activeChatsByTeam = new Map<number, number>();
	for (const conversation of activeConvRes.data ?? []) {
		if (conversation.assigned_team_id) {
			activeChatsByTeam.set(
				conversation.assigned_team_id,
				(activeChatsByTeam.get(conversation.assigned_team_id) ?? 0) + 1
			);
		}
	}

	const memberProfilesByTeam = new Map<
		number,
		Array<{ name: string; initials: string; online: boolean }>
	>();
	for (const member of teamMembersRes.data ?? []) {
		const profile = profilesById.get(member.user_id);
		if (!profile) continue;
		const members = memberProfilesByTeam.get(member.team_id) ?? [];
		members.push({
			name: profile.full_name,
			initials: profile.initials,
			online: profile.presence_status === 'online'
		});
		memberProfilesByTeam.set(member.team_id, members);
	}

	const teams: TeamItem[] = (teamsRes.data ?? []).map((team) => {
		const members = memberProfilesByTeam.get(team.id) ?? [];
		const avatars: TeamMemberAvatar[] = members.map((member) => ({
			name: member.name,
			initials: member.initials
		}));

		return {
			id: String(team.id),
			name: team.name,
			description: team.description,
			icon: team.icon,
			iconTone: (team.icon_tone as TeamItem['iconTone']) || 'brand',
			routing: dbRoutingToUi(team.routing_mode),
			onlineCount: members.filter((member) => member.online).length,
			totalAgents: members.length,
			activeChats: activeChatsByTeam.get(team.id) ?? 0,
			members: avatars
		};
	});

	return { teams, canManage: isWorkspaceManager(ctx.role) };
}

function isAuthUserActive(bannedUntil: string | null | undefined): boolean {
	if (!bannedUntil) return true;
	const parsed = Date.parse(bannedUntil);
	return Number.isNaN(parsed) || parsed <= Date.now();
}

async function getAuthActiveStatusMap(
	admin: SupabaseClient<Database>
): Promise<Map<string, boolean>> {
	const statusById = new Map<string, boolean>();
	const perPage = 1000;

	for (let page = 1; page <= 20; page++) {
		const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
		if (error || !data?.users?.length) break;

		for (const user of data.users) {
			statusById.set(user.id, isAuthUserActive(user.banned_until));
		}

		if (data.users.length < perPage) break;
	}

	return statusById;
}

export async function loadUserManagementData(
	locals: App.Locals,
	ctx: ActiveWorkspaceContext
): Promise<{
	users: WorkspaceUser[];
	teams: UserTeamOption[];
	canManageUsers: boolean;
	currentUserId: string;
}> {
	const admin = createAdminClient();
	const [membersRes, profilesRes, teamsRes, teamMembersRes, authActiveMap] = await Promise.all([
		locals.supabase
			.from('workspace_members')
			.select('user_id, role, job_title, created_at')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase.from('profiles').select('id, full_name, initials, email, presence_status'),
		locals.supabase
			.from('teams')
			.select('id, name')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('team_members')
			.select('team_id, user_id')
			.eq('workspace_id', ctx.workspaceId),
		getAuthActiveStatusMap(admin)
	]);

	const profilesById = new Map((profilesRes.data ?? []).map((profile) => [profile.id, profile]));
	const teamsById = new Map((teamsRes.data ?? []).map((team) => [team.id, team.name]));
	const primaryTeamByUser = new Map<string, string>();
	for (const member of teamMembersRes.data ?? []) {
		if (!primaryTeamByUser.has(member.user_id)) {
			const teamName = teamsById.get(member.team_id);
			if (teamName) primaryTeamByUser.set(member.user_id, teamName);
		}
	}

	const users: WorkspaceUser[] = (membersRes.data ?? [])
		.map((member): WorkspaceUser | null => {
			const profile = profilesById.get(member.user_id);
			if (!profile) return null;
			return {
				id: member.user_id,
				name: profile.full_name,
				initials: profile.initials,
				email: profile.email,
				role: dbRoleToUi(member.role),
				team: primaryTeamByUser.get(member.user_id) ?? 'Belum ditugaskan',
				status: dbPresenceToUi(profile.presence_status),
				isActive: authActiveMap.get(member.user_id) ?? true,
				isOwner: member.role === 'owner'
			};
		})
		.filter((user): user is WorkspaceUser => user !== null);

	return {
		users,
		teams: (teamsRes.data ?? []).map((team) => ({ id: String(team.id), name: team.name })),
		canManageUsers: isWorkspaceAdmin(ctx.role),
		currentUserId: ctx.userId
	};
}

