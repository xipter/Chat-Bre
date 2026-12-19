import type { SupabaseClient } from '@supabase/supabase-js';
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
	uiRoleToDb,
	type ActiveWorkspaceContext
} from '#lib/server/workspace.js';
import type { Database } from '#lib/types/database.types.js';
import type { Actions, PageServerLoad } from './$types';

function isAuthUserActive(bannedUntil: string | null | undefined): boolean {
	if (!bannedUntil) return true;
	const parsed = Date.parse(bannedUntil);
	return Number.isNaN(parsed) || parsed <= Date.now();
}

/**
 * Loads active/banned status for all auth users across pages so disabled users
 * are accurately reflected regardless of total user count.
 */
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

/**
 * Resolves an existing Auth user ID by email (checks `profiles` first, then paginates `auth.users`).
 */
async function findAuthUserIdByEmail(
	admin: SupabaseClient<Database>,
	email: string
): Promise<string | null> {
	const normalized = email.trim().toLowerCase();

	const { data: profile } = await admin
		.from('profiles')
		.select('id')
		.ilike('email', normalized)
		.limit(1)
		.maybeSingle();

	if (profile?.id) {
		return profile.id;
	}

	const perPage = 1000;
	for (let page = 1; page <= 20; page++) {
		const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
		if (error || !data?.users?.length) break;

		const match = data.users.find((u) => u.email?.toLowerCase() === normalized);
		if (match) return match.id;

		if (data.users.length < perPage) break;
	}

	return null;
}

type GuardFailure = {
	ok: false;
	status: 400 | 403 | 404;
	errorMessage: string;
};

async function requireAdminContext(
	locals: App.Locals,
	forbiddenMessage: string
): Promise<{ ok: true; ctx: ActiveWorkspaceContext } | GuardFailure> {
	const ctx = await requireWorkspaceContext(locals);
	const verifiedUser = await locals.safeGetUser();

	if (!verifiedUser || !isWorkspaceAdmin(ctx.role)) {
		return {
			ok: false,
			status: 403,
			errorMessage: forbiddenMessage
		};
	}

	return { ok: true, ctx };
}

async function verifyManageableTarget(
	locals: App.Locals,
	workspaceId: number,
	actorUserId: string,
	targetUserId: string,
	selfErrorMessage: string,
	ownerErrorMessage: string
): Promise<{ ok: true; role: string } | GuardFailure> {
	if (!targetUserId) {
		return { ok: false, status: 400, errorMessage: 'Pengguna tidak valid.' };
	}

	if (targetUserId === actorUserId) {
		return { ok: false, status: 400, errorMessage: selfErrorMessage };
	}

	const { data: member } = await locals.supabase
		.from('workspace_members')
		.select('role')
		.eq('workspace_id', workspaceId)
		.eq('user_id', targetUserId)
		.maybeSingle();

	if (!member) {
		return {
			ok: false,
			status: 404,
			errorMessage: 'Pengguna tidak ditemukan di workspace ini.'
		};
	}

	if (member.role === 'owner') {
		return { ok: false, status: 403, errorMessage: ownerErrorMessage };
	}

	return { ok: true, role: member.role };
}

