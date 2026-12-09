<script lang="ts">
	import './layout.css';
	import { page } from '$app/state';
	import { ModeWatcher } from 'mode-watcher';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { AppSidebar } from '#lib/components/layout/index.js';
	import {
		APP_BRAND,
		DUMMY_CURRENT_USER,
		MAIN_NAV_ITEMS,
		SETTINGS_NAV_ITEM,
		resolvePageTitle
	} from '#lib/data/shell.js';
	import { cn } from '#lib/utils.js';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let currentPath = $derived(page.url.pathname);
	let pageTitle = $derived(resolvePageTitle(currentPath));
	let isInboxPage = $derived(currentPath === '/');
</script>

<svelte:head>
	<title>{pageTitle} — {APP_BRAND.name}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<ModeWatcher />

<Tooltip.Provider delayDuration={200}>
	<div class="flex h-dvh overflow-hidden bg-background text-foreground">
		<AppSidebar
			{currentPath}
			items={MAIN_NAV_ITEMS}
			settingsItem={SETTINGS_NAV_ITEM}
			user={DUMMY_CURRENT_USER}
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
</Tooltip.Provider>
