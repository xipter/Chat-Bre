import type { JwtPayload, SupabaseClient, User } from '@supabase/supabase-js';
import type { Database } from '#lib/types/database.types.js';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		interface Locals {
			supabase: SupabaseClient<Database>;
			/**
			 * Fast server-side JWT verification via `supabase.auth.getClaims()`.
			 * Safe for layout loads and route guards (never trusts raw cookie payload).
			 */
			safeGetClaims: () => Promise<JwtPayload | null>;
			/**
			 * Strict Auth server verification via `supabase.auth.getUser()`.
			 * Use before sensitive mutations (password change, role update, billing, etc.).
			 */
			safeGetUser: () => Promise<User | null>;
			/** Verified JWT claims populated during the request lifecycle, if signed in. */
			claims: JwtPayload | null;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};
