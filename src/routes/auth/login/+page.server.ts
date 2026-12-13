import { fail, redirect } from '@sveltejs/kit';
import {
	isValidEmail,
	mapSupabaseAuthError,
	sanitizeRedirectPath
} from '#lib/server/auth.js';
import type { Actions } from './$types';

export const actions: Actions = {
	login: async ({ request, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();
		const password = String(formData.get('password') ?? '');
		const next = sanitizeRedirectPath(String(formData.get('next') ?? ''), '/');

		if (!isValidEmail(email)) {
			return fail(400, {
				action: 'login' as const,
				email,
				field: 'email' as const,
				errorMessage: 'Masukkan alamat email kerja yang valid.'
			});
		}

		if (password.length < 6) {
			return fail(400, {
				action: 'login' as const,
				email,
				field: 'password' as const,
				errorMessage: 'Kata sandi minimal terdiri dari 6 karakter.'
			});
		}

		const { error } = await supabase.auth.signInWithPassword({
			email,
			password
		});

		if (error) {
			return fail(400, {
				action: 'login' as const,
				email,
				field: 'credentials' as const,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		redirect(303, next);
	},

	sendOtp: async ({ request, url, locals: { supabase } }) => {
		const formData = await request.formData();
		const email = String(formData.get('email') ?? '').trim();

		if (!email) {
			redirect(303, '/auth/otp?flow=login');
		}

		if (!isValidEmail(email)) {
			return fail(400, {
				action: 'sendOtp' as const,
				email,
				field: 'email' as const,
				errorMessage: 'Masukkan alamat email kerja yang valid untuk mengirim kode OTP.'
			});
		}

		const { error } = await supabase.auth.signInWithOtp({
			email,
			options: {
				shouldCreateUser: false,
				emailRedirectTo: `${url.origin}/auth/confirm?next=/`
			}
		});

		if (error) {
			return fail(400, {
				action: 'sendOtp' as const,
				email,
				field: 'email' as const,
				errorMessage: mapSupabaseAuthError(error)
			});
		}

		redirect(303, `/auth/otp?email=${encodeURIComponent(email)}&flow=login`);
	}
};
