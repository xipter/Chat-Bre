import { fail } from '@sveltejs/kit';
import type { WorkspaceUser } from '#lib/data/users.js';
import { isValidEmail } from '#lib/server/auth.js';
import { createAdminClient } from '#lib/server/supabase.js';
import {
	buildInitials,
	dbPresenceToUi,
	dbRoleToUi,
	isWorkspaceAdmin,
	requireWorkspaceContext,
	uiRoleToDb
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);

	const [membersRes, profilesRes, teamsRes, teamMembersRes] = await Promise.all([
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
			.eq('workspace_id', ctx.workspaceId)
	]);

	const profilesById = new Map((profilesRes.data ?? []).map((p) => [p.id, p]));
	const teamsById = new Map((teamsRes.data ?? []).map((t) => [t.id, t.name]));

	const primaryTeamByUser = new Map<string, string>();
	for (const tm of teamMembersRes.data ?? []) {
		if (!primaryTeamByUser.has(tm.user_id)) {
			const teamName = teamsById.get(tm.team_id);
			if (teamName) primaryTeamByUser.set(tm.user_id, teamName);
		}
	}

	const users: WorkspaceUser[] = (membersRes.data ?? [])
		.map((member) => {
			const profile = profilesById.get(member.user_id);
			if (!profile) return null;
			return {
				id: member.user_id,
				name: profile.full_name,
				initials: profile.initials,
				email: profile.email,
				role: dbRoleToUi(member.role),
				team: primaryTeamByUser.get(member.user_id) ?? 'Belum ditugaskan',
				status: dbPresenceToUi(profile.presence_status)
			};
		})
		.filter((u): u is WorkspaceUser => u !== null);

	const teams = (teamsRes.data ?? []).map((t) => ({ id: String(t.id), name: t.name }));

	return {
		users,
		teams,
		canManageUsers: isWorkspaceAdmin(ctx.role),
		currentUserId: ctx.userId
	};
};

export const actions: Actions = {
	invite: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const verifiedUser = await locals.safeGetUser();
		if (!verifiedUser || !isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat menambahkan pengguna baru.' });
		}

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const email = String(formData.get('email') ?? '').trim().toLowerCase();
		const password = String(formData.get('password') ?? '').trim();
		const role = uiRoleToDb(String(formData.get('role') ?? 'Agen'));
		const teamId = Number(formData.get('teamId'));

		if (!name || !isValidEmail(email)) {
			return fail(400, { errorMessage: 'Nama lengkap dan email kerja yang valid wajib diisi.' });
		}

		if (password.length < 8) {
			return fail(400, {
				errorMessage: 'Kata sandi awal minimal 8 karakter agar pengguna dapat langsung masuk.'
			});
		}

		const admin = createAdminClient();

		// Reuse existing auth user if already registered, otherwise create a confirmed account
		const { data: listData } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
		let userId = listData?.users.find((u) => u.email?.toLowerCase() === email)?.id ?? null;

		if (!userId) {
			const { data: created, error: createError } = await admin.auth.admin.createUser({
				email,
				password,
				email_confirm: true,
				user_metadata: { full_name: name }
			});

			if (createError || !created.user) {
				return fail(400, {
					errorMessage: createError?.message || 'Gagal membuat akun pengguna baru.'
				});
			}

			userId = created.user.id;
		}

		await admin.from('profiles').upsert(
			{
				id: userId,
				email,
				full_name: name,
				initials: buildInitials(name),
				presence_status: 'offline'
			},
			{ onConflict: 'id', ignoreDuplicates: true }
		);

		const { error: memberError } = await locals.supabase.from('workspace_members').upsert(
			{
				workspace_id: ctx.workspaceId,
				user_id: userId,
				role,
				job_title: role === 'admin' ? 'Administrator' : role === 'supervisor' ? 'Supervisor' : 'Agen'
			},
			{ onConflict: 'workspace_id,user_id' }
		);

		if (memberError) {
			return fail(500, { errorMessage: 'Gagal menambahkan pengguna ke workspace.' });
		}

		if (Number.isInteger(teamId) && teamId > 0) {
			await locals.supabase.from('team_members').upsert(
				{
					team_id: teamId,
					user_id: userId,
					workspace_id: ctx.workspaceId
				},
				{ onConflict: 'team_id,user_id', ignoreDuplicates: true }
			);
		}

		return { invited: true, invitedEmail: email };
	},

	updateRole: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const verifiedUser = await locals.safeGetUser();
		if (!verifiedUser || !isWorkspaceAdmin(ctx.role)) {
			return fail(403, { errorMessage: 'Hanya Admin yang dapat mengatur peran pengguna.' });
		}

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '').trim();
		const nextRole = uiRoleToDb(String(formData.get('role') ?? 'Agen'));
		const teamId = Number(formData.get('teamId'));

		if (!targetUserId) {
			return fail(400, { errorMessage: 'Pengguna tidak valid.' });
		}

		const { data: currentMember } = await locals.supabase
			.from('workspace_members')
			.select('role')
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId)
			.maybeSingle();

		// Preserve owner role on workspace owner to prevent self-lockout
		const roleToSave = currentMember?.role === 'owner' ? 'owner' : nextRole;

		const { error: updateError } = await locals.supabase
			.from('workspace_members')
			.update({ role: roleToSave })
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId);

		if (updateError) {
			return fail(500, { errorMessage: 'Gagal memperbarui peran pengguna.' });
		}

		if (Number.isInteger(teamId) && teamId > 0) {
			await locals.supabase
				.from('team_members')
				.delete()
				.eq('workspace_id', ctx.workspaceId)
				.eq('user_id', targetUserId);

			await locals.supabase.from('team_members').insert({
				team_id: teamId,
				user_id: targetUserId,
				workspace_id: ctx.workspaceId
			});
		}

		return { updated: true };
	}
};
