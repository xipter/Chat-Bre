<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { onMount } from 'svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { TIMEZONE_OPTIONS } from '#lib/data/settings.js';
	import type { ProfileData } from '#lib/data/settings.js';
	import { statusBadgeVariant } from '#lib/data/users.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let fullName = $derived(data.profile.fullName);
	let phone = $derived(data.profile.phone);
	let status = $derived<ProfileData['status']>(data.profile.status);
	let isSaving = $state(false);
	let savedNotice = $state(false);
	let notificationSettings = $derived(data.notificationSettings);
	let isSavingNotifications = $state(false);
	let notificationSavedNotice = $state(false);
	let browserPushSupported = $derived(
		typeof navigator !== 'undefined' &&
			typeof window !== 'undefined' &&
			'serviceWorker' in navigator &&
			'PushManager' in window &&
			'Notification' in window &&
			Boolean(data.vapidPublicKey)
	);
	let serviceWorkerAvailable = $state(false);
	let browserPushSubscribed = $state(false);
	let isBrowserPushBusy = $state(false);
	let browserPushMessage = $state('');
	let notificationTestMessage = $state('');
	const timezoneItems = TIMEZONE_OPTIONS.map((item) => ({ value: item.value, label: item.label }));

	function updateNotificationSettings(changes: Partial<typeof data.notificationSettings>) {
		notificationSettings = { ...notificationSettings, ...changes };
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

	let initials = $derived.by(() => {
		const parts = fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2);
		return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || data.profile.initials;
	});

	const statusOptions: { value: ProfileData['status']; label: string }[] = [
		{ value: 'Online', label: 'Online' },
		{ value: 'Sibuk', label: 'Sibuk' },
		{ value: 'Offline', label: 'Offline' }
	];
</script>

