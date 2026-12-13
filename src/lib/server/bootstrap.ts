import {
	ADMIN_EMAIL,
	ADMIN_NAME,
	ADMIN_PASSWORD,
	SEED_INITIAL_DATA,
	WORKSPACE_NAME,
	WORKSPACE_SLUG
} from '$app/env/private';
import { createAdminClient } from '#lib/server/supabase.js';
import { bootstrapChatBre } from '#lib/server/seed-core.js';

let bootstrapPromise: Promise<void> | null = null;

/**
 * Runs idempotent initial admin & workspace bootstrap once when the SvelteKit server boots.
 * Safe across HMR reloads and multi-boot restarts: never overwrites an existing admin password
 * and never duplicates starter workspace records.
 */
export function ensureInitialBootstrap(): Promise<void> {
	if (bootstrapPromise) {
		return bootstrapPromise;
	}

	bootstrapPromise = (async () => {
		if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
			return;
		}

		try {
			const admin = createAdminClient();
			const result = await bootstrapChatBre(admin, {
				adminEmail: ADMIN_EMAIL,
				adminPassword: ADMIN_PASSWORD,
				adminName: ADMIN_NAME,
				workspaceName: WORKSPACE_NAME,
				workspaceSlug: WORKSPACE_SLUG,
				seedInitialData: SEED_INITIAL_DATA
			});

			if (result.adminCreated || result.workspaceCreated || result.starterDataSeeded) {
				console.info('[chat-bre:bootstrap] Initial setup completed:', {
					adminEmail: ADMIN_EMAIL,
					adminCreated: result.adminCreated,
					workspaceId: result.workspaceId,
					workspaceCreated: result.workspaceCreated,
					starterDataSeeded: result.starterDataSeeded
				});
			}
		} catch (error) {
			// Reset promise so a future retry or restart can recover if Supabase was still starting
			bootstrapPromise = null;
			console.error(
				'[chat-bre:bootstrap] Failed during startup bootstrap:',
				error instanceof Error ? error.message : error
			);
		}
	})();

	return bootstrapPromise;
}
