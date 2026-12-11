<script lang="ts">
	import Icon from '@iconify/svelte';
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
	import { cn } from '#lib/utils.js';
	import {
		CHANNEL_PROVIDERS,
		DUMMY_WORKSPACE_SETTINGS,
		TIMEZONE_OPTIONS,
		getChannelProviderMeta,
		type ChannelProvider,
		type ChannelProviderMeta,
		type WorkspaceSettings
	} from '#lib/data/settings.js';
	import { AVAILABLE_TEAMS } from '#lib/data/users.js';

	let settings = $state<WorkspaceSettings>(structuredClone(DUMMY_WORKSPACE_SETTINGS));
	let activeTab = $state<'umum' | 'kanal' | 'notifikasi'>('umum');
	let savedNotice = $state(false);
	let copiedWebhook = $state(false);

	// Add channel dialog state
	let addChannelOpen = $state(false);
	let selectedProvider = $state<ChannelProvider>('whatsapp');
	let newAccountName = $state('');
	let newIdentifier = $state('');
	let newAssignedTeam = $state<string>(AVAILABLE_TEAMS[0]);

	// Odoo UI state
	let showOdooKey = $state(false);
	let odooTestMessage = $state('');

	const timezoneItems = TIMEZONE_OPTIONS.map((item) => ({ value: item.value, label: item.label }));
	const teamItems = AVAILABLE_TEAMS.map((team) => ({ value: team, label: team }));

	let selectedTimezoneLabel = $derived(
		timezoneItems.find((item) => item.value === settings.timezone)?.label ?? settings.timezone
	);
	let activeProviderMeta = $derived(getChannelProviderMeta(selectedProvider));

	function providerToneClass(tone: ChannelProviderMeta['iconTone']): string {
		if (tone === 'success') return 'bg-success-container text-success-container-foreground';
		if (tone === 'brand') return 'bg-brand-container text-brand-container-foreground';
		if (tone === 'warning') return 'bg-warning-container text-warning-container-foreground';
		return 'bg-secondary text-foreground';
	}

	function handleSave() {
		savedNotice = true;
		setTimeout(() => {
			savedNotice = false;
		}, 2500);
	}

	function openAddChannelDialog() {
		selectedProvider = 'whatsapp';
		newAccountName = '';
		newIdentifier = '';
		newAssignedTeam = AVAILABLE_TEAMS[0];
		addChannelOpen = true;
	}

	function handleAddChannel(event: SubmitEvent) {
		event.preventDefault();
		if (!newAccountName.trim() || !newIdentifier.trim()) return;

		settings.channels = [
			...settings.channels,
			{
				id: `ch-${selectedProvider}-${Date.now()}`,
				provider: selectedProvider,
				accountName: newAccountName.trim(),
				identifier: newIdentifier.trim(),
				assignedTeam: newAssignedTeam,
				connected: true
			}
		];

		addChannelOpen = false;
	}

	function handleRemoveChannel(id: string) {
		settings.channels = settings.channels.filter((ch) => ch.id !== id);
	}

	function handleTestOdoo() {
		settings.odoo.lastSync = 'Baru saja';
		odooTestMessage = settings.odoo.url.trim()
			? `Koneksi ke ${settings.odoo.database || 'Odoo'} berhasil diverifikasi.`
			: 'Masukkan URL server Odoo terlebih dahulu.';
		setTimeout(() => {
			odooTestMessage = '';
		}, 3000);
	}

	async function handleCopyWebhook() {
		try {
			await navigator.clipboard.writeText(settings.webhookUrl);
		} catch {
			// Ignore if clipboard API is unavailable
		}
		copiedWebhook = true;
		setTimeout(() => {
			copiedWebhook = false;
		}, 1800);
	}
</script>

