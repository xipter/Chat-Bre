<script lang="ts">
	import './layout.css';
	import { onMount } from 'svelte';
	import Icon from '@iconify/svelte';
	import { goto, invalidate } from '$app/navigation';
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
	import { isWithinSchedule } from '#lib/utils/work-hours.js';
	import { toInternalNotificationUrl } from '#lib/utils/notifications.js';
	import favicon from '#lib/assets/favicon.svg';
	import type { LayoutProps } from './$types';

	type NotificationItem = {
		id: number;
		title: string;
		body: string;
		url: string;
		isRead: boolean;
		createdAt: string;
	};

	type NotificationContext = {
		userId: string;
		workspaceId: number;
		preferences: {
			inAppEnabled: boolean;
			soundEnabled: boolean;
			desktopEnabled: boolean;
			scheduleEnabled: boolean;
			scheduleDays: number[];
			scheduleStartTime: string;
			scheduleEndTime: string;
			scheduleTimezone: string;
		};
		unreadCount: number;
		notifications: NotificationItem[];
	};

	let { data, children }: LayoutProps = $props();

	let supabase = $derived(data.supabase);
	let claims = $derived(data.claims);
	let currentPath = $derived(page.url.pathname);
	let pageTitle = $derived(resolvePageTitle(currentPath));
	let isChatWorkspacePage = $derived(currentPath === '/' || currentPath === '/percakapan');
	let isAuthRoute = $derived(currentPath === '/auth' || currentPath.startsWith('/auth/'));

	let currentUser = $derived<ShellUser>(data.shellUser ?? DUMMY_CURRENT_USER);
	let activeNotification = $state<{
		id: number;
		title: string;
		body: string;
		url: string;
	} | null>(null);
	let notificationError = $state('');
	let notificationListOverride = $state<{
		context: NotificationContext;
		notifications: NotificationItem[];
	} | null>(null);
	let notificationUnreadCountOverride = $state<{
		context: NotificationContext;
		count: number;
	} | null>(null);
	let notificationList = $derived(
		notificationListOverride?.context === data.notificationContext
			? notificationListOverride.notifications
			: (data.notificationContext?.notifications ?? [])
	);
	let notificationUnreadCount = $derived(
		notificationUnreadCountOverride?.context === data.notificationContext
			? notificationUnreadCountOverride.count
			: (data.notificationContext?.unreadCount ?? 0)
	);
	let audioContext: AudioContext | null = null;
	let notificationTimeout: ReturnType<typeof setTimeout> | undefined;
	let unreadCountRefresh = 0;

	let navItems = $derived(
		MAIN_NAV_ITEMS.map((item) =>
			item.id === 'kotak-masuk' ? { ...item, unreadCount: data.inboxUnreadTotal } : item
		)
	);

	onMount(() => {
		const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
			if (session?.expires_at !== claims?.exp) {
				void invalidate('supabase:auth').catch((error) => {
					notificationError =
						error instanceof Error ? error.message : 'Sesi autentikasi gagal diperbarui.';
				});
			}
		});

		return () => {
			authListener.subscription.unsubscribe();
			if (notificationTimeout) clearTimeout(notificationTimeout);
			void audioContext?.close().catch((error) => {
				console.error('[chat-bre:notifications] Failed to close notification audio context.', error);
			});
		};
	});

	function unlockNotificationAudio() {
		if (!('AudioContext' in window)) return;
		try {
			audioContext ??= new AudioContext();
			if (audioContext.state === 'suspended') {
				void audioContext.resume().catch((error) => {
					notificationError =
						error instanceof Error ? error.message : 'Suara notifikasi tidak dapat diaktifkan.';
				});
			}
		} catch (error) {
			notificationError =
				error instanceof Error ? error.message : 'Suara notifikasi tidak dapat diaktifkan.';
		}
	}

	function playNotificationSound() {
		if (!audioContext || audioContext.state !== 'running') return;
		try {
			const oscillator = audioContext.createOscillator();
			const gain = audioContext.createGain();
			const now = audioContext.currentTime;
			oscillator.type = 'sine';
			oscillator.frequency.setValueAtTime(740, now);
			oscillator.frequency.setValueAtTime(880, now + 0.1);
			gain.gain.setValueAtTime(0.0001, now);
			gain.gain.exponentialRampToValueAtTime(0.12, now + 0.02);
			gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.24);
			oscillator.connect(gain);
			gain.connect(audioContext.destination);
			oscillator.start(now);
			oscillator.stop(now + 0.25);
			oscillator.onended = () => {
				oscillator.disconnect();
				gain.disconnect();
			};
		} catch (error) {
			notificationError =
				error instanceof Error ? error.message : 'Suara notifikasi gagal diputar.';
		}
	}

	function isSafeInternalPath(value: string): boolean {
		if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return false;
		try {
			return new URL(value, window.location.origin).origin === window.location.origin;
		} catch {
			return false;
		}
	}

	function updateNotificationList(
		payloadRow: unknown,
		context: NotificationContext,
		includeMissing = false
	) {
		const row = payloadRow as {
			id?: unknown;
			user_id?: unknown;
			workspace_id?: unknown;
			title?: unknown;
			body?: unknown;
			url?: unknown;
			is_read?: unknown;
			created_at?: unknown;
		};
		if (
			typeof row.id !== 'number' ||
			row.user_id !== context.userId ||
			row.workspace_id !== context.workspaceId ||
			typeof row.title !== 'string' ||
			typeof row.body !== 'string' ||
			typeof row.url !== 'string' ||
			typeof row.is_read !== 'boolean' ||
			typeof row.created_at !== 'string'
		) {
			return;
		}

		const notification: NotificationItem = {
			id: row.id,
			title: row.title,
			body: row.body,
			url: toInternalNotificationUrl(row.url),
			isRead: row.is_read,
			createdAt: row.created_at
		};
		if (!includeMissing && !notificationList.some((item) => item.id === notification.id)) return;
		notificationListOverride = {
			context,
			notifications: [
				...notificationList.filter((item) => item.id !== notification.id),
				notification
			]
				.sort((left, right) => Date.parse(right.createdAt) - Date.parse(left.createdAt))
				.slice(0, 20)
		};
	}

	async function refreshNotificationUnreadCount(
		context: NotificationContext,
		client: typeof supabase
	) {
		const request = ++unreadCountRefresh;
		const { count, error } = await client
			.from('user_notifications')
			.select('id', { count: 'exact', head: true })
			.eq('user_id', context.userId)
			.eq('workspace_id', context.workspaceId)
			.eq('is_read', false);
		if (request !== unreadCountRefresh) return;
		if (error) {
			notificationError = `Gagal memperbarui jumlah notifikasi belum dibaca: ${error.message}`;
			return;
		}
		notificationUnreadCountOverride = { context, count: count ?? 0 };
	}

	function handleIncomingNotification(payloadRow: unknown, context: NotificationContext) {
		const row = payloadRow as {
			id?: unknown;
			user_id?: unknown;
			workspace_id?: unknown;
			title?: unknown;
			body?: unknown;
			url?: unknown;
		};
		if (
			typeof row.id !== 'number' ||
			row.user_id !== context.userId ||
			row.workspace_id !== context.workspaceId ||
			typeof row.title !== 'string' ||
			typeof row.body !== 'string' ||
			typeof row.url !== 'string' ||
			!context.preferences.inAppEnabled
		) {
			return;
		}

		let scheduleAllowsSound = true;
		let scheduleError = '';
		if (context.preferences.scheduleEnabled) {
			try {
				scheduleAllowsSound = isWithinSchedule(
					new Date(),
					context.preferences.scheduleDays,
					context.preferences.scheduleStartTime,
					context.preferences.scheduleEndTime,
					context.preferences.scheduleTimezone
				);
			} catch (error) {
				scheduleAllowsSound = false;
				scheduleError =
					error instanceof Error
						? error.message
						: 'Jadwal notifikasi personal tidak dapat diperiksa.';
			}
		}

		activeNotification = {
			id: row.id,
			title: row.title,
			body: row.body,
			url: toInternalNotificationUrl(row.url)
		};
		notificationError = scheduleError;
		if (context.preferences.soundEnabled && scheduleAllowsSound) playNotificationSound();
		if (notificationTimeout) clearTimeout(notificationTimeout);
		notificationTimeout = setTimeout(() => {
			activeNotification = null;
		}, 8_000);
	}

	function handleNotificationChannelStatus(status: string, error?: { message?: string }) {
		if (status === 'SUBSCRIBED') {
			notificationError = '';
		} else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
			notificationError =
				error?.message ?? 'Koneksi notifikasi langsung terputus; coba muat ulang halaman.';
		}
	}

	function notificationRealtime(context: NotificationContext | null, client: typeof supabase) {
		return (_element: HTMLElement) => {
			if (!context || !client) return;

			const channel = client
				.channel(`user-notifications:${context.userId}:${context.workspaceId}`)
				.on(
					'postgres_changes',
					{
						event: 'INSERT',
						schema: 'public',
						table: 'user_notifications',
						filter: `user_id=eq.${context.userId}`
					},
					(payload) => {
						updateNotificationList(payload.new, context, true);
						void refreshNotificationUnreadCount(context, client);
						handleIncomingNotification(payload.new, context);
					}
				)
				.on(
					'postgres_changes',
					{
						event: 'UPDATE',
						schema: 'public',
						table: 'user_notifications',
						filter: `user_id=eq.${context.userId}`
					},
					(payload) => {
						updateNotificationList(payload.new, context);
						void refreshNotificationUnreadCount(context, client);
					}
				)
				.subscribe(handleNotificationChannelStatus);

			return () => {
				void client.removeChannel(channel).catch((error) => {
					console.error('[chat-bre:notifications] Failed to remove realtime channel.', error);
				});
			};
		};
	}

	async function markNotificationsRead(ids: number[]) {
		const context = data.notificationContext as NotificationContext | null;
		if (!context || ids.length === 0) return true;

		try {
			const { data: updatedRows, error } = await supabase
				.from('user_notifications')
				.update({ is_read: true, read_at: new Date().toISOString() })
				.in('id', ids)
				.eq('user_id', context.userId)
				.eq('workspace_id', context.workspaceId)
				.eq('is_read', false)
				.select('id');
			if (error) throw new Error(error.message);

			const updatedIds = new Set((updatedRows ?? []).map((row) => row.id));
			const newlyReadCount = notificationList.filter(
				(item) => updatedIds.has(item.id) && !item.isRead
			).length;
			notificationListOverride = {
				context,
				notifications: notificationList.map((item) =>
					updatedIds.has(item.id) ? { ...item, isRead: true } : item
				)
			};
			notificationUnreadCountOverride = {
				context,
				count: Math.max(0, notificationUnreadCount - newlyReadCount)
			};
			notificationError = '';
			return true;
		} catch (error) {
			notificationError =
				error instanceof Error
					? error.message
					: 'Notifikasi tidak dapat ditandai sebagai dibaca.';
			return false;
		}
	}

	async function handleNotificationListOpen() {
		const unreadIds = notificationList.filter((item) => !item.isRead).map((item) => item.id);
		await markNotificationsRead(unreadIds);
	}

	async function openNotification(notification: Pick<NotificationItem, 'id' | 'url'>) {
		if (!isSafeInternalPath(notification.url)) {
			notificationError = 'Tautan notifikasi tidak aman dan tidak dapat dibuka.';
			return false;
		}

		if (!(await markNotificationsRead([notification.id]))) return false;
		activeNotification = null;
		if (notificationTimeout) clearTimeout(notificationTimeout);
		try {
			await goto(notification.url);
			return true;
		} catch (error) {
			notificationError =
				error instanceof Error ? error.message : 'Tautan notifikasi tidak dapat dibuka.';
			return false;
		}
	}

	async function openToastNotification() {
		if (activeNotification) await openNotification(activeNotification);
	}

