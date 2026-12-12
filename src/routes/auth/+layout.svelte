<script lang="ts">
	import Icon from '@iconify/svelte';
	import { mode, toggleMode } from 'mode-watcher';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { APP_BRAND } from '#lib/data/shell.js';
	import { cn } from '#lib/utils.js';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();

	let isDark = $derived(mode.current === 'dark');
</script>

<div class="flex min-h-dvh flex-col items-center justify-center p-gutter-sm sm:p-gutter-lg">
	<div
		class="flex w-full max-w-5xl flex-col gap-gutter-md rounded-xl border border-border bg-surface p-gutter-sm sm:p-gutter-md"
	>
		<!-- Compact Top Bar inside Workspace Shell -->
		<header class="flex items-center justify-between gap-gutter-md px-2 py-1">
			<a href="/auth/login" class="inline-flex items-center gap-gutter-sm">
				<span
					class="flex size-10 shrink-0 items-center justify-center rounded-full bg-sidebar-primary text-sidebar-primary-foreground"
				>
					<Icon icon={APP_BRAND.logoIcon} class="size-[18px]" aria-hidden="true" />
				</span>
				<div class="flex items-center gap-2">
					<span class="type-headline-md text-foreground">{APP_BRAND.name}</span>
					<Badge variant="brand" class="hidden sm:inline-flex">Omnichannel</Badge>
				</div>
			</a>

			<!-- Horizontal Pill Theme Toggle (synced with mode-watcher) -->
			<button
				type="button"
				role="switch"
				aria-checked={isDark}
				aria-label={isDark ? 'Ubah ke mode terang' : 'Ubah ke mode gelap'}
				onclick={toggleMode}
				class="inline-flex cursor-pointer items-center gap-1 rounded-full border border-border bg-card p-1 transition-colors duration-state-change ease-state-change"
			>
				<span
					class={cn(
						'inline-flex size-7 items-center justify-center rounded-full transition-colors duration-state-change',
						isDark
							? 'bg-surface-container-highest text-foreground'
							: 'bg-transparent text-muted-foreground'
					)}
				>
					<Icon
						icon={isDark ? 'material-symbols:dark-mode' : 'material-symbols:dark-mode-outline'}
						class="size-[15px]"
						aria-hidden="true"
					/>
				</span>
				<span
					class={cn(
						'inline-flex size-7 items-center justify-center rounded-full transition-colors duration-state-change',
						!isDark
							? 'bg-surface-container-highest text-foreground'
							: 'bg-transparent text-muted-foreground'
					)}
				>
					<Icon
						icon={!isDark ? 'material-symbols:light-mode' : 'material-symbols:light-mode-outline'}
						class="size-[15px]"
						aria-hidden="true"
					/>
				</span>
			</button>
		</header>

		<!-- Main Split Grid: Brand Context Showcase (Desktop) + Auth Card -->
		<div class="grid grid-cols-1 gap-gutter-md lg:grid-cols-12">
			<!-- Left Showcase Panel -->
			<aside
				aria-label="Ringkasan Workspace Chat Bre"
				class="hidden flex-col justify-between gap-gutter-xl rounded-lg border border-border/70 bg-muted p-gutter-xl lg:col-span-5 lg:flex"
			>
				<div class="flex flex-col gap-gutter-md">
					<div class="flex flex-wrap items-center gap-1.5">
						<Badge variant="success">WhatsApp</Badge>
						<Badge variant="brand">Instagram</Badge>
						<Badge variant="muted">Web Chat</Badge>
					</div>

					<h2 class="type-headline-lg text-balance text-foreground">
						Satu kotak masuk hangat untuk seluruh percakapan tim.
					</h2>
					<p class="type-body-sm text-pretty text-muted-foreground">
						Kelola pesanan, balas pelanggan lintas kanal, dan delegasikan obrolan secara real-time
						tanpa berpindah tab.
					</p>
				</div>

				<!-- Mini Live Thread Preview -->
				<div class="flex flex-col gap-gutter-md rounded-lg border border-border bg-card p-gutter-lg">
					<div class="flex items-center justify-between gap-2 border-b border-border pb-gutter-sm">
						<div class="flex items-center gap-2.5">
							<div class="relative shrink-0">
								<Avatar.Root class="size-9">
									<Avatar.Fallback class="type-label-md">NP</Avatar.Fallback>
								</Avatar.Root>
								<span
									aria-hidden="true"
									class="absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 ring-card"
								></span>
							</div>
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Nadia Putri</span>
								<span class="type-mono-sm text-muted-foreground">WhatsApp • 10:42</span>
							</div>
						</div>
						<Badge variant="success">Online</Badge>
					</div>

					<div class="flex flex-col gap-2">
						<div class="max-w-[85%] rounded-lg rounded-bl-sm border border-border bg-muted px-3 py-2">
							<p class="type-body-sm text-foreground">
								Halo tim, apakah resi pesanan #INV-2048 sudah keluar?
							</p>
						</div>

						<div
							class="max-w-[85%] self-end rounded-lg rounded-br-sm border border-bubble-outgoing-border bg-bubble-outgoing px-3 py-2 text-bubble-outgoing-foreground"
						>
							<p class="type-body-sm">
								Sudah Kak Nadia, paket siap dijemput kurir pukul 11:00 WIB.
							</p>
						</div>

						<div class="flex items-center justify-end gap-1 text-muted-foreground">
							<span class="type-mono-sm">10:43</span>
							<Icon icon="material-symbols:done-all" class="size-3.5 text-brand" aria-hidden="true" />
						</div>
					</div>
				</div>

				<!-- Trust & Security Footer -->
				<div class="flex flex-wrap items-center gap-4 border-t border-border pt-gutter-md text-muted-foreground">
					<div class="inline-flex items-center gap-1.5">
						<Icon icon="material-symbols:verified-user-outline" class="size-4 text-brand" aria-hidden="true" />
						<span class="type-label-sm">Verifikasi 2FA & OTP</span>
					</div>
					<div class="inline-flex items-center gap-1.5">
						<Icon icon="material-symbols:bolt-outline" class="size-4 text-brand" aria-hidden="true" />
						<span class="type-label-sm">Sinkronisasi real-time</span>
					</div>
				</div>
			</aside>

			<!-- Right Auth Form Card -->
			<main
				class="flex flex-col justify-center rounded-lg border border-border bg-card p-6 sm:p-8 lg:col-span-7"
			>
				<div class="mx-auto flex w-full max-w-md flex-col">
					{@render children()}
				</div>
			</main>
		</div>
	</div>
</div>