<div class="flex flex-col gap-gutter-lg">
	<!-- Page Header + Tabs & Save Action -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-md border-b border-border pb-gutter-md">
		<div class="flex flex-wrap items-center gap-gutter-lg">
			<h1 class="type-headline-md text-foreground">Pengaturan</h1>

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

			<Button onclick={handleSave} class="type-label-lg">
				<Icon icon="material-symbols:save-outline" data-icon="inline-start" aria-hidden="true" />
				Simpan Perubahan
			</Button>
		</div>
	</div>

	{#if activeTab === 'umum'}
		<!-- 2-Column Settings Grid -->
		<div class="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
			<!-- Left Column: Workspace & Jam Operasional -->
			<div class="flex min-w-0 flex-col gap-gutter-lg lg:col-span-6">
				<Card.Root class="gap-gutter-lg p-gutter-xl">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Identitas Workspace</h2>
						<p class="type-body-sm text-muted-foreground">
							Informasi dasar yang tampil di widget obrolan pelanggan.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex flex-col gap-1.5">
							<Label for="workspace-name" class="type-label-md">Nama Workspace</Label>
							<Input id="workspace-name" bind:value={settings.workspaceName} />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Zona Waktu</Label>
							<Select.Root type="single" items={timezoneItems} bind:value={settings.timezone}>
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

				<Card.Root class="gap-gutter-lg p-gutter-xl">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Otomatisasi &amp; Jam Kerja</h2>
						<p class="type-body-sm text-muted-foreground">
							Atur distribusi percakapan dan balasan otomatis tim.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3.5">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Distribusi Otomatis (Round-Robin)</span>
								<span class="type-body-sm text-muted-foreground">
									Bagikan pesan masuk ke agen yang sedang online.
								</span>
							</div>
							<Switch
								bind:checked={settings.roundRobin}
								aria-label="Distribusi otomatis Round-Robin"
							/>
						</div>

						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3.5">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Balas Otomatis di Luar Jam Kerja</span>
								<span class="type-body-sm text-muted-foreground">
									{settings.afterHoursSchedule}
								</span>
							</div>
							<Switch
								bind:checked={settings.afterHoursAutoReply}
								aria-label="Balas otomatis di luar jam kerja"
							/>
						</div>
					</div>
				</Card.Root>
			</div>

			<!-- Right Column: Ringkasan Kanal Terhubung -->
			<div class="flex min-w-0 flex-col gap-gutter-lg lg:col-span-6">
				<Card.Root class="gap-gutter-lg p-gutter-xl">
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
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3.5">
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
		<div class="flex flex-col gap-gutter-lg">
			<!-- Card 1: Status Koneksi Kanal (Tabel Multi-Akun) -->
			<Card.Root class="gap-gutter-lg p-gutter-xl">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Status Koneksi Kanal</h2>
						<p class="type-body-sm text-muted-foreground">
							Kelola multi-akun kanal pesan (WhatsApp, Email, Instagram, Facebook). Tiap jenis kanal dapat memiliki lebih dari satu akun.
						</p>
					</div>

					<Button onclick={openAddChannelDialog} class="type-label-md">
						<Icon icon="material-symbols:add-circle-outline" data-icon="inline-start" aria-hidden="true" />
						Tambah Kanal
					</Button>
				</div>

				<div class="overflow-hidden rounded-md border border-border">
					<Table.Root>
						<Table.Header>
							<Table.Row class="border-b border-border bg-muted hover:bg-muted">
								<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Jenis Kanal</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Nama Akun &amp; Identitas</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Team Tujuan</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Status</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-3 text-right text-muted-foreground">Aksi</Table.Head>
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
										<Table.Cell class="px-gutter-lg py-3">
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

										<Table.Cell class="px-gutter-lg py-3">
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

										<Table.Cell class="px-gutter-lg py-3">
											<span class="type-body-md text-foreground">{channel.assignedTeam}</span>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-3">
											<Badge variant={channel.connected ? 'success' : 'muted'} class="px-2.5 py-1">
												{channel.connected ? 'Terhubung' : 'Dijeda'}
											</Badge>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-3 text-right">
											<div class="inline-flex items-center justify-end gap-2.5">
												<Switch
													bind:checked={channel.connected}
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
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Root>

			<!-- Row 2: Integrasi Odoo (Single Connection) & Webhook API -->
			<div class="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
				<!-- Card 2: Integrasi Odoo (1 Koneksi Tunggal) -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-lg p-gutter-xl">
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
									placeholder="https://erp.perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-db" class="type-label-md">Nama Database</Label>
								<Input
									id="odoo-db"
									bind:value={settings.odoo.database}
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
									placeholder="integration@perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-key" class="type-label-md">API Key</Label>
								<div class="relative flex items-center">
									<Input
										id="odoo-key"
										type={showOdooKey ? 'text' : 'password'}
										bind:value={settings.odoo.apiKey}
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
								<Switch bind:checked={settings.odoo.syncContacts} aria-label="Sinkronisasi kontak Odoo" />
							</div>
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted px-3.5 py-2.5">
								<span class="type-body-sm text-foreground">Tampilkan kartu pesanan Sales Order di ruang chat</span>
								<Switch bind:checked={settings.odoo.syncSalesOrders} aria-label="Sinkronisasi pesanan Odoo" />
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
							<div class="flex items-center gap-2">
								<Button variant="secondary" size="sm" onclick={handleTestOdoo}>
									Uji Koneksi
								</Button>
								<Button size="sm" onclick={handleSave}>
									Simpan Odoo
								</Button>
							</div>
						</div>
					</Card.Root>
				</div>

				<!-- Card 3: Webhook & API -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-lg p-gutter-xl">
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

							<div class="rounded-md border border-border bg-muted p-3.5">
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
		<Card.Root class="max-w-3xl gap-gutter-lg p-gutter-xl">
			<div class="flex flex-col gap-1">
				<h2 class="type-title-lg text-foreground">Preferensi Notifikasi</h2>
				<p class="type-body-sm text-muted-foreground">
					Pilih jenis peringatan yang diterima oleh tim saat ada aktivitas percakapan baru.
				</p>
			</div>

			<div class="flex flex-col gap-gutter-md">
				{#each settings.notifications as pref (pref.id)}
					<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-4">
						<div class="flex flex-col">
							<span class="type-label-lg text-foreground">{pref.title}</span>
							<span class="type-body-sm text-muted-foreground">{pref.description}</span>
						</div>
						<Switch bind:checked={pref.enabled} aria-label={pref.title} />
					</div>
				{/each}
			</div>
		</Card.Root>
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

		<form onsubmit={handleAddChannel} class="flex flex-col gap-gutter-md">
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
						bind:value={newIdentifier}
						placeholder={activeProviderMeta.identifierPlaceholder}
						class={activeProviderMeta.isMono ? 'type-mono-sm' : ''}
						required
					/>
				</div>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label class="type-label-md">Team Tujuan</Label>
				<Select.Root type="single" items={teamItems} bind:value={newAssignedTeam}>
					<Select.Trigger>
						<span>{newAssignedTeam}</span>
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
				<Button variant="secondary" onclick={() => (addChannelOpen = false)}>Batal</Button>
				<Button type="submit">Hubungkan {activeProviderMeta.label}</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
