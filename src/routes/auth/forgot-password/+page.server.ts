import { fail } from '@sveltejs/kit';
import { isValidEmail, mapSupabaseAuthError } from '#lib/server/auth.js';
import type { Actions } from './$types';

export const actions: Actions = {
	default: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const isResend = formData.get('resend') === '1';

		if (!isValidEmail(email)) {
			return fail(400, {
				email,
				isResend,
				errorMessage: 'Masukkan alamat email kerja terdaftar yang valid.'
			});
		}

		const { error } = await supabase.auth.resetPasswordForEmail(email, {
			redirectTo: `${url.origin}/auth/confirm?type=recovery&next=/auth/new-password`
		});

		if (error) {
			return fail(400, {
				email,
				isResend,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		return {
			sent: true,
			isResend,
			email
		};
	}
};
