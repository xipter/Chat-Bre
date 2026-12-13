<script lang="ts">
	import Icon from '@iconify/svelte';
	import { mode, toggleMode } from 'mode-watcher';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import {
		APP_BRAND,
		DUMMY_CURRENT_USER,
		MAIN_NAV_ITEMS,
		SETTINGS_NAV_ITEM,
		type NavItem,
		type ShellUser
	} from '#lib/data/shell.js';

	interface Props {
		currentPath?: string;
		items?: NavItem[];
		settingsItem?: NavItem;
		user?: ShellUser;
		brandName?: string;
		brandIcon?: string;
		brandHref?: string;
		class?: string;
	}

	let {
		currentPath = '/',
		items = MAIN_NAV_ITEMS,
		settingsItem = SETTINGS_NAV_ITEM,
		user = DUMMY_CURRENT_USER,
		brandName = APP_BRAND.name,
		brandIcon = APP_BRAND.logoIcon,
		brandHref = APP_BRAND.homeHref,
		class: className
	}: Props = $props();

	let isDark = $derived(mode.current === 'dark');

	function isNavActive(href: string, path: string): boolean {
		if (href === '/') {
			return path === '/';
		}
		return path === href || path.startsWith(`${href}/`);
	}

	let isSettingsActive = $derived(isNavActive(settingsItem.href, currentPath));
	let isProfileActive = $derived(isNavActive('/profile', currentPath));
</script>

<aside
	aria-label="Navigasi Utama"
	class={cn(
		'no-scrollbar flex h-full w-16 shrink-0 flex-col items-center justify-between gap-gutter-lg overflow-y-auto bg-sidebar px-1.5 py-gutter-md',
		className
	)}
