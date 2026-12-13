<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { ModeWatcher } from 'mode-watcher';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { AppSidebar } from '#lib/components/layout/index.js';
	import {
		APP_BRAND,
		DUMMY_CURRENT_USER,
		MAIN_NAV_ITEMS,
		SETTINGS_NAV_ITEM,
		resolvePageTitle,
		type ShellUser
	} from '#lib/data/shell.js';
	import { cn } from '#lib/utils.js';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let supabase = $derived(data.supabase);
	let claims = $derived(data.claims);
	let currentPath = $derived(page.url.pathname);
	let pageTitle = $derived(resolvePageTitle(currentPath));
	let isInboxPage = $derived(currentPath === '/');
	let isAuthRoute = $derived(currentPath === '/auth' || currentPath.startsWith('/auth/'));

	let currentUser = $derived.by<ShellUser>(() => {
		if (!claims) return DUMMY_CURRENT_USER;

		const email = typeof claims.email === 'string' ? claims.email : DUMMY_CURRENT_USER.email;
		const metadata =
			claims.user_metadata && typeof claims.user_metadata === 'object'
				? (claims.user_metadata as Record<string, unknown>)
				: null;
		const metaName =
			(typeof metadata?.full_name === 'string' && metadata.full_name.trim()) ||
			(typeof metadata?.name === 'string' && metadata.name.trim()) ||
			'';
		const fallbackName = email.split('@')[0]?.replace(/[._-]+/g, ' ') || 'Pengguna';
		const name =
			metaName ||
			fallbackName.replace(/\b\w/g, (char) => char.toUpperCase());
		const initials =
			name
				.split(/\s+/)
				.filter(Boolean)
				.slice(0, 2)
				.map((part) => part[0]?.toUpperCase() ?? '')
				.join('') || 'CB';

		return {
			name,
			email,
			initials,
			role: 'Anggota Tim',
			team: 'Workspace',
			status: 'Online'
		};
	});

	onMount(() => {
		const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
			if (session?.expires_at !== claims?.exp) {
				invalidate('supabase:auth');
			}
		});

		return () => {
			authListener.subscription.unsubscribe();
		};
	});
</script>

<svelte:head>
	<title>{pageTitle} — {APP_BRAND.name}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<ModeWatcher />

<Tooltip.Provider delayDuration={200}>
	{#if isAuthRoute}
		<div class="min-h-dvh bg-background text-foreground">
			{@render children()}
		</div>
	{:else}
		<div class="flex h-dvh overflow-hidden bg-background text-foreground">
			<AppSidebar
				{currentPath}
				items={MAIN_NAV_ITEMS}
				settingsItem={SETTINGS_NAV_ITEM}
				user={currentUser}
				brandName={APP_BRAND.name}
				brandIcon={APP_BRAND.logoIcon}
				brandHref={APP_BRAND.homeHref}
			/>

			<div class="flex min-h-0 min-w-0 flex-1 flex-col py-gutter-sm pr-gutter-sm">
				<main
					class={cn(
						'flex min-h-0 flex-1 flex-col gap-gutter-lg rounded-xl border border-border bg-surface',
						isInboxPage ? 'overflow-hidden p-gutter-sm' : 'overflow-y-auto p-gutter-lg'
					)}
				>
					{@render children()}
				</main>
			</div>
		</div>
	{/if}
</Tooltip.Provider>
