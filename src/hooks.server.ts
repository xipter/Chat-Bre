import { createServerClient } from '@supabase/ssr';
import { redirect } from '@sveltejs/kit';
import { sequence, type Handle, type ServerInit } from '@sveltejs/kit/hooks';
import { ensureInitialBootstrap } from '#lib/server/bootstrap.js';
import { getSupabasePublicConfig } from '#lib/supabase/config.js';
import type { Database } from '#lib/types/database.types.js';

export const init: ServerInit = async () => {
	await ensureInitialBootstrap();
};

const ENFORCE_AUTH_REDIRECTS = true;

const AUTH_GUEST_ONLY_PATHS = new Set(['/auth', '/auth/login', '/auth/forgot-password']);

function isAuthRoute(pathname: string): boolean {
	return pathname === '/auth' || pathname.startsWith('/auth/');
}

const supabaseHandle: Handle = async ({ event, resolve }) => {
	const { url, publishableKey } = getSupabasePublicConfig();

	event.locals.supabase = createServerClient<Database>(url, publishableKey, {
		cookies: {
			getAll: () => event.cookies.getAll(),
			/**
			 * SvelteKit requires `path` to be explicitly set on cookies.
			 * Forward `@supabase/ssr` anti-cache response headers whenever auth cookies are written.
			 */
			setAll: (cookiesToSet, headers) => {
				cookiesToSet.forEach(({ name, value, options }) => {
					event.cookies.set(name, value, { ...options, path: '/' });
				});

				if (Object.keys(headers).length > 0) {
					event.setHeaders(headers);
				}
			}
		}
	});

	event.locals.safeGetClaims = async () => {
		const { data, error } = await event.locals.supabase.auth.getClaims();
		if (error || !data?.claims) {
			return null;
		}
		return data.claims;
	};

	event.locals.safeGetUser = async () => {
		const { data, error } = await event.locals.supabase.auth.getUser();
		if (error || !data.user) {
			return null;
		}
		return data.user;
	};

	event.locals.claims = null;

	return resolve(event, {
		filterSerializedResponseHeaders(name) {
			return name === 'content-range' || name === 'x-supabase-api-version';
		}
	});
};

const authGuardHandle: Handle = async ({ event, resolve }) => {
	const claims = await event.locals.safeGetClaims();
	event.locals.claims = claims;

	if (ENFORCE_AUTH_REDIRECTS) {
		const { pathname, search } = event.url;

		if (!claims && !isAuthRoute(pathname)) {
			const nextTarget = `${pathname}${search}`;
			const loginUrl =
				nextTarget && nextTarget !== '/'
					? `/auth/login?next=${encodeURIComponent(nextTarget)}`
					: '/auth/login';
			redirect(303, loginUrl);
		}

		if (
			claims &&
			(AUTH_GUEST_ONLY_PATHS.has(pathname) ||
				(pathname === '/auth/otp' && event.url.searchParams.get('flow') !== 'reset'))
		) {
			redirect(303, '/');
		}
	}

	return resolve(event);
};

export const handle: Handle = sequence(supabaseHandle, authGuardHandle);