>
	<div class="flex flex-col items-center gap-gutter-xl">
		<!-- App Logo -->
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<a
						{...props}
						href={brandHref}
						aria-label={brandName}
						class="flex size-10 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground transition-colors duration-state-change ease-state-change hover:bg-primary-hover"
					>
						<Icon icon={brandIcon} class="size-[18px]" aria-hidden="true" />
					</a>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="right" sideOffset={8}>
				<span>{brandName}</span>
			</Tooltip.Content>
		</Tooltip.Root>

		<!-- Main Navigation Rail -->
		<nav aria-label="Menu Utama" class="flex flex-col items-center gap-gutter-sm">
			{#each items as item (item.id)}
				{@const active = isNavActive(item.href, currentPath)}
				{@const hasUnread = (item.unreadCount ?? 0) > 0}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<a
								{...props}
								href={item.href}
								aria-current={active ? 'page' : undefined}
								aria-label={hasUnread
									? `${item.label} (${item.unreadCount} belum dibaca)`
									: item.label}
								class={cn(
									'group relative flex size-11 items-center justify-center rounded-full border transition-colors duration-state-change ease-state-change',
									active
										? 'border-sidebar-active-border bg-sidebar-active text-sidebar-active-foreground'
										: 'border-transparent bg-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
								)}
							>
								<Icon
									icon={active ? item.activeIcon : item.icon}
									class="size-[18px]"
									aria-hidden="true"
								/>
								{#if hasUnread}
									<span
										role="status"
										aria-hidden="true"
										class={cn(
											'absolute top-1.5 right-1.5 inline-block size-2.5 rounded-full bg-brand ring-2 transition-colors duration-state-change',
											active
												? 'ring-sidebar-active'
												: 'ring-sidebar group-hover:ring-sidebar-accent'
										)}
									></span>
								{/if}
							</a>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="right" sideOffset={8}>
						<div class="flex items-center gap-1.5">
							<span>{item.label}</span>
							{#if hasUnread}
								<span
									class="type-label-sm rounded-full bg-brand-container px-1.5 py-0.5 text-brand-container-foreground tabular-nums"
								>
									{item.unreadCount}
								</span>
							{/if}
						</div>
					</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</nav>
	</div>

	<!-- Footer Sidebar: Theme Toggle, Settings & Profile -->
	<div class="flex flex-col items-center gap-gutter-sm">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						type="button"
						role="switch"
						aria-checked={isDark}
						aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
						onclick={toggleMode}
						class="inline-flex cursor-pointer flex-col items-center gap-1 rounded-full border border-sidebar-border bg-surface-container-lowest p-1 transition-colors duration-state-change ease-state-change"
					>
						<span
							class={cn(
								'inline-flex size-8 items-center justify-center rounded-full transition-colors duration-state-change',
								isDark
									? 'bg-surface-container-highest text-foreground'
									: 'bg-transparent text-muted-foreground'
							)}
						>
							<Icon
								icon={isDark
									? 'material-symbols:dark-mode'
									: 'material-symbols:dark-mode-outline'}
								class="size-[15px]"
								aria-hidden="true"
							/>
						</span>
						<span
							class={cn(
								'inline-flex size-8 items-center justify-center rounded-full transition-colors duration-state-change',
								!isDark
									? 'bg-surface-container-highest text-foreground'
									: 'bg-transparent text-muted-foreground'
							)}
						>
							<Icon
								icon={!isDark
									? 'material-symbols:light-mode'
									: 'material-symbols:light-mode-outline'}
								class="size-[15px]"
								aria-hidden="true"
							/>
						</span>
					</button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="right" sideOffset={8}>
				<span>{isDark ? 'Mode Terang' : 'Mode Gelap'}</span>
			</Tooltip.Content>
		</Tooltip.Root>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<a
						{...props}
						href={settingsItem.href}
						aria-current={isSettingsActive ? 'page' : undefined}
						aria-label={settingsItem.label}
						class={cn(
							'flex size-10 items-center justify-center rounded-full border transition-colors duration-state-change ease-state-change',
							isSettingsActive
								? 'border-sidebar-active-border bg-sidebar-active text-sidebar-active-foreground'
								: 'border-transparent bg-transparent text-muted-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground'
						)}
					>
						<Icon
							icon={isSettingsActive ? settingsItem.activeIcon : settingsItem.icon}
							class="size-[18px]"
							aria-hidden="true"
						/>
					</a>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="right" sideOffset={8}>
				<span>{settingsItem.label}</span>
			</Tooltip.Content>
		</Tooltip.Root>

		<!-- Profile Avatar Menu (below Settings) -->
		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				title={`${user.name} — ${user.role}`}
				aria-label={`Menu profil ${user.name}`}
				class={cn(
					'relative inline-flex size-10 cursor-pointer items-center justify-center rounded-full border bg-surface-container-lowest transition-colors duration-state-change ease-state-change',
					isProfileActive
						? 'border-brand/55 ring-2 ring-brand/20'
						: 'border-sidebar-border hover:border-outline'
				)}
			>
				<Avatar.Root class="size-full">
					{#if user.avatarUrl}
						<Avatar.Image src={user.avatarUrl} alt={user.name} />
					{/if}
					<Avatar.Fallback class="type-label-md">{user.initials}</Avatar.Fallback>
				</Avatar.Root>
				{#if user.status === 'Online'}
					<span
						aria-hidden="true"
						class="absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 ring-sidebar"
					></span>
				{/if}
			</DropdownMenu.Trigger>

			<DropdownMenu.Content side="right" align="end" sideOffset={10} class="w-60 p-1.5">
				<div class="flex items-center justify-between gap-2 px-2.5 py-2">
					<div class="flex min-w-0 flex-col">
						<span class="type-title-md truncate text-foreground">{user.name}</span>
						<span class="type-body-sm truncate text-muted-foreground">{user.email}</span>
					</div>
					<span
						class="type-label-sm shrink-0 rounded-full bg-success-container px-2 py-0.5 text-success-container-foreground"
					>
						{user.status}
					</span>
				</div>

				<DropdownMenu.Separator />

				<DropdownMenu.Group>
					<DropdownMenu.Item class="cursor-pointer rounded-md">
						{#snippet child({ props })}
							<a {...props} href="/profile">
								<Icon icon="material-symbols:person-outline" class="size-4" aria-hidden="true" />
								<span class="type-body-md">Profil Saya</span>
							</a>
						{/snippet}
					</DropdownMenu.Item>
					<DropdownMenu.Item class="cursor-pointer rounded-md">
						{#snippet child({ props })}
							<a {...props} href="/pengaturan">
								<Icon icon="material-symbols:settings-outline" class="size-4" aria-hidden="true" />
								<span class="type-body-md">Pengaturan</span>
							</a>
						{/snippet}
					</DropdownMenu.Item>
				</DropdownMenu.Group>

				<DropdownMenu.Separator />

				<DropdownMenu.Group>
					<form method="POST" action="/auth/logout" class="w-full">
						<DropdownMenu.Item
							variant="destructive"
							class="w-full cursor-pointer rounded-md text-left"
						>
							{#snippet child({ props })}
								<button {...props} type="submit">
									<Icon icon="material-symbols:logout" class="size-4" aria-hidden="true" />
									<span class="type-body-md">Keluar</span>
								</button>
							{/snippet}
						</DropdownMenu.Item>
					</form>
				</DropdownMenu.Group>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>
</aside>
