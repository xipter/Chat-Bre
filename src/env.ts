import { defineEnvVars } from '@sveltejs/kit/env';

function requireNonEmpty(name: string) {
	return (value: string | undefined): string => {
		if (!value || value.trim().length === 0) {
			throw new Error(`${name} environment variable is required`);
		}
		return value.trim();
	};
}

function requireUrl(name: string) {
	return (value: string | undefined): string => {
		const resolved = requireNonEmpty(name)(value);
		try {
			new URL(resolved);
		} catch {
			throw new Error(`${name} must be a valid URL`);
		}
		return resolved;
	};
}

function optionalTrimmed(value: string | undefined): string | undefined {
	if (!value) return undefined;
	const trimmed = value.trim();
	return trimmed.length > 0 ? trimmed : undefined;
}

function optionalBoolean(fallback: boolean) {
	return (value: string | undefined): boolean => {
		if (!value) return fallback;
		const normalized = value.trim().toLowerCase();
		if (['1', 'true', 'yes', 'on'].includes(normalized)) return true;
		if (['0', 'false', 'no', 'off'].includes(normalized)) return false;
		return fallback;
	};
}

export const variables = defineEnvVars({
	PUBLIC_SUPABASE_URL: {
		public: true,
		description: 'Supabase API URL (safe for browser usage, protected by RLS).',
		schema: requireUrl('PUBLIC_SUPABASE_URL')
	},
	PUBLIC_SUPABASE_PUBLISHABLE_KEY: {
		public: true,
		description: 'Supabase publishable key (safe for browser usage, protected by RLS).',
		schema: requireNonEmpty('PUBLIC_SUPABASE_PUBLISHABLE_KEY')
	},
	PUBLIC_VAPID_PUBLIC_KEY: {
		public: true,
		description: 'Public VAPID key used by browser push subscriptions.',
		schema: optionalTrimmed
	},
	SUPABASE_SECRET_KEY: {
		public: false,
		description: 'Supabase privileged secret key (server-only, bypasses RLS).',
		schema: requireNonEmpty('SUPABASE_SECRET_KEY')
	},
	VAPID_PRIVATE_KEY: {
		public: false,
		description: 'Private VAPID key used only by the server to send web push notifications.',
		schema: optionalTrimmed
	},
	VAPID_SUBJECT: {
		public: false,
		description: 'Contact URI used as the Web Push VAPID subject.',
		schema: optionalTrimmed
	},
	WEBHOOK_INGEST_SECRET: {
		public: false,
		description: 'Bearer token required by the inbound customer-message webhook.',
		schema: optionalTrimmed
	},
	ADMIN_EMAIL: {
		public: false,
		description: 'Initial admin account email created automatically on first server boot.',
		schema: optionalTrimmed
	},
	ADMIN_PASSWORD: {
		public: false,
		description: 'Initial admin account password used only when creating the admin account.',
		schema: optionalTrimmed
	},
	ADMIN_NAME: {
		public: false,
		description: 'Display name for the initial admin account.',
		schema: optionalTrimmed
	},
	WORKSPACE_NAME: {
		public: false,
		description: 'Default workspace display name created on first server boot.',
		schema: optionalTrimmed
	},
	WORKSPACE_SLUG: {
		public: false,
		description: 'Unique slug for the default workspace.',
		schema: optionalTrimmed
	},
	SEED_INITIAL_DATA: {
		public: false,
		description: 'Whether to populate starter Chat Bre teams, contacts, conversations, and templates.',
		schema: optionalBoolean(false)
	}
});
