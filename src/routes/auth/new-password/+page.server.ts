import { fail, redirect } from '@sveltejs/kit';
import { mapSupabaseAuthError } from '#lib/server/auth.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals: { safeGetUser } }) => {
	const user = await safeGetUser();

	return {
		hasSession: Boolean(user),
		email: user?.email ?? null
	};
};

export const actions: Actions = {
	default: async ({ request, locals: { supabase, safeGetUser } }) => {
		const user = await safeGetUser();

		if (!user) {
			return fail(401, {
				field: 'session' as const,
				errorMessage:
					'Sesi pemulihan tidak ditemukan atau sudah kedaluwarsa. Minta tautan reset baru.'
			});
		}

		const formData = await request.formData();
		const newPassword = String(formData.get('newPassword') ?? '');
		const confirmPassword = String(formData.get('confirmPassword') ?? '');

		const hasMinLength = newPassword.length >= 8;
		const hasMixedCase = /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword);
		const hasNumber = /\d/.test(newPassword);

		if (!hasMinLength || !hasMixedCase || !hasNumber) {
			return fail(400, {
				field: 'newPassword' as const,
				errorMessage:
					'Kata sandi baru harus minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka.'
			});
		}

		if (newPassword !== confirmPassword) {
			return fail(400, {
				field: 'confirmPassword' as const,
				errorMessage: 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru.'
			});
		}

		const { error } = await supabase.auth.updateUser({
			password: newPassword
		});

		if (error) {
			return fail(400, {
				field: 'newPassword' as const,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		await supabase.auth.signOut();
		redirect(303, '/auth/login?status=reset-success');
	}
};
