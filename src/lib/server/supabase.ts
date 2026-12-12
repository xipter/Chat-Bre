import { SUPABASE_SECRET_KEY } from '$app/env/private';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { getSupabasePublicConfig } from '#lib/supabase/config.js';
import type { Database } from '#lib/types/database.types.js';

/**
 * Creates a privileged Supabase server client using `SUPABASE_SECRET_KEY`.
 *
 * SECURITY WARNING:
 * - Bypasses Row Level Security (RLS).
 * - Only use for trusted server-side admin tasks, webhooks, or background jobs.
 * - For user-scoped requests, always use `event.locals.supabase` instead.
 */
export function createAdminClient(): SupabaseClient<Database> {
	const { url } = getSupabasePublicConfig();

	return createClient<Database>(url, SUPABASE_SECRET_KEY, {
		auth: {
			persistSession: false,
			autoRefreshToken: false,
			detectSessionInUrl: false
		}
	});
}
