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
	SUPABASE_SECRET_KEY: {
		public: false,
		description: 'Supabase privileged secret key (server-only, bypasses RLS).',
		schema: requireNonEmpty('SUPABASE_SECRET_KEY')
	}
});
