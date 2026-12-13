import { fail, redirect } from '@sveltejs/kit';
import { isValidEmail, mapSupabaseAuthError } from '#lib/server/auth.js';
import type { Actions } from './$types';

export const actions: Actions = {
	verify: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const token = String(formData.get('token') ?? '')
			.replace(/\D/g, '')
			.trim();
		const flow = String(formData.get('flow') ?? 'login') === 'reset' ? 'reset' : 'login';

		if (!isValidEmail(email)) {
			return fail(400, {
				action: 'verify' as const,
				email,
				errorMessage: 'Alamat email verifikasi tidak valid. Kembali dan masukkan email Anda.'
			});
		}

		if (token.length !== 6) {
			return fail(400, {
				action: 'verify' as const,
				email,
				errorMessage: 'Masukkan lengkap 6 digit kode verifikasi OTP.'
			});
		}

		const { error } = await supabase.auth.verifyOtp({
			email,
			token,
			type: flow === 'reset' ? 'recovery' : 'email'
		});

		if (error) {
			return fail(400, {
				action: 'verify' as const,
				email,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		if (flow === 'reset') {
			redirect(303, '/auth/new-password');
		}

		redirect(303, '/');
	},

	resend: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const flow = String(formData.get('flow') ?? 'login') === 'reset' ? 'reset' : 'login';

		if (!isValidEmail(email)) {
			return fail(400, {
				action: 'resend' as const,
				email,
				errorMessage: 'Masukkan alamat email kerja yang valid.'
			});
		}

		const { error } =
			flow === 'reset'
				? await supabase.auth.resetPasswordForEmail(email, {
						redirectTo: `${url.origin}/auth/confirm?type=recovery&next=/auth/new-password`
					})
				: await supabase.auth.signInWithOtp({
						email,
						options: {
							shouldCreateUser: false,
							emailRedirectTo: `${url.origin}/auth/confirm?next=/`
						}
					});

		if (error) {
			return fail(400, {
				action: 'resend' as const,
				email,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		return {
			action: 'resend' as const,
			resent: true,
			email
		};
	}
};