</script>

<svelte:window onpointerdown={unlockNotificationAudio} onkeydown={unlockNotificationAudio} />

<svelte:head>
	<title>{pageTitle} — {APP_BRAND.name}</title>
	<link rel="icon" href={favicon} />
</svelte:head>

<ModeWatcher />
<span hidden aria-hidden="true" {@attach notificationRealtime(data.notificationContext, supabase)}></span>

{#if activeNotification || notificationError}
	<div class="pointer-events-none fixed right-4 top-4 z-50 flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
		{#if activeNotification}
			<section
				class="pointer-events-auto overflow-hidden rounded-lg border border-border bg-card text-card-foreground shadow-lg"
				aria-label="Notifikasi baru"
				role="status"
				aria-live="polite"
				aria-atomic="true"
			>
				<div class="flex items-start gap-3 p-3">
					<span class="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
						<Icon icon="material-symbols:notifications-active-outline" class="size-4" aria-hidden="true" />
					</span>
					<button
						type="button"
						class="min-w-0 flex-1 text-left"
						onclick={openToastNotification}
						aria-label={`Buka notifikasi: ${activeNotification.title}`}
					>
						<span class="block truncate type-label-md">{activeNotification.title}</span>
						<span class="mt-0.5 line-clamp-2 block type-body-sm text-muted-foreground">
							{activeNotification.body}
						</span>
					</button>
					<button
						type="button"
						class="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground"
						onclick={() => (activeNotification = null)}
						aria-label="Tutup notifikasi"
					>
						<Icon icon="material-symbols:close" class="size-4" aria-hidden="true" />
					</button>
				</div>
			</section>
		{/if}
		{#if notificationError}
			<div
				class="pointer-events-auto flex items-start gap-2 rounded-md border border-destructive/30 bg-destructive-container px-3 py-2 text-destructive-container-foreground shadow-lg"
				role="status"
				aria-live="polite"
			>
				<Icon icon="material-symbols:error-outline" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
				<span class="type-body-sm">{notificationError}</span>
				<button
					type="button"
					class="ml-auto inline-flex size-6 shrink-0 items-center justify-center rounded-md hover:bg-black/5"
					onclick={() => (notificationError = '')}
					aria-label="Tutup pesan kesalahan notifikasi"
				>
					<Icon icon="material-symbols:close" class="size-3.5" aria-hidden="true" />
				</button>
			</div>
		{/if}
	</div>
{/if}

<Tooltip.Provider delayDuration={200}>
	{#if isAuthRoute}
		<div class="min-h-dvh bg-background text-foreground">
			{@render children()}
		</div>
	{:else}
		<div class="flex h-dvh overflow-hidden bg-background text-foreground">
			<AppSidebar
				{currentPath}
				items={navItems}
				settingsItem={SETTINGS_NAV_ITEM}
				user={currentUser}
				brandName={APP_BRAND.name}
				brandIcon={APP_BRAND.logoIcon}
				brandHref={APP_BRAND.homeHref}
				notifications={notificationList}
				notificationUnreadCount={notificationUnreadCount}
				{notificationError}
				onNotificationsOpen={handleNotificationListOpen}
				onNotificationSelect={(notification) => {
					void openNotification(notification);
				}}
			/>

			<div class="flex min-h-0 min-w-0 flex-1 flex-col py-gutter-sm pr-gutter-sm">
				<main
					class={cn(
						'flex min-h-0 flex-1 flex-col gap-gutter-md rounded-xl border border-border bg-surface',
						isChatWorkspacePage ? 'overflow-hidden p-gutter-sm' : 'overflow-y-auto p-gutter-md'
					)}
				>
					{@render children()}
				</main>
			</div>
		</div>
	{/if}
</Tooltip.Provider>
