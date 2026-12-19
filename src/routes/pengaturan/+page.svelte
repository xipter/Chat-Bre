<script lang="ts">
	import Icon from '@iconify/svelte';
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onMount } from 'svelte';
	import { untrack } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import {
		CHANNEL_PROVIDERS,
		TIMEZONE_OPTIONS,
		getChannelProviderMeta,
		type ChannelProvider,
		type ChannelProviderMeta,
		type WorkspaceSettings
	} from '#lib/data/settings.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const weekdays = [
		{ value: 1, label: 'Sen' },
		{ value: 2, label: 'Sel' },
		{ value: 3, label: 'Rab' },
		{ value: 4, label: 'Kam' },
		{ value: 5, label: 'Jum' },
		{ value: 6, label: 'Sab' },
		{ value: 7, label: 'Min' }
	];

	function toUiSettings(source: WorkspaceSettings): WorkspaceSettings {
		return structuredClone(source);
	}

	let settings = $state<WorkspaceSettings>(untrack(() => toUiSettings(data.settings)));

	let activeTab = $state<'umum' | 'kanal' | 'notifikasi'>('umum');
	let savedNotice = $state(false);
	let isSaving = $state(false);
	let copiedWebhook = $state(false);
	let actionError = $state('');
	let browserPushSupported = $state(false);
	let serviceWorkerAvailable = $state(false);
	let browserPushSubscribed = $state(false);
	let isBrowserPushBusy = $state(false);
	let browserPushMessage = $state('');
	let notificationTestMessage = $state('');
	let simulationMessage = $state('');
	let simulationError = $state('');
	let isSimulating = $state(false);
	let simulationContactName = $state('Pelanggan Uji Notifikasi');
	let simulationBody = $state('Ini adalah pesan simulasi untuk menguji routing dan notifikasi.');
	let selectedSimulationChannelId = $state('');

	// Add channel dialog state
	let addChannelOpen = $state(false);
	let selectedProvider = $state<ChannelProvider>('whatsapp');
	let newAccountName = $state('');
	let newIdentifier = $state('');
	let newAssignedTeamId = $state('');

	// Odoo UI state
	let showOdooKey = $state(false);
	let odooTestMessage = $state('');

	const timezoneItems = TIMEZONE_OPTIONS.map((item) => ({ value: item.value, label: item.label }));
	let teamItems = $derived(data.teams.map((team) => ({ value: team.id, label: team.name })));

	let selectedTimezoneLabel = $derived(
		timezoneItems.find((item) => item.value === settings.timezone)?.label ?? settings.timezone
	);
	let selectedTeamLabel = $derived(
		teamItems.find((item) => item.value === newAssignedTeamId)?.label ?? 'Pilih Team'
	);
	let activeProviderMeta = $derived(getChannelProviderMeta(selectedProvider));
	let personalTimezoneLabel = $derived(
		timezoneItems.find((item) => item.value === settings.notificationSchedule.timezone)?.label ??
			settings.notificationSchedule.timezone
	);
	let simulationChannelItems = $derived(
		settings.channels
			.filter((channel) => channel.connected)
			.map((channel) => ({ value: channel.id, label: channel.accountName }))
	);

	function providerToneClass(tone: ChannelProviderMeta['iconTone']): string {
		if (tone === 'success') return 'bg-success-container text-success-container-foreground';
		if (tone === 'brand') return 'bg-brand-container text-brand-container-foreground';
		if (tone === 'warning') return 'bg-warning-container text-warning-container-foreground';
		return 'bg-secondary text-foreground';
	}

	function triggerSavedNotice() {
		savedNotice = true;
		setTimeout(() => {
			savedNotice = false;
		}, 2500);
	}

	async function postSettingsAction(action: string, payload: Record<string, string>) {
		isSaving = true;
		actionError = '';
		try {
			const body = new URLSearchParams(payload);
			const res = await fetch(`?/${action}`, {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: body.toString()
			});
			const result = deserialize(await res.text());
			if (!res.ok || result.type === 'failure' || result.type === 'error') {
				const message =
					result.type === 'failure' && typeof result.data?.errorMessage === 'string'
						? result.data?.errorMessage
						: result.type === 'error' && typeof result.error?.message === 'string'
							? result.error?.message
							: undefined;
				throw new Error(message || `Gagal menyimpan perubahan (HTTP ${res.status}).`);
			}
			await invalidateAll();
			settings = toUiSettings(data.settings);
			triggerSavedNotice();
		} catch (error) {
			actionError = error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan.';
		} finally {
			isSaving = false;
		}
	}

	async function handleSaveCurrentTab() {
		if (activeTab === 'umum') {
			await postSettingsAction('saveGeneral', {
				workspaceName: settings.workspaceName,
				timezone: settings.timezone,
				roundRobin: settings.roundRobin ? '1' : '0',
				afterHoursAutoReply: settings.afterHoursAutoReply ? '1' : '0',
				businessDays: [...settings.businessDays]
					.sort((a, b) => a - b)
					.join(','),
				businessStartTime: settings.businessStartTime,
				businessEndTime: settings.businessEndTime,
				afterHoursReplyMessage: settings.afterHoursReplyMessage,
				afterHoursReplyCooldownMinutes: String(settings.afterHoursReplyCooldownMinutes)
			});
		} else if (activeTab === 'kanal') {
			await handleSaveOdoo();
		} else {
			const payload: Record<string, string> = {};
			for (const pref of settings.notifications) {
				payload[pref.id] = pref.enabled ? '1' : '0';
			}
			payload.inAppEnabled = settings.notificationSchedule.inAppEnabled ? '1' : '0';
			payload.notifyOnAssignedIndividual = settings.notificationSchedule.notifyOnAssignedIndividual
				? '1'
				: '0';
			payload.notifyOnAssignedTeam = settings.notificationSchedule.notifyOnAssignedTeam ? '1' : '0';
			payload.scheduleEnabled = settings.notificationSchedule.enabled ? '1' : '0';
			payload.scheduleDays = [...settings.notificationSchedule.days]
				.sort((a, b) => a - b)
				.join(',');
			payload.scheduleStartTime = settings.notificationSchedule.startTime;
			payload.scheduleEndTime = settings.notificationSchedule.endTime;
			payload.scheduleTimezone = settings.notificationSchedule.timezone;
			await postSettingsAction('saveNotifications', payload);
		}
	}

	function toggleScheduleDay(days: number[], day: number): number[] {
		return days.includes(day)
			? days.filter((selectedDay) => selectedDay !== day)
			: [...days, day].sort((a, b) => a - b);
	}

	function toApplicationServerKey(value: string): ArrayBuffer {
		const padding = '='.repeat((4 - (value.length % 4)) % 4);
		const base64 = `${value.replace(/-/g, '+').replace(/_/g, '/')}${padding}`;
		const raw = atob(base64);
		const bytes = new Uint8Array(raw.length);
		for (let index = 0; index < raw.length; index += 1) {
			bytes[index] = raw.charCodeAt(index);
		}
		return bytes.buffer;
	}

	async function readApiResponse(response: Response): Promise<Record<string, unknown>> {
		let payload: Record<string, unknown> = {};
		try {
			const value: unknown = await response.json();
			if (value && typeof value === 'object') payload = value as Record<string, unknown>;
		} catch {
			// A non-JSON response is converted into an explicit status error below.
		}
		if (!response.ok) {
			throw new Error(
				typeof payload.error === 'string'
					? payload.error
					: `Permintaan gagal (HTTP ${response.status}).`
			);
		}
		return payload;
	}

	onMount(() => {
		browserPushSupported =
			'serviceWorker' in navigator &&
			'PushManager' in window &&
			'Notification' in window &&
			Boolean(data.vapidPublicKey);

		if (!browserPushSupported) return;
		void (async () => {
			try {
				const registration = await navigator.serviceWorker.getRegistration();
				serviceWorkerAvailable = Boolean(registration);
				if (registration) {
					browserPushSubscribed = Boolean(await registration.pushManager.getSubscription());
				}
			} catch (error) {
				browserPushMessage =
					error instanceof Error ? error.message : 'Status notifikasi browser tidak dapat dimuat.';
			}
		})();
	});

	async function enableBrowserPush() {
		isBrowserPushBusy = true;
		browserPushMessage = '';
		try {
			if (!browserPushSupported || !data.vapidPublicKey) {
				throw new Error('Notifikasi push tidak didukung atau belum dikonfigurasi pada browser ini.');
			}
			const permission = await Notification.requestPermission();
			if (permission !== 'granted') throw new Error('Izin notifikasi browser tidak diberikan.');

			let registration = await navigator.serviceWorker.getRegistration();
			if (!registration) {
				registration = await navigator.serviceWorker.register('/service-worker.js', {
					type: 'module'
				});
			}
			serviceWorkerAvailable = true;
			let subscription = await registration.pushManager.getSubscription();
			const createdSubscription = !subscription;
			subscription ??= await registration.pushManager.subscribe({
				userVisibleOnly: true,
				applicationServerKey: toApplicationServerKey(data.vapidPublicKey)
			});

			try {
				await readApiResponse(
					await fetch('/api/notifications/push-subscription', {
						method: 'POST',
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify({ subscription: subscription.toJSON() })
					})
				);
			} catch (error) {
				if (createdSubscription) {
					try {
						await subscription.unsubscribe();
					} catch (cleanupError) {
						const primaryMessage =
							error instanceof Error ? error.message : 'Gagal menyimpan langganan push.';
						const cleanupMessage =
							cleanupError instanceof Error
								? cleanupError.message
								: 'gagal membersihkan langganan lokal';
						throw new Error(`${primaryMessage} Selain itu, ${cleanupMessage}.`);
					}
				}
				throw error;
			}
			browserPushSubscribed = true;
			browserPushMessage = 'Notifikasi browser berhasil diaktifkan pada perangkat ini.';
		} catch (error) {
			browserPushMessage =
				error instanceof Error ? error.message : 'Gagal mengaktifkan notifikasi browser.';
		} finally {
			isBrowserPushBusy = false;
		}
	}

	async function disableBrowserPush() {
		isBrowserPushBusy = true;
		browserPushMessage = '';
		try {
			const registration = await navigator.serviceWorker.getRegistration();
			const subscription = await registration?.pushManager.getSubscription();
			if (!subscription) {
				browserPushSubscribed = false;
				browserPushMessage = 'Tidak ada langganan push pada perangkat ini.';
				return;
			}
			await readApiResponse(
				await fetch('/api/notifications/push-subscription', {
					method: 'DELETE',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify({ endpoint: subscription.endpoint })
				})
			);
			const unsubscribed = await subscription.unsubscribe();
			if (!unsubscribed) {
				throw new Error('Langganan server dihapus, tetapi browser tidak dapat menonaktifkannya.');
			}
			browserPushSubscribed = false;
			browserPushMessage = 'Notifikasi browser dinonaktifkan pada perangkat ini.';
		} catch (error) {
			browserPushMessage =
				error instanceof Error ? error.message : 'Gagal menonaktifkan notifikasi browser.';
		} finally {
			isBrowserPushBusy = false;
		}
	}

	async function sendTestPush() {
		notificationTestMessage = '';
		try {
			await readApiResponse(
				await fetch('/api/notifications/test', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: '{}'
				})
			);
			notificationTestMessage = 'Notifikasi uji berhasil dikirim.';
		} catch (error) {
			notificationTestMessage =
				error instanceof Error ? error.message : 'Gagal mengirim notifikasi uji.';
		}
	}

	async function simulateNotification() {
		simulationMessage = '';
		simulationError = '';
		isSimulating = true;
		const body: { channelId?: number; contactName: string; message: string } = {
			contactName: simulationContactName,
			message: simulationBody
		};
		if (selectedSimulationChannelId) body.channelId = Number(selectedSimulationChannelId);
		try {
			const result = await readApiResponse(
				await fetch('/api/notifications/simulate', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(body)
				})
			);
			simulationMessage = 'Simulasi pesan berhasil dijalankan.';
			const warnings = Array.isArray(result.warnings)
				? result.warnings.filter((warning): warning is string => typeof warning === 'string')
				: [];
			if (warnings.length > 0) simulationError = warnings.join(' ');
		} catch (error) {
			simulationError =
				error instanceof Error ? error.message : 'Gagal menjalankan simulasi pesan.';
		} finally {
			isSimulating = false;
		}
	}

	async function handleSaveOdoo() {
		await postSettingsAction('saveOdoo', {
			connected: settings.odoo.connected ? '1' : '0',
			url: settings.odoo.url,
			database: settings.odoo.database,
			username: settings.odoo.username,
			syncContacts: settings.odoo.syncContacts ? '1' : '0',
			syncSalesOrders: settings.odoo.syncSalesOrders ? '1' : '0'
		});
	}

	function openAddChannelDialog() {
		selectedProvider = 'whatsapp';
		newAccountName = '';
		newIdentifier = '';
		newAssignedTeamId = data.teams[0]?.id ?? '';
		addChannelOpen = true;
	}

	async function handleToggleChannel(channelId: string, connected: boolean) {
		await postSettingsAction('toggleChannel', {
			channelId,
			connected: connected ? '1' : '0'
		});
	}

	async function handleRemoveChannel(channelId: string) {
		await postSettingsAction('deleteChannel', { channelId });
	}

	function handleTestOdoo() {
		odooTestMessage = settings.odoo.url.trim()
			? `Konfigurasi ${settings.odoo.database || 'Odoo'} (${settings.odoo.url}) siap disimpan.`
			: 'Masukkan URL server Odoo terlebih dahulu.';
		setTimeout(() => {
			odooTestMessage = '';
		}, 3000);
	}

	async function handleCopyWebhook() {
		try {
			await navigator.clipboard.writeText(settings.webhookUrl);
		} catch (error) {
			actionError =
				error instanceof Error ? error.message : 'Tidak dapat menyalin endpoint webhook.';
			return;
		}
		copiedWebhook = true;
		setTimeout(() => {
			copiedWebhook = false;
		}, 1800);
	}
