import type { AuthError } from '@supabase/supabase-js';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function isValidEmail(value: string): boolean {
	return EMAIL_PATTERN.test(value.trim());
}

/**
 * Prevents open redirects by ensuring the target is a safe local relative path.
 */
export function sanitizeRedirectPath(raw: string | null | undefined, fallback = '/'): string {
	if (!raw) return fallback;
	const trimmed = raw.trim();
	if (!trimmed.startsWith('/') || trimmed.startsWith('//') || trimmed.startsWith('/\\')) {
		return fallback;
	}
	return trimmed;
}

/**
 * Maps Supabase Auth errors into clear Indonesian user-facing messages.
 */
export function mapSupabaseAuthError(error: AuthError | null | undefined): string {
	if (!error) return 'Terjadi kesalahan autentikasi. Silakan coba lagi.';

	const code = error.code ?? '';
	const msg = error.message.toLowerCase();

	if (code === 'invalid_credentials' || msg.includes('invalid login credentials')) {
		return 'Email atau kata sandi tidak sesuai. Silakan periksa kembali.';
	}
	if (code === 'email_not_confirmed' || msg.includes('email not confirmed')) {
		return 'Email Anda belum terverifikasi. Periksa kotak masuk email untuk tautan verifikasi.';
	}
	if (
		code === 'otp_expired' ||
		msg.includes('token has expired') ||
		msg.includes('expired or is invalid')
	) {
		return 'Kode OTP atau tautan sudah tidak valid atau kedaluwarsa. Minta kode baru.';
	}
	if (
		code === 'over_email_send_rate_limit' ||
		code === 'over_request_rate_limit' ||
		error.status === 429 ||
		msg.includes('rate limit')
	) {
		return 'Terlalu banyak permintaan dalam waktu singkat. Tunggu sebentar lalu coba lagi.';
	}
	if (code === 'same_password' || msg.includes('different from the old password')) {
		return 'Kata sandi baru tidak boleh sama dengan kata sandi sebelumnya.';
	}
	if (code === 'weak_password' || msg.includes('password should be at least')) {
		return 'Kata sandi terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.';
	}
	if (code === 'otp_disabled' || msg.includes('signups not allowed for otp')) {
		return 'Email tidak terdaftar pada workspace ini. Hubungi administrator tim Anda.';
	}
	if (code === 'user_banned') {
		return 'Akun Anda sedang dinonaktifkan. Hubungi administrator workspace.';
	}

	return 'Permintaan autentikasi gagal diproses. Silakan coba beberapa saat lagi.';
}
