import { fail } from '@sveltejs/kit';
import type { TeamItem, TeamMemberAvatar } from '#lib/data/teams.js';
import {
	dbRoutingToUi,
	isWorkspaceManager,
	requireWorkspaceContext,
	uiRoutingToDb
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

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

	const profilesById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));

	const activeChatsByTeam = new Map<number, number>();
	for (const conv of activeConvRes.data ?? []) {
		if (conv.assigned_team_id) {
			activeChatsByTeam.set(
				conv.assigned_team_id,
				(activeChatsByTeam.get(conv.assigned_team_id) ?? 0) + 1
			);
		}
	}

	const memberProfilesByTeam = new Map<number, Array<{ name: string; initials: string; online: boolean }>>();
	for (const tm of teamMembersRes.data ?? []) {
		const profile = profilesById.get(tm.user_id);
		if (!profile) continue;
		const list = memberProfilesByTeam.get(tm.team_id) ?? [];
		list.push({
			name: profile.full_name,
			initials: profile.initials,
			online: profile.presence_status === 'online'
		});
		memberProfilesByTeam.set(tm.team_id, list);
	}

	const teams: TeamItem[] = (teamsRes.data ?? []).map((team) => {
		const teamMembers = memberProfilesByTeam.get(team.id) ?? [];
		const avatars: TeamMemberAvatar[] = teamMembers.map((m) => ({
			name: m.name,
			initials: m.initials
		}));

		return {
			id: String(team.id),
			name: team.name,
			description: team.description,
			icon: team.icon,
			iconTone: (team.icon_tone as TeamItem['iconTone']) || 'brand',
			routing: dbRoutingToUi(team.routing_mode),
			onlineCount: teamMembers.filter((m) => m.online).length,
			totalAgents: teamMembers.length,
			activeChats: activeChatsByTeam.get(team.id) ?? 0,
			members: avatars
		};
	});

	return {
		teams,
		canManage: isWorkspaceManager(ctx.role)
	};
};

export const actions: Actions = {
	create: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceManager(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin atau Supervisor yang dapat membuat tim.' });
		}

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const description = String(formData.get('description') ?? '').trim();
		const routing = uiRoutingToDb(String(formData.get('routing') ?? 'Round-Robin'));

		if (!name) {
			return fail(400, { errorMessage: 'Nama tim wajib diisi.' });
		}

		const { data: created, error } = await locals.supabase
			.from('teams')
			.insert({
				workspace_id: ctx.workspaceId,
				name,
				description: description || 'Tim dukungan pelanggan workspace Chat Bre',
				icon: 'material-symbols:groups-outline',
				icon_tone: 'brand',
				routing_mode: routing
			})
			.select('id')
			.single();

		if (error || !created) {
			return fail(400, {
				errorMessage:
					error?.code === '23505'
						? `Tim "${name}" sudah ada di workspace ini.`
						: 'Gagal membuat tim baru.'
			});
		}

		await locals.supabase.from('team_members').insert({
			team_id: created.id,
			user_id: ctx.userId,
			workspace_id: ctx.workspaceId
		});

		return { created: true };
	},

	updateRouting: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		if (!isWorkspaceManager(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin atau Supervisor yang dapat mengubah tim.' });
		}

		const formData = await request.formData();
		const teamId = Number(formData.get('teamId'));
		const routing = uiRoutingToDb(String(formData.get('routing') ?? 'Round-Robin'));

		if (!Number.isInteger(teamId) || teamId <= 0) {
			return fail(400, { errorMessage: 'Tim tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('teams')
			.update({ routing_mode: routing })
			.eq('id', teamId)
			.eq('workspace_id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal memperbarui metode distribusi tim.' });
		}

		return { updated: true };
	}
};