</script>

<div class="flex flex-col gap-gutter-md">
	<!-- Page Header + Tabs & Save Action -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<div class="flex flex-wrap items-center gap-gutter-sm">
			<h1 class="type-title-lg text-foreground">Pengaturan</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Bagian pengaturan">
					<Tabs.Trigger value="umum">Umum</Tabs.Trigger>
					<Tabs.Trigger value="kanal">Kanal &amp; Integrasi</Tabs.Trigger>
					<Tabs.Trigger value="notifikasi">Notifikasi</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		<div class="flex items-center gap-gutter-sm">
			{#if savedNotice}
				<Badge variant="success" class="h-8 px-3">
					<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
					Perubahan tersimpan
				</Badge>
			{/if}

			{#if data.canEditWorkspace || activeTab === 'notifikasi'}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								size="icon"
								onclick={handleSaveCurrentTab}
								disabled={isSaving}
								aria-label={isSaving ? 'Menyimpan perubahan' : 'Simpan Perubahan'}
								title={isSaving ? 'Menyimpan perubahan' : 'Simpan Perubahan'}
							>
								<Icon icon="material-symbols:save-outline" class="size-[18px]" aria-hidden="true" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6}>
						<span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
					</Tooltip.Content>
				</Tooltip.Root>
			{/if}
		</div>
	</div>

	{#if form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{form.errorMessage}</span>
		</div>
	{/if}
	{#if actionError}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{actionError}</span>
		</div>
	{/if}

	{#if activeTab === 'umum'}
		<!-- 2-Column Settings Grid -->
		<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
			<!-- Left Column: Workspace & Jam Operasional -->
			<div class="flex min-w-0 flex-col gap-gutter-md lg:col-span-6">
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Identitas Workspace</h2>
						<p class="type-body-sm text-muted-foreground">
							Informasi dasar yang tampil di widget obrolan pelanggan.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex flex-col gap-1.5">
							<Label for="workspace-name" class="type-label-md">Nama Workspace</Label>
							<Input
								id="workspace-name"
								bind:value={settings.workspaceName}
								disabled={!data.canEditWorkspace}
							/>
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Zona Waktu</Label>
							<Select.Root
								type="single"
								items={timezoneItems}
								bind:value={settings.timezone}
								disabled={!data.canEditWorkspace}
							>
								<Select.Trigger>
									<span>{selectedTimezoneLabel}</span>
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										{#each timezoneItems as tz (tz.value)}
											<Select.Item value={tz.value} label={tz.label} />
										{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</div>
					</div>
				</Card.Root>

				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Otomatisasi &amp; Jam Kerja</h2>
						<p class="type-body-sm text-muted-foreground">
							Atur distribusi percakapan dan balasan otomatis tim.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Distribusi Otomatis (Round-Robin)</span>
								<span class="type-body-sm text-muted-foreground">
									Bagikan pesan masuk ke agen yang sedang online.
								</span>
							</div>
							<Switch
								bind:checked={settings.roundRobin}
								disabled={!data.canEditWorkspace}
								aria-label="Distribusi otomatis Round-Robin"
							/>
						</div>

						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Balas otomatis di luar jam kerja</span>
								<span class="type-body-sm text-muted-foreground">
									Aktifkan balasan otomatis di luar jam kerja bisnis workspace.
								</span>
							</div>
							<Switch
								bind:checked={settings.afterHoursAutoReply}
								disabled={!data.canEditWorkspace}
								aria-label="Balas otomatis di luar jam kerja"
							/>
						</div>
						<p class="type-body-sm text-muted-foreground">
							<span class="type-label-sm text-foreground">Jam kerja bisnis workspace:</span>
							{settings.afterHoursSchedule}
						</p>

						<fieldset class="flex flex-col gap-3 rounded-md border border-border p-3">
							<legend class="px-1 type-label-md text-foreground">Hari &amp; jam kerja</legend>
							<div class="flex flex-wrap gap-1.5" aria-label="Hari operasional workspace">
								{#each weekdays as day (day.value)}
									<button
										type="button"
										disabled={!data.canEditWorkspace}
										aria-pressed={settings.businessDays.includes(day.value)}
										aria-label={`${day.label}${settings.businessDays.includes(day.value) ? ', aktif' : ', nonaktif'}`}
										onclick={() =>
											(settings.businessDays = toggleScheduleDay(settings.businessDays, day.value))}
										class={cn(
											'min-w-9 rounded-md border px-2 py-1 type-label-sm transition-colors',
											settings.businessDays.includes(day.value)
												? 'border-primary bg-primary text-primary-foreground'
												: 'border-border bg-muted text-muted-foreground hover:text-foreground',
											!data.canEditWorkspace && 'cursor-not-allowed opacity-60'
										)}
									>
										{day.label}
									</button>
								{/each}
							</div>
							<div class="grid grid-cols-2 gap-3">
								<div class="flex flex-col gap-1.5">
									<Label for="business-start-time" class="type-label-sm">Mulai</Label>
									<Input
										id="business-start-time"
										type="time"
										bind:value={settings.businessStartTime}
										disabled={!data.canEditWorkspace}
									/>
								</div>
								<div class="flex flex-col gap-1.5">
									<Label for="business-end-time" class="type-label-sm">Selesai</Label>
									<Input
										id="business-end-time"
										type="time"
										bind:value={settings.businessEndTime}
										disabled={!data.canEditWorkspace}
									/>
								</div>
							</div>
						</fieldset>

						<div class="flex flex-col gap-3 rounded-md border border-border p-3">
							<div class="flex flex-col gap-1">
								<Label for="after-hours-reply" class="type-label-md">Pesan di luar jam kerja</Label>
								<textarea
									id="after-hours-reply"
									bind:value={settings.afterHoursReplyMessage}
									disabled={!data.canEditWorkspace}
									maxlength="1000"
									rows="3"
									class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 type-body-sm text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
									placeholder="Tulis balasan otomatis untuk pelanggan..."
								></textarea>
							</div>
							<div class="flex max-w-xs flex-col gap-1.5">
								<Label for="after-hours-cooldown" class="type-label-sm">
									Jeda balasan ulang (menit)
								</Label>
								<Input
									id="after-hours-cooldown"
									type="number"
									min="0"
									max="10080"
									step="1"
									bind:value={settings.afterHoursReplyCooldownMinutes}
									disabled={!data.canEditWorkspace}
								/>
							</div>
						</div>
					</div>
				</Card.Root>
			</div>

			<!-- Right Column: Ringkasan Kanal Terhubung -->
			<div class="flex min-w-0 flex-col gap-gutter-md lg:col-span-6">
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Kanal Terhubung</h2>
							<p class="type-body-sm text-muted-foreground">
								Ringkasan saluran pesan aktif ({settings.channels.filter((c) => c.connected).length} dari {settings.channels.length} akun).
							</p>
						</div>
						<Button variant="secondary" size="sm" onclick={() => (activeTab = 'kanal')}>
							Kelola Kanal
						</Button>
					</div>

					<div class="flex flex-col gap-gutter-md">
						{#each settings.channels as channel (channel.id)}
							{@const meta = getChannelProviderMeta(channel.provider)}
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
								<div class="flex min-w-0 items-center gap-gutter-md">
									<span
										class={cn(
											'flex size-10 shrink-0 items-center justify-center rounded-full',
											providerToneClass(meta.iconTone)
										)}
									>
										<Icon icon={meta.icon} class="size-5" aria-hidden="true" />
									</span>
									<div class="flex min-w-0 flex-col">
										<span class="type-title-md truncate text-foreground">{channel.accountName}</span>
										<span
											class={cn(
												'truncate text-muted-foreground',
												meta.isMono ? 'type-mono-sm' : 'type-body-sm'
											)}
										>
											{channel.identifier}
										</span>
									</div>
								</div>

								<Badge variant={channel.connected ? 'success' : 'muted'} class="shrink-0 px-2.5 py-1">
									{channel.connected ? 'Terhubung' : 'Dijeda'}
								</Badge>
							</div>
						{/each}
					</div>
				</Card.Root>
			</div>
		</div>
	{:else if activeTab === 'kanal'}
		<!-- Kanal & Integrasi Tab -->
		<div class="flex flex-col gap-gutter-md">
			<!-- Card 1: Status Koneksi Kanal (Tabel Multi-Akun) -->
			<Card.Root class="gap-gutter-md p-gutter-lg">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Status Koneksi Kanal</h2>
						<p class="type-body-sm text-muted-foreground">
							Kelola multi-akun kanal pesan (WhatsApp, Email, Instagram, Facebook). Tiap jenis kanal dapat memiliki lebih dari satu akun.
						</p>
					</div>

					{#if data.canEditWorkspace}
						<Button onclick={openAddChannelDialog} class="type-label-md">
							<Icon icon="material-symbols:add-circle-outline" data-icon="inline-start" aria-hidden="true" />
							Tambah Kanal
						</Button>
					{/if}
				</div>

				<div class="overflow-hidden rounded-md border border-border">
					<Table.Root>
						<Table.Header>
							<Table.Row class="border-b border-border bg-muted hover:bg-muted">
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Jenis Kanal</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Nama Akun &amp; Identitas</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Team Tujuan</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Status</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-right text-muted-foreground">Aksi</Table.Head>
							</Table.Row>
						</Table.Header>

						<Table.Body>
							{#if settings.channels.length === 0}
								<Table.Row>
									<Table.Cell colspan={5} class="py-10 text-center">
										<p class="type-body-md text-muted-foreground">
											Belum ada kanal terhubung. Klik "Tambah Kanal" untuk mulai menghubungkan akun.
										</p>
									</Table.Cell>
								</Table.Row>
							{:else}
								{#each settings.channels as channel (channel.id)}
									{@const meta = getChannelProviderMeta(channel.provider)}
									<Table.Row class="border-b border-border transition-colors duration-state-change hover:bg-muted">
										<Table.Cell class="px-gutter-lg py-2.5">
											<div class="flex items-center gap-2.5">
												<span
													class={cn(
														'flex size-9 shrink-0 items-center justify-center rounded-full',
														providerToneClass(meta.iconTone)
													)}
												>
													<Icon icon={meta.icon} class="size-[18px]" aria-hidden="true" />
												</span>
												<span class="type-label-lg text-foreground">{meta.label}</span>
											</div>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<div class="flex flex-col">
												<span class="type-title-md text-foreground">{channel.accountName}</span>
												<span
													class={cn(
														'text-muted-foreground',
														meta.isMono ? 'type-mono-sm' : 'type-body-sm'
													)}
												>
													{channel.identifier}
												</span>
											</div>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<span class="type-body-md text-foreground">{channel.assignedTeam}</span>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<Badge variant={channel.connected ? 'success' : 'muted'} class="px-2.5 py-1">
												{channel.connected ? 'Terhubung' : 'Dijeda'}
											</Badge>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5 text-right">
											{#if data.canEditWorkspace}
												<div class="inline-flex items-center justify-end gap-2.5">
													<Switch
														checked={channel.connected}
														onCheckedChange={(checked) => {
															channel.connected = checked;
															void handleToggleChannel(channel.id, checked);
														}}
														aria-label={`Aktifkan ${channel.accountName}`}
													/>
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={`Hapus ${channel.accountName}`}
														title={`Hapus ${channel.accountName}`}
														onclick={() => handleRemoveChannel(channel.id)}
													>
														<Icon icon="material-symbols:delete-outline" class="size-4" aria-hidden="true" />
													</Button>
												</div>
											{/if}
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Root>

			<!-- Row 2: Integrasi Odoo (Single Connection) & Webhook API -->
			<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
				<!-- Card 2: Integrasi Odoo (1 Koneksi Tunggal) -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-md p-gutter-lg">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="flex items-center gap-gutter-md">
								<span
									class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
								>
									<Icon icon="material-symbols:hub-outline" class="size-5" aria-hidden="true" />
								</span>
								<div class="flex flex-col">
									<div class="flex items-center gap-2">
										<h2 class="type-title-lg text-foreground">Integrasi Odoo</h2>
										<Badge variant="outline" class="px-2">1 Koneksi</Badge>
									</div>
									<p class="type-body-sm text-muted-foreground">
										Sinkronisasi kontak pelanggan &amp; status pesanan dari satu instance Odoo ERP.
									</p>
								</div>
							</div>

							<div class="flex items-center gap-2.5">
								<Badge variant={settings.odoo.connected ? 'success' : 'muted'} class="px-2.5 py-1">
									{settings.odoo.connected ? 'Terhubung' : 'Terputus'}
								</Badge>
								<Switch
									bind:checked={settings.odoo.connected}
									disabled={!data.canEditWorkspace}
									aria-label="Aktifkan integrasi Odoo"
								/>
							</div>
						</div>

						<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
							<div class="flex flex-col gap-1.5">
								<Label for="odoo-url" class="type-label-md">URL Server Odoo</Label>
								<Input
									id="odoo-url"
									type="url"
									bind:value={settings.odoo.url}
									disabled={!data.canEditWorkspace}
									placeholder="https://erp.perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-db" class="type-label-md">Nama Database</Label>
								<Input
									id="odoo-db"
									bind:value={settings.odoo.database}
									disabled={!data.canEditWorkspace}
									placeholder="odoo_prod"
									class="type-mono-sm"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-user" class="type-label-md">Username / Email</Label>
								<Input
									id="odoo-user"
									type="email"
									bind:value={settings.odoo.username}
									disabled={!data.canEditWorkspace}
									placeholder="integration@perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-key" class="type-label-md">API Key (Server Env)</Label>
								<div class="relative flex items-center">
									<Input
										id="odoo-key"
										type={showOdooKey ? 'text' : 'password'}
										bind:value={settings.odoo.apiKey}
										disabled={!data.canEditWorkspace}
										placeholder="Dikelola via server env/vault"
										class="type-mono-sm pr-10"
									/>
									<button
										type="button"
										onclick={() => (showOdooKey = !showOdooKey)}
										aria-label={showOdooKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
										class="absolute right-2.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
									>
										<Icon
											icon={showOdooKey
												? 'material-symbols:visibility-off-outline'
												: 'material-symbols:visibility-outline'}
											class="size-4"
											aria-hidden="true"
										/>
									</button>
								</div>
							</div>
						</div>

						<div class="flex flex-col gap-2">
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted px-3.5 py-2.5">
								<span class="type-body-sm text-foreground">Sinkronisasi data kontak pelanggan Odoo</span>
								<Switch
									bind:checked={settings.odoo.syncContacts}
									disabled={!data.canEditWorkspace}
									aria-label="Sinkronisasi kontak Odoo"
								/>
							</div>
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted px-3.5 py-2.5">
								<span class="type-body-sm text-foreground">Tampilkan kartu pesanan Sales Order di ruang chat</span>
								<Switch
									bind:checked={settings.odoo.syncSalesOrders}
									disabled={!data.canEditWorkspace}
									aria-label="Sinkronisasi pesanan Odoo"
								/>
							</div>
						</div>

						{#if odooTestMessage}
							<div class="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2">
								<Icon icon="material-symbols:check-circle-outline" class="size-4 text-success" aria-hidden="true" />
								<span class="type-body-sm text-foreground">{odooTestMessage}</span>
							</div>
						{/if}

						<div class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-gutter-md">
							<span class="type-mono-sm text-muted-foreground">
								Sinkronisasi: {settings.odoo.lastSync}
							</span>
							{#if data.canEditWorkspace}
								<div class="flex items-center gap-2">
									<Button variant="secondary" size="sm" onclick={handleTestOdoo}>
										Uji Koneksi
									</Button>
									<Button size="sm" onclick={handleSaveOdoo} disabled={isSaving}>
										Simpan Odoo
									</Button>
								</div>
							{/if}
						</div>
					</Card.Root>
				</div>

				<!-- Card 3: Webhook & API -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-md p-gutter-lg">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Webhook &amp; API</h2>
							<p class="type-body-sm text-muted-foreground">
								Gunakan endpoint ini untuk menerima event pesan masuk dan status pengiriman dari semua kanal terhubung.
							</p>
						</div>

						<div class="flex flex-col gap-gutter-md">
							<div class="flex flex-col gap-1.5">
								<Label for="webhook-url" class="type-label-md">Endpoint Webhook</Label>
								<div class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
									<Input id="webhook-url" value={settings.webhookUrl} readonly class="type-mono-sm min-w-0 flex-1" />
									<Button variant="secondary" size="sm" onclick={handleCopyWebhook} class="shrink-0">
										<Icon
											icon={copiedWebhook
												? 'material-symbols:check'
												: 'material-symbols:content-copy-outline'}
											data-icon="inline-start"
											aria-hidden="true"
										/>
										{copiedWebhook ? 'Tersalin' : 'Salin'}
									</Button>
								</div>
							</div>

							<div class="rounded-md border border-border bg-muted p-3">
								<p class="type-label-md text-foreground">Event Aktif</p>
								<div class="mt-2 flex flex-wrap gap-1.5">
									<Badge variant="outline" class="type-mono-sm">message.received</Badge>
									<Badge variant="outline" class="type-mono-sm">message.sent</Badge>
									<Badge variant="outline" class="type-mono-sm">conversation.resolved</Badge>
									<Badge variant="outline" class="type-mono-sm">odoo.order.synced</Badge>
								</div>
							</div>
						</div>
					</Card.Root>
				</div>
			</div>
		</div>
	{:else}
		<!-- Notifikasi Tab -->
		<div class="flex max-w-3xl flex-col gap-gutter-md">
			<Card.Root class="gap-gutter-md p-gutter-lg">
				<div class="flex flex-col gap-1">
					<h2 class="type-title-lg text-foreground">Preferensi Notifikasi</h2>
					<p class="type-body-sm text-muted-foreground">
						Pilih jenis peringatan dan jam penerimaan notifikasi untuk akun Anda.
					</p>
				</div>

				<div class="flex flex-col gap-gutter-sm">
					{#each settings.notifications as pref (pref.id)}
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">{pref.title}</span>
								<span class="type-body-sm text-muted-foreground">{pref.description}</span>
							</div>
							<Switch bind:checked={pref.enabled} aria-label={pref.title} />
						</div>
					{/each}
				</div>

				<div class="flex flex-col gap-3 rounded-md border border-border p-3">
					<div class="flex items-center justify-between gap-4">
						<div class="flex flex-col">
							<span class="type-label-lg text-foreground">Notifikasi dalam aplikasi</span>
							<span class="type-body-sm text-muted-foreground">
								Tampilkan banner saat pesan masuk atau percakapan ditugaskan kepada Anda.
							</span>
						</div>
						<Switch
							bind:checked={settings.notificationSchedule.inAppEnabled}
							aria-label="Notifikasi dalam aplikasi"
						/>
					</div>
					<div class="flex items-center justify-between gap-4">
						<div class="flex flex-col">
							<span class="type-label-md text-foreground">Penugasan langsung</span>
							<span class="type-body-sm text-muted-foreground">Beri tahu saya saat percakapan ditugaskan kepada saya.</span>
						</div>
						<Switch
							bind:checked={settings.notificationSchedule.notifyOnAssignedIndividual}
							aria-label="Notifikasi saat ditugaskan langsung"
						/>
					</div>
					<div class="flex items-center justify-between gap-4">
						<div class="flex flex-col">
							<span class="type-label-md text-foreground">Penugasan ke team</span>
							<span class="type-body-sm text-muted-foreground">Beri tahu saya saat percakapan ditugaskan ke team saya.</span>
						</div>
						<Switch
							bind:checked={settings.notificationSchedule.notifyOnAssignedTeam}
							aria-label="Notifikasi saat ditugaskan ke team"
						/>
					</div>
				</div>

				<div class="flex flex-col gap-3 rounded-md border border-border p-3">
					<div class="flex items-center justify-between gap-4">
						<div class="flex flex-col">
							<span class="type-label-lg text-foreground">Jadwal notifikasi personal</span>
							<span class="type-body-sm text-muted-foreground">
								Batasi banner dan suara ke hari serta jam pilihan Anda.
							</span>
						</div>
						<Switch
							bind:checked={settings.notificationSchedule.enabled}
							aria-label="Aktifkan jadwal notifikasi personal"
						/>
					</div>

					{#if settings.notificationSchedule.enabled}
						<fieldset class="flex flex-col gap-2">
							<legend class="type-label-sm text-foreground">Hari aktif</legend>
							<div class="flex flex-wrap gap-1.5">
								{#each weekdays as day (day.value)}
									<button
										type="button"
										aria-pressed={settings.notificationSchedule.days.includes(day.value)}
										aria-label={`${day.label}${settings.notificationSchedule.days.includes(day.value) ? ', aktif' : ', nonaktif'}`}
										onclick={() =>
											(settings.notificationSchedule.days = toggleScheduleDay(
												settings.notificationSchedule.days,
												day.value
											))}
										class={cn(
											'min-w-9 rounded-md border px-2 py-1 type-label-sm transition-colors',
											settings.notificationSchedule.days.includes(day.value)
												? 'border-primary bg-primary text-primary-foreground'
												: 'border-border bg-muted text-muted-foreground hover:text-foreground'
										)}
									>
										{day.label}
									</button>
								{/each}
							</div>
						</fieldset>

						<div class="grid grid-cols-1 gap-3 sm:grid-cols-3">
							<div class="flex flex-col gap-1.5">
								<Label for="notification-start-time" class="type-label-sm">Mulai</Label>
								<Input
									id="notification-start-time"
									type="time"
									bind:value={settings.notificationSchedule.startTime}
								/>
							</div>
							<div class="flex flex-col gap-1.5">
								<Label for="notification-end-time" class="type-label-sm">Selesai</Label>
								<Input
									id="notification-end-time"
									type="time"
									bind:value={settings.notificationSchedule.endTime}
								/>
							</div>
							<div class="flex flex-col gap-1.5">
								<Label class="type-label-sm">Zona waktu</Label>
								<Select.Root
									type="single"
									items={timezoneItems}
									bind:value={settings.notificationSchedule.timezone}
								>
									<Select.Trigger>
										<span>{personalTimezoneLabel}</span>
									</Select.Trigger>
									<Select.Content>
										<Select.Group>
											{#each timezoneItems as tz (tz.value)}
												<Select.Item value={tz.value} label={tz.label} />
											{/each}
										</Select.Group>
									</Select.Content>
								</Select.Root>
							</div>
						</div>
						<p class="type-body-sm text-muted-foreground">
							Waktu mulai dan selesai yang sama berarti aktif 24 jam pada hari terpilih. Jadwal lintas tengah malam dihitung dari hari mulai.
						</p>
					{/if}
				</div>

				<div class="flex flex-col gap-3 rounded-md border border-border p-3">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex min-w-0 flex-col gap-1">
							<span class="type-label-lg text-foreground">Push browser</span>
							<span class="type-body-sm text-muted-foreground">
								Daftarkan browser ini untuk menerima notifikasi ketika aplikasi tidak aktif.
							</span>
						</div>
						{#if browserPushSubscribed}
							<Button
								variant="secondary"
								size="sm"
								onclick={disableBrowserPush}
								disabled={isBrowserPushBusy}
							>
								{isBrowserPushBusy ? 'Memproses...' : 'Nonaktifkan'}
							</Button>
						{:else}
							<Button
								size="sm"
								onclick={enableBrowserPush}
								disabled={!browserPushSupported || isBrowserPushBusy}
							>
								{isBrowserPushBusy ? 'Memproses...' : 'Aktifkan'}
							</Button>
						{/if}
					</div>
					{#if !data.vapidPublicKey}
						<p class="type-body-sm text-muted-foreground">Push belum dikonfigurasi oleh administrator.</p>
					{:else if !browserPushSupported}
						<p class="type-body-sm text-muted-foreground">Browser ini belum mendukung Web Push.</p>
					{:else if !serviceWorkerAvailable}
						<p class="type-body-sm text-muted-foreground">
							Service worker aplikasi belum aktif; push browser tidak dapat didaftarkan.
						</p>
					{/if}
					{#if browserPushMessage}
						<p class="type-body-sm text-muted-foreground" role="status" aria-live="polite">
							{browserPushMessage}
						</p>
					{/if}
					<div class="flex flex-wrap items-center gap-2 border-t border-border pt-3">
						<Button
							variant="secondary"
							size="sm"
							onclick={sendTestPush}
							disabled={!browserPushSubscribed || isBrowserPushBusy}
						>
							Kirim notifikasi uji
						</Button>
						{#if notificationTestMessage}
							<span class="type-body-sm text-muted-foreground" role="status" aria-live="polite">
								{notificationTestMessage}
							</span>
						{/if}
					</div>
				</div>
			</Card.Root>

			{#if data.canEditWorkspace}
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Simulasi notifikasi</h2>
						<p class="type-body-sm text-muted-foreground">
							Kirim pesan uji melalui kanal aktif untuk memeriksa alur notifikasi.
						</p>
					</div>
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div class="flex flex-col gap-1.5">
							<Label for="simulation-contact" class="type-label-sm">Nama kontak uji</Label>
							<Input id="simulation-contact" bind:value={simulationContactName} maxlength={200} />
						</div>
						<div class="flex flex-col gap-1.5">
							<Label for="simulation-channel" class="type-label-sm">Kanal (opsional)</Label>
							<select
								id="simulation-channel"
								bind:value={selectedSimulationChannelId}
								class="h-10 rounded-md border border-input bg-background px-3 type-body-sm text-foreground"
							>
								<option value="">Kanal aktif pertama</option>
								{#each simulationChannelItems as channel (channel.value)}
									<option value={channel.value}>{channel.label}</option>
								{/each}
							</select>
						</div>
						<div class="flex flex-col gap-1.5 sm:col-span-2">
							<Label for="simulation-message" class="type-label-sm">Pesan simulasi</Label>
							<textarea
								id="simulation-message"
								bind:value={simulationBody}
								maxlength="1000"
								rows="3"
								class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 type-body-sm text-foreground"
							></textarea>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-3">
						<Button onclick={simulateNotification} disabled={isSimulating}>
							{isSimulating ? 'Menjalankan...' : 'Jalankan simulasi'}
						</Button>
						{#if simulationMessage}
							<span class="type-body-sm text-success" role="status" aria-live="polite">
								{simulationMessage}
							</span>
						{/if}
						{#if simulationError}
							<span class="type-body-sm text-destructive" role="alert">{simulationError}</span>
						{/if}
					</div>
				</Card.Root>
			{/if}
		</div>
	{/if}
</div>

<!-- Dialog Tambah Kanal Multi-Akun -->
<Dialog.Root bind:open={addChannelOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Tambah Akun Kanal Baru</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Pilih jenis kanal yang ingin dihubungkan. Anda dapat menambahkan lebih dari satu akun untuk tiap jenis kanal.
			</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action="?/addChannel"
			use:enhance={() => {
				isSaving = true;
				return async ({ result, update }) => {
					isSaving = false;
					if (result.type === 'success') {
						addChannelOpen = false;
						triggerSavedNotice();
					}
					await update();
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			<input type="hidden" name="provider" value={selectedProvider} />
			<input type="hidden" name="assignedTeamId" value={newAssignedTeamId} />

			<!-- Provider Selector Grid (WhatsApp, Email, Instagram, Facebook) -->
			<div class="flex flex-col gap-2">
				<span class="type-label-md text-foreground">Pilih Jenis Kanal</span>
				<div class="grid grid-cols-2 gap-gutter-sm">
					{#each CHANNEL_PROVIDERS as provider (provider.id)}
						{@const isSelected = selectedProvider === provider.id}
						<button
							type="button"
							onclick={() => (selectedProvider = provider.id)}
							aria-pressed={isSelected}
							class={cn(
								'flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-left transition-colors duration-state-change',
								isSelected
									? 'border-transparent bg-conversation-active'
									: 'border-border/60 bg-muted hover:bg-card'
							)}
						>
							<span
								class={cn(
									'flex size-9 shrink-0 items-center justify-center rounded-full',
									providerToneClass(provider.iconTone)
								)}
							>
								<Icon icon={provider.icon} class="size-[18px]" aria-hidden="true" />
							</span>
							<div class="flex min-w-0 flex-col">
								<span class="type-label-lg text-foreground">{provider.label}</span>
								<span class="type-label-sm line-clamp-2 text-muted-foreground">
									{provider.description}
								</span>
							</div>
						</button>
					{/each}
				</div>
			</div>

			<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
				<div class="flex flex-col gap-1.5">
					<Label for="channel-account-name" class="type-label-md">Nama Akun</Label>
					<Input
						id="channel-account-name"
						name="accountName"
						bind:value={newAccountName}
						placeholder={`Contoh: ${activeProviderMeta.label} Cabang Bandung`}
						required
					/>
				</div>

				<div class="flex flex-col gap-1.5">
					<Label for="channel-identifier" class="type-label-md">
						{activeProviderMeta.identifierLabel}
					</Label>
					<Input
						id="channel-identifier"
						name="identifier"
						bind:value={newIdentifier}
						placeholder={activeProviderMeta.identifierPlaceholder}
						class={activeProviderMeta.isMono ? 'type-mono-sm' : ''}
						required
					/>
				</div>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label class="type-label-md">Team Tujuan</Label>
				<Select.Root type="single" items={teamItems} bind:value={newAssignedTeamId}>
					<Select.Trigger>
						<span>{selectedTeamLabel}</span>
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each teamItems as item (item.value)}
								<Select.Item value={item.value} label={item.label} />
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="secondary" onclick={() => (addChannelOpen = false)}>
					Batal
				</Button>
				<Button type="submit" disabled={isSaving}>
					{isSaving ? 'Menyimpan...' : `Hubungkan ${activeProviderMeta.label}`}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