export const load: PageServerLoad = async ({ locals }) => {
	const ctx = await requireWorkspaceContext(locals);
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
		const auth = await requireAdminContext(
			locals,
			'Hanya Admin yang dapat menambahkan pengguna baru.'
		);
		if (!auth.ok) {
			return fail(auth.status, { action: 'invite' as const, errorMessage: auth.errorMessage });
		}
		const { ctx } = auth;

		const formData = await request.formData();
		const name = String(formData.get('name') ?? '').trim();
		const email = String(formData.get('email') ?? '').trim().toLowerCase();
		const password = String(formData.get('password') ?? '').trim();
		const role = uiRoleToDb(String(formData.get('role') ?? 'Agen'));
		const teamId = Number(formData.get('teamId'));

		if (!name || !isValidEmail(email)) {
			return fail(400, {
				action: 'invite' as const,
				errorMessage: 'Nama lengkap dan email kerja yang valid wajib diisi.'
			});
		}

		if (password.length < 8) {
			return fail(400, {
				action: 'invite' as const,
				errorMessage: 'Kata sandi awal minimal 8 karakter agar pengguna dapat langsung masuk.'
			});
		}

		const admin = createAdminClient();
		let userId = await findAuthUserIdByEmail(admin, email);

		if (userId) {
			const { data: existingMember } = await locals.supabase
				.from('workspace_members')
				.select('id')
				.eq('workspace_id', ctx.workspaceId)
				.eq('user_id', userId)
				.maybeSingle();

			if (existingMember) {
				return fail(400, {
					action: 'invite' as const,
					errorMessage: 'Email tersebut sudah terdaftar sebagai anggota di workspace ini.'
				});
			}
		} else {
			const { data: created, error: createError } = await admin.auth.admin.createUser({
				email,
				password,
				email_confirm: true,
				user_metadata: { full_name: name }
			});

			if (createError || !created.user) {
				return fail(400, {
					action: 'invite' as const,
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
			return fail(500, {
				action: 'invite' as const,
				errorMessage: 'Gagal menambahkan pengguna ke workspace.'
			});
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
		const auth = await requireAdminContext(
			locals,
			'Hanya Admin yang dapat mengubah data pengguna.'
		);
		if (!auth.ok) {
			return fail(auth.status, { action: 'updateRole' as const, errorMessage: auth.errorMessage });
		}
		const { ctx } = auth;

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '').trim();
		const fullName = String(formData.get('name') ?? '').trim();
		const nextRole = uiRoleToDb(String(formData.get('role') ?? 'Agen'));
		const teamId = Number(formData.get('teamId'));

		if (!targetUserId) {
			return fail(400, {
				action: 'updateRole' as const,
				errorMessage: 'Pengguna tidak valid.'
			});
		}

		if (!fullName) {
			return fail(400, {
				action: 'updateRole' as const,
				errorMessage: 'Nama lengkap wajib diisi.'
			});
		}

		const { data: currentMember } = await locals.supabase
			.from('workspace_members')
			.select('role')
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId)
			.maybeSingle();

		if (!currentMember) {
			return fail(404, {
				action: 'updateRole' as const,
				errorMessage: 'Pengguna tidak ditemukan di workspace ini.'
			});
		}

		const admin = createAdminClient();
		const { error: profileError } = await admin
			.from('profiles')
			.update({
				full_name: fullName,
				initials: buildInitials(fullName)
			})
			.eq('id', targetUserId);

		if (profileError) {
			return fail(500, {
				action: 'updateRole' as const,
				errorMessage: 'Gagal memperbarui nama pengguna.'
			});
		}

		// Preserve owner role on workspace owner to prevent self-lockout
		const roleToSave = currentMember.role === 'owner' ? 'owner' : nextRole;

		const { error: updateError } = await locals.supabase
			.from('workspace_members')
			.update({ role: roleToSave })
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId);

		if (updateError) {
			return fail(500, {
				action: 'updateRole' as const,
				errorMessage: 'Gagal memperbarui peran pengguna.'
			});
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
	},

	toggleActive: async ({ request, locals }) => {
		const auth = await requireAdminContext(
			locals,
			'Hanya Admin yang dapat mengaktifkan atau menonaktifkan pengguna.'
		);
		if (!auth.ok) {
			return fail(auth.status, {
				action: 'toggleActive' as const,
				errorMessage: auth.errorMessage
			});
		}
		const { ctx } = auth;

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '').trim();
		const nextActive = formData.get('nextActive') === '1';

		const check = await verifyManageableTarget(
			locals,
			ctx.workspaceId,
			ctx.userId,
			targetUserId,
			'Anda tidak dapat menonaktifkan akun Anda sendiri.',
			'Pemilik workspace (Owner) tidak dapat dinonaktifkan.'
		);
		if (!check.ok) {
			return fail(check.status, {
				action: 'toggleActive' as const,
				errorMessage: check.errorMessage
			});
		}

		const admin = createAdminClient();
		const { error: authError } = await admin.auth.admin.updateUserById(targetUserId, {
			ban_duration: nextActive ? 'none' : '876000h'
		});

		if (authError) {
			return fail(500, {
				action: 'toggleActive' as const,
				errorMessage: nextActive
					? 'Gagal mengaktifkan kembali akun pengguna.'
					: 'Gagal menonaktifkan akun pengguna.'
			});
		}

		if (!nextActive) {
			await admin
				.from('profiles')
				.update({ presence_status: 'offline' })
				.eq('id', targetUserId);
		}

		return { toggledActive: true, isActive: nextActive };
	},

	deleteUser: async ({ request, locals }) => {
		const auth = await requireAdminContext(
			locals,
			'Hanya Admin yang dapat menghapus pengguna.'
		);
		if (!auth.ok) {
			return fail(auth.status, { action: 'deleteUser' as const, errorMessage: auth.errorMessage });
		}
		const { ctx } = auth;

		const formData = await request.formData();
		const targetUserId = String(formData.get('userId') ?? '').trim();

		const check = await verifyManageableTarget(
			locals,
			ctx.workspaceId,
			ctx.userId,
			targetUserId,
			'Anda tidak dapat menghapus akun Anda sendiri.',
			'Pemilik workspace (Owner) tidak dapat dihapus.'
		);
		if (!check.ok) {
			return fail(check.status, {
				action: 'deleteUser' as const,
				errorMessage: check.errorMessage
			});
		}

		await locals.supabase
			.from('team_members')
			.delete()
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId);

		const { error: removeMemberError } = await locals.supabase
			.from('workspace_members')
			.delete()
			.eq('workspace_id', ctx.workspaceId)
			.eq('user_id', targetUserId);

		if (removeMemberError) {
			return fail(500, {
				action: 'deleteUser' as const,
				errorMessage: 'Gagal menghapus pengguna dari workspace.'
			});
		}

		const admin = createAdminClient();
		const { count: remainingMemberships } = await admin
			.from('workspace_members')
			.select('id', { count: 'exact', head: true })
			.eq('user_id', targetUserId);

		if ((remainingMemberships ?? 0) === 0) {
			const { error: deleteAuthError } = await admin.auth.admin.deleteUser(targetUserId);
			if (deleteAuthError) {
				return fail(500, {
					action: 'deleteUser' as const,
					errorMessage: 'Keanggotaan workspace dihapus, namun gagal menghapus akun autentikasi.'
				});
			}
		}

		return { deleted: true };
	}
};
