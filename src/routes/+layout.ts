import { createBrowserClient, createServerClient, isBrowser } from '@supabase/ssr';
import { getSupabasePublicConfig } from '#lib/supabase/config.js';
import type { Database } from '#lib/types/database.types.js';
import type { LayoutLoad } from './$types';

export const load: LayoutLoad = async ({ fetch, data, depends }) => {
	depends('supabase:auth');

	const { url, publishableKey } = getSupabasePublicConfig();

	const supabase = isBrowser()
		? createBrowserClient<Database>(url, publishableKey, {
				global: {
					fetch
				}
			})
		: createServerClient<Database>(url, publishableKey, {
				global: {
					fetch
				},
				cookies: {
					getAll() {
						return data.cookies;
					}
				}
			});

	const claims = isBrowser()
		? await supabase.auth
				.getClaims()
				.then(({ data: claimsData, error }) => (error ? null : (claimsData?.claims ?? null)))
		: data.claims;

	return {
		supabase,
		claims,
		shellUser: data.shellUser,
		inboxUnreadTotal: data.inboxUnreadTotal,
		notificationContext: data.notificationContext
	};
};
