import { createClient } from '@supabase/supabase-js';
import { bootstrapChatBre } from '../src/lib/server/seed-core.js';
import type { Database } from '../src/lib/types/database.types.js';

const url = process.env.PUBLIC_SUPABASE_URL?.trim();
const secretKey = process.env.SUPABASE_SECRET_KEY?.trim();
const adminEmail = process.env.ADMIN_EMAIL?.trim();
const adminPassword = process.env.ADMIN_PASSWORD?.trim();
const adminName = process.env.ADMIN_NAME?.trim() || 'Admin Chat Bre';
const workspaceName = process.env.WORKSPACE_NAME?.trim() || 'Chat Bre Indonesia';
const workspaceSlug = process.env.WORKSPACE_SLUG?.trim() || 'chat-bre';
const seedFlag = process.env.SEED_INITIAL_DATA?.trim().toLowerCase();
const seedInitialData = seedFlag ? !['0', 'false', 'no', 'off'].includes(seedFlag) : true;

if (!url || !secretKey) {
	console.error('Missing PUBLIC_SUPABASE_URL or SUPABASE_SECRET_KEY in .env');
	process.exit(1);
}

if (!adminEmail || !adminPassword) {
	console.error('Missing ADMIN_EMAIL or ADMIN_PASSWORD in .env');
	process.exit(1);
}

const admin = createClient<Database>(url, secretKey, {
	auth: {
		persistSession: false,
		autoRefreshToken: false,
		detectSessionInUrl: false
	}
});

const result = await bootstrapChatBre(admin, {
	adminEmail,
	adminPassword,
	adminName,
	workspaceName,
	workspaceSlug,
	seedInitialData
});

console.log('Chat Bre seed completed:', {
	adminEmail,
	adminCreated: result.adminCreated,
	workspaceId: result.workspaceId,
	workspaceCreated: result.workspaceCreated,
	starterDataSeeded: result.starterDataSeeded
});
