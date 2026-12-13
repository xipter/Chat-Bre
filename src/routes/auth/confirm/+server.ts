import type { EmailOtpType } from '@supabase/supabase-js';
import { redirect, type RequestHandler } from '@sveltejs/kit';
import { sanitizeRedirectPath } from '#lib/server/auth.js';

const VALID_OTP_TYPES = new Set<EmailOtpType>([
	'signup',
	'invite',
	'magiclink',
	'recovery',
	'email_change',
	'email'
]);

export const GET: RequestHandler = async ({ url, locals: { supabase } }) => {
	const tokenHash = url.searchParams.get('token_hash');
	const rawType = url.searchParams.get('type');
	const code = url.searchParams.get('code');

	const defaultNext = rawType === 'recovery' ? '/auth/new-password' : '/';
	const next = sanitizeRedirectPath(url.searchParams.get('next'), defaultNext);

	if (tokenHash && rawType && VALID_OTP_TYPES.has(rawType as EmailOtpType)) {
		const { error } = await supabase.auth.verifyOtp({
			type: rawType as EmailOtpType,
			token_hash: tokenHash
		});

		if (!error) {
			redirect(303, next);
		}
	} else if (code) {
		const { error } = await supabase.auth.exchangeCodeForSession(code);

		if (!error) {
			redirect(303, next);
		}
	}

	redirect(303, '/auth/login?error=invalid-link');
};
