import { fail } from '@sveltejs/kit';
import type { ProfileData } from '#lib/data/settings.js';
import {
	buildInitials,
	dbPresenceToUi,
	dbRoleToUi,
	requireWorkspaceContext,
	uiPresenceToDb
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

	const [teamMemberRes, resolvedCountRes] = await Promise.all([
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
			.eq('status', 'resolved')
	]);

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
		profile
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
	}
};
