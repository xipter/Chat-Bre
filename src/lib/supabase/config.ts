import { PUBLIC_SUPABASE_PUBLISHABLE_KEY, PUBLIC_SUPABASE_URL } from '$app/env/public';

export interface SupabasePublicConfig {
	url: string;
	publishableKey: string;
}

/**
 * Resolves validated public Supabase connection values from SvelteKit runtime env.
 * Safe for both server and browser usage (protected by Postgres RLS).
 */
export function getSupabasePublicConfig(): SupabasePublicConfig {
	return {
		url: PUBLIC_SUPABASE_URL,
		publishableKey: PUBLIC_SUPABASE_PUBLISHABLE_KEY
	};
}