<div class="flex flex-col gap-gutter-md">
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<h1 class="type-title-lg text-foreground">Profile Saya</h1>
		{#if savedNotice}
			<Badge variant="success" class="h-8 px-3">
				<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
				Profil berhasil diperbarui
			</Badge>
		{/if}
	</div>

	{#if form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{form.errorMessage}</span>
		</div>
	{/if}

	<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
		<!-- Left Column: Identity & Performance Summary -->
		<div class="min-w-0 lg:col-span-4">
			<Card.Root class="items-center gap-gutter-md p-gutter-lg text-center">
				<div class="relative">
					<Avatar.Root class="size-24 border border-border">
						<Avatar.Fallback class="type-headline-lg">{initials}</Avatar.Fallback>
					</Avatar.Root>
				</div>

				<div class="flex flex-col items-center gap-1">
					<h2 class="type-headline-md text-foreground">{fullName}</h2>
					<span class="type-body-sm text-muted-foreground">
						{data.profile.role} • {data.profile.team}
					</span>
					<Badge variant={statusBadgeVariant(status)} class="mt-1 px-3 py-1">
						{status}
					</Badge>
				</div>

				<div class="grid w-full grid-cols-3 gap-gutter-sm border-t border-border pt-gutter-md">
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.resolved}</span>
						<span class="type-label-sm text-muted-foreground">Selesai</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.rating}</span>
						<span class="type-label-sm text-muted-foreground">Rating</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.responseTime}</span>
						<span class="type-label-sm text-muted-foreground">Respon</span>
					</div>
				</div>
			</Card.Root>
		</div>

		<!-- Right Column: Personal Info & Security -->
		<div class="flex flex-col gap-gutter-md lg:col-span-8">
			<Card.Root class="gap-gutter-md p-gutter-lg">
				<form
					method="POST"
					action="?/save"
					use:enhance={() => {
						isSaving = true;
						return async ({ result, update }) => {
							isSaving = false;
							if (result.type === 'success') {
								savedNotice = true;
								setTimeout(() => {
									savedNotice = false;
								}, 2500);
							}
							await update({ reset: false });
						};
					}}
					class="flex flex-col gap-gutter-md"
				>
					<input type="hidden" name="status" value={status} />

					<div class="flex flex-wrap items-center justify-between gap-4">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Informasi Pribadi</h2>
							<p class="type-body-sm text-muted-foreground">
								Detail profil Anda yang terlihat oleh anggota tim lain.
							</p>
						</div>

						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										type="submit"
										size="icon"
										disabled={isSaving}
										aria-label={isSaving ? 'Menyimpan profil' : 'Simpan Profil'}
										title={isSaving ? 'Menyimpan profil' : 'Simpan Profil'}
									>
										<Icon icon="material-symbols:save-outline" class="size-[18px]" aria-hidden="true" />
									</Button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="bottom" sideOffset={6}>
								<span>{isSaving ? 'Menyimpan...' : 'Simpan Profil'}</span>
							</Tooltip.Content>
						</Tooltip.Root>
					</div>

					<div class="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
						<div class="flex flex-col gap-1.5">
							<Label for="profile-name" class="type-label-md">Nama Lengkap</Label>
							<Input id="profile-name" name="fullName" bind:value={fullName} required />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-email" class="type-label-md">Email Kerja</Label>
							<Input id="profile-email" type="email" value={data.profile.email} readonly />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-phone" class="type-label-md">Nomor Telepon</Label>
							<Input id="profile-phone" name="phone" type="tel" bind:value={phone} class="tabular-nums" />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Status Ketersediaan</Label>
							<Select.Root type="single" items={statusOptions} bind:value={status}>
								<Select.Trigger>
									<span>{status}</span>
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										{#each statusOptions as opt (opt.value)}
											<Select.Item value={opt.value} label={opt.label} />
										{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</div>

						<div class="flex flex-col gap-1.5 md:col-span-2">
							<Label for="profile-role" class="type-label-md">Peran</Label>
							<Input id="profile-role" value={data.profile.role} readonly />
						</div>
					</div>
				</form>
			</Card.Root>

			<Card.Root class="gap-gutter-md p-gutter-lg">
				<h2 class="type-title-lg text-foreground">Keamanan Akun</h2>

				<div class="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
					<div class="flex flex-col">
						<span class="type-label-lg text-foreground">Kata Sandi Akun</span>
						<span class="type-body-sm text-muted-foreground">
							Perbarui kata sandi Anda secara berkala untuk menjaga keamanan workspace.
						</span>
					</div>

					<Button variant="secondary" size="sm" href="/auth/new-password">
						<Icon icon="material-symbols:password" data-icon="inline-start" aria-hidden="true" />
						Ubah Kata Sandi
					</Button>
				</div>
			</Card.Root>

			<Card.Root class="gap-gutter-md p-gutter-lg">
				<form
					method="POST"
					action="?/saveNotifications"
					use:enhance={() => {
						isSavingNotifications = true;
						return async ({ result, update }) => {
							isSavingNotifications = false;
							if (result.type === 'success') {
								notificationSavedNotice = true;
								setTimeout(() => {
									notificationSavedNotice = false;
								}, 2500);
							}
							await update({ reset: false });
						};
					}}
					class="flex flex-col gap-gutter-md"
				>
					<input type="hidden" name="sound_enabled" value={notificationSettings.soundEnabled ? '1' : '0'} />
					<input type="hidden" name="desktop_enabled" value={notificationSettings.desktopEnabled ? '1' : '0'} />
					<input type="hidden" name="sla_warning_enabled" value={notificationSettings.slaWarningEnabled ? '1' : '0'} />
					<input type="hidden" name="daily_digest_enabled" value={notificationSettings.dailyDigestEnabled ? '1' : '0'} />
					<input type="hidden" name="inAppEnabled" value={notificationSettings.inAppEnabled ? '1' : '0'} />
					<input type="hidden" name="notifyOnAssignedIndividual" value={notificationSettings.notifyOnAssignedIndividual ? '1' : '0'} />
					<input type="hidden" name="notifyOnAssignedTeam" value={notificationSettings.notifyOnAssignedTeam ? '1' : '0'} />
					<input type="hidden" name="scheduleEnabled" value={notificationSettings.scheduleEnabled ? '1' : '0'} />
					<input type="hidden" name="scheduleDays" value={[...notificationSettings.scheduleDays].sort((a, b) => a - b).join(',')} />
					<input type="hidden" name="scheduleStartTime" value={notificationSettings.scheduleStartTime} />
					<input type="hidden" name="scheduleEndTime" value={notificationSettings.scheduleEndTime} />
					<input type="hidden" name="scheduleTimezone" value={notificationSettings.scheduleTimezone} />

					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Notifikasi Pribadi</h2>
							<p class="type-body-sm text-muted-foreground">
								Atur jenis notifikasi, jadwal, dan push browser untuk akun Anda.
							</p>
						</div>
						<div class="flex items-center gap-2">
							{#if notificationSavedNotice}
								<Badge variant="success" class="h-8 px-3">
									<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
									Preferensi tersimpan
								</Badge>
							{/if}
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<Button
											{...props}
											type="submit"
											size="icon"
											disabled={isSavingNotifications}
											aria-label={isSavingNotifications ? 'Menyimpan notifikasi' : 'Simpan notifikasi'}
											title={isSavingNotifications ? 'Menyimpan notifikasi' : 'Simpan notifikasi'}
										>
											<Icon icon="material-symbols:save-outline" class="size-[18px]" aria-hidden="true" />
										</Button>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content side="bottom" sideOffset={6}>
									<span>{isSavingNotifications ? 'Menyimpan...' : 'Simpan notifikasi'}</span>
								</Tooltip.Content>
							</Tooltip.Root>
						</div>
					</div>

					<div class="grid grid-cols-1 gap-gutter-sm sm:grid-cols-2">
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Suara</span>
								<span class="type-body-sm text-muted-foreground">Putar suara untuk notifikasi baru.</span>
							</div>
							<Switch
								checked={notificationSettings.soundEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ soundEnabled: checked })}
								aria-label="Notifikasi suara"
							/>
						</div>
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Desktop browser</span>
								<span class="type-body-sm text-muted-foreground">Tampilkan notifikasi desktop.</span>
							</div>
							<Switch
								checked={notificationSettings.desktopEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ desktopEnabled: checked })}
								aria-label="Notifikasi desktop browser"
							/>
						</div>
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Peringatan SLA</span>
								<span class="type-body-sm text-muted-foreground">Beri tahu saat mendekati batas waktu SLA.</span>
							</div>
							<Switch
								checked={notificationSettings.slaWarningEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ slaWarningEnabled: checked })}
								aria-label="Peringatan SLA"
							/>
						</div>
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Ringkasan harian</span>
								<span class="type-body-sm text-muted-foreground">Terima ringkasan aktivitas harian.</span>
							</div>
							<Switch
								checked={notificationSettings.dailyDigestEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ dailyDigestEnabled: checked })}
								aria-label="Ringkasan harian"
							/>
						</div>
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
								checked={notificationSettings.inAppEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ inAppEnabled: checked })}
								aria-label="Notifikasi dalam aplikasi"
							/>
						</div>
						<div class="flex items-center justify-between gap-4">
							<div class="flex flex-col">
								<span class="type-label-md text-foreground">Penugasan langsung</span>
								<span class="type-body-sm text-muted-foreground">Beri tahu saya saat percakapan ditugaskan kepada saya.</span>
							</div>
							<Switch
								checked={notificationSettings.notifyOnAssignedIndividual}
								onCheckedChange={(checked) =>
									updateNotificationSettings({ notifyOnAssignedIndividual: checked })}
								aria-label="Notifikasi saat ditugaskan langsung"
							/>
						</div>
						<div class="flex items-center justify-between gap-4">
							<div class="flex flex-col">
								<span class="type-label-md text-foreground">Penugasan ke team</span>
								<span class="type-body-sm text-muted-foreground">Beri tahu saya saat percakapan ditugaskan ke team saya.</span>
							</div>
							<Switch
								checked={notificationSettings.notifyOnAssignedTeam}
								onCheckedChange={(checked) => updateNotificationSettings({ notifyOnAssignedTeam: checked })}
								aria-label="Notifikasi saat ditugaskan ke team"
							/>
						</div>
					</div>

					<div class="flex flex-col gap-3 rounded-md border border-border p-3">
						<div class="flex items-center justify-between gap-4">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Jadwal notifikasi personal</span>
								<span class="type-body-sm text-muted-foreground">
									Suara dan notifikasi push browser dibatasi pada hari serta jam pilihan Anda; riwayat notifikasi dan toast dalam aplikasi tetap tersedia.
								</span>
							</div>
							<Switch
								checked={notificationSettings.scheduleEnabled}
								onCheckedChange={(checked) => updateNotificationSettings({ scheduleEnabled: checked })}
								aria-label="Aktifkan jadwal notifikasi personal"
							/>
						</div>
						{#if notificationSettings.scheduleEnabled}
							<fieldset class="flex flex-col gap-2">
								<legend class="type-label-sm text-foreground">Hari aktif</legend>
								<div class="flex flex-wrap gap-1.5">
									{#each [
										{ value: 1, label: 'Sen' },
										{ value: 2, label: 'Sel' },
										{ value: 3, label: 'Rab' },
										{ value: 4, label: 'Kam' },
										{ value: 5, label: 'Jum' },
										{ value: 6, label: 'Sab' },
										{ value: 7, label: 'Min' }
									] as day (day.value)}
										<button
											type="button"
											aria-pressed={notificationSettings.scheduleDays.includes(day.value)}
											aria-label={`${day.label}${notificationSettings.scheduleDays.includes(day.value) ? ', aktif' : ', nonaktif'}`}
											onclick={() =>
												updateNotificationSettings({
													scheduleDays: notificationSettings.scheduleDays.includes(day.value)
														? notificationSettings.scheduleDays.filter(
																(selectedDay) => selectedDay !== day.value
															)
														: [...notificationSettings.scheduleDays, day.value].sort((a, b) => a - b)
												})}
											class={`min-w-9 rounded-md border px-2 py-1 type-label-sm transition-colors ${
												notificationSettings.scheduleDays.includes(day.value)
													? 'border-primary bg-primary text-primary-foreground'
													: 'border-border bg-muted text-muted-foreground hover:text-foreground'
											}`}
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
										value={notificationSettings.scheduleStartTime}
										oninput={(event) =>
											updateNotificationSettings({ scheduleStartTime: event.currentTarget.value })}
									/>
								</div>
								<div class="flex flex-col gap-1.5">
									<Label for="notification-end-time" class="type-label-sm">Selesai</Label>
									<Input
										id="notification-end-time"
										type="time"
										value={notificationSettings.scheduleEndTime}
										oninput={(event) =>
											updateNotificationSettings({ scheduleEndTime: event.currentTarget.value })}
									/>
								</div>
								<div class="flex flex-col gap-1.5">
									<Label class="type-label-sm">Zona waktu</Label>
									<Select.Root
										type="single"
										items={timezoneItems}
										value={notificationSettings.scheduleTimezone}
										onValueChange={(value) =>
											updateNotificationSettings({ scheduleTimezone: value })}
									>
										<Select.Trigger>
											<span>
												{timezoneItems.find((item) => item.value === notificationSettings.scheduleTimezone)?.label ??
													notificationSettings.scheduleTimezone}
											</span>
										</Select.Trigger>
										<Select.Content>
											<Select.Group>
												{#each timezoneItems as timezone (timezone.value)}
													<Select.Item value={timezone.value} label={timezone.label} />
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
								<Button variant="secondary" size="sm" onclick={disableBrowserPush} disabled={isBrowserPushBusy}>
									{isBrowserPushBusy ? 'Memproses...' : 'Nonaktifkan'}
								</Button>
							{:else}
								<Button size="sm" onclick={enableBrowserPush} disabled={!browserPushSupported || isBrowserPushBusy}>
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
				</form>
			</Card.Root>
		</div>
	</div>
</div>
