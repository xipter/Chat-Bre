<script lang="ts">
	import Icon from '@iconify/svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import {
		DUMMY_CONTACTS,
		segmentBadgeVariant,
		type ContactItem,
		type ContactSegment
	} from '#lib/data/contacts.js';
	import { channelBadgeVariant, type ChatChannel } from '#lib/data/inbox.js';

	let contacts = $state<ContactItem[]>(structuredClone(DUMMY_CONTACTS));
	let activeTab = $state<'semua' | 'VIP' | 'Pelanggan' | 'Prospek'>('semua');
	let searchQuery = $state('');
	let addDialogOpen = $state(false);
	let importMessage = $state('');

	let newName = $state('');
	let newCity = $state('');
	let newPhone = $state('');
	let newEmail = $state('');
	let newChannel = $state<ChatChannel>('WhatsApp');
	let newSegment = $state<ContactSegment>('Pelanggan');

	const channelOptions: { value: ChatChannel; label: string }[] = [
		{ value: 'WhatsApp', label: 'WhatsApp' },
		{ value: 'Instagram', label: 'Instagram' },
		{ value: 'Web Chat', label: 'Web Chat' }
	];

	const segmentOptions: { value: ContactSegment; label: string }[] = [
		{ value: 'VIP', label: 'VIP' },
		{ value: 'Pelanggan', label: 'Pelanggan' },
		{ value: 'Prospek', label: 'Prospek' }
	];

	let vipCount = $derived(contacts.filter((c) => c.segment === 'VIP').length);
	let customerCount = $derived(contacts.filter((c) => c.segment === 'Pelanggan').length);
	let prospectCount = $derived(contacts.filter((c) => c.segment === 'Prospek').length);

	let filteredContacts = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();
		return contacts.filter((item) => {
			if (activeTab !== 'semua' && item.segment !== activeTab) return false;
			if (!query) return true;
			return (
				item.name.toLowerCase().includes(query) ||
				item.city.toLowerCase().includes(query) ||
				item.phone.toLowerCase().includes(query) ||
				item.email.toLowerCase().includes(query)
			);
		});
	});

	function getInitials(name: string): string {
		return name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('');
	}

	function handleAddContact(event: SubmitEvent) {
		event.preventDefault();
		if (!newName.trim() || !newPhone.trim()) return;

		contacts = [
			{
				id: `contact-${Date.now()}`,
				name: newName.trim(),
				initials: getInitials(newName),
				city: newCity.trim() || 'Jakarta',
				phone: newPhone.trim(),
				email: newEmail.trim() || '-',
				channel: newChannel,
				segment: newSegment,
				lastInteraction: 'Baru saja'
			},
			...contacts
		];

		newName = '';
		newCity = '';
		newPhone = '';
		newEmail = '';
		newChannel = 'WhatsApp';
		newSegment = 'Pelanggan';
		addDialogOpen = false;
	}

	function handleMockImport() {
		importMessage = 'Impor CSV siap dihubungkan ke backend.';
		setTimeout(() => {
			importMessage = '';
		}, 3000);
	}
</script>

<div class="flex flex-col gap-gutter-lg">
	<!-- Page Header + Filter Tabs & Action Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-md border-b border-border pb-gutter-md">
		<div class="flex flex-wrap items-center gap-gutter-lg">
			<h1 class="type-headline-md text-foreground">Kontak</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Filter kontak">
					<Tabs.Trigger value="semua">
						<span>Semua</span>
						<Badge variant={activeTab === 'semua' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{contacts.length}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="VIP">
						<span>VIP</span>
						<Badge variant={activeTab === 'VIP' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{vipCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Pelanggan">
						<span>Pelanggan</span>
						<Badge variant={activeTab === 'Pelanggan' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{customerCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Prospek">
						<span>Prospek</span>
						<Badge variant={activeTab === 'Prospek' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{prospectCount}
						</Badge>
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		<div class="flex flex-wrap items-center gap-gutter-sm">
			<label class="relative flex items-center">
				<span class="sr-only">Cari kontak</span>
				<Icon
					icon="material-symbols:search"
					class="pointer-events-none absolute left-3 size-4 text-muted-foreground"
					aria-hidden="true"
				/>
				<input
					type="search"
					bind:value={searchQuery}
					placeholder="Cari nama, email, telepon..."
					class="type-body-sm h-10 w-56 rounded-full border border-border bg-card py-2 pr-3.5 pl-9 text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
				/>
			</label>

			<Button variant="outline" onclick={handleMockImport}>
				<Icon icon="material-symbols:upload-file-outline" data-icon="inline-start" aria-hidden="true" />
				Impor CSV
			</Button>

			<Dialog.Root bind:open={addDialogOpen}>
				<Dialog.Trigger>
					{#snippet child({ props })}
						<Button {...props} class="type-label-lg">
							<Icon icon="material-symbols:person-add-outline" data-icon="inline-start" aria-hidden="true" />
							Tambah Kontak
						</Button>
					{/snippet}
				</Dialog.Trigger>

				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title class="type-title-lg">Tambah Kontak Baru</Dialog.Title>
						<Dialog.Description class="type-body-sm text-muted-foreground">
							Tambahkan data pelanggan baru ke daftar kontak workspace.
						</Dialog.Description>
					</Dialog.Header>

					<form onsubmit={handleAddContact} class="flex flex-col gap-gutter-md">
						<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
							<div class="flex flex-col gap-1.5">
								<Label for="contact-name" class="type-label-md">Nama Lengkap</Label>
								<Input id="contact-name" bind:value={newName} placeholder="Contoh: Rina Wulandari" required />
							</div>
							<div class="flex flex-col gap-1.5">
								<Label for="contact-city" class="type-label-md">Kota</Label>
								<Input id="contact-city" bind:value={newCity} placeholder="Contoh: Jakarta Selatan" />
							</div>
						</div>

						<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
							<div class="flex flex-col gap-1.5">
								<Label for="contact-phone" class="type-label-md">Nomor Telepon</Label>
								<Input id="contact-phone" type="tel" bind:value={newPhone} placeholder="+62 812-xxxx-xxxx" required />
							</div>
							<div class="flex flex-col gap-1.5">
								<Label for="contact-email" class="type-label-md">Email</Label>
								<Input id="contact-email" type="email" bind:value={newEmail} placeholder="nama@domain.com" />
							</div>
						</div>

						<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
							<div class="flex flex-col gap-1.5">
								<Label class="type-label-md">Kanal</Label>
								<Select.Root type="single" items={channelOptions} bind:value={newChannel}>
									<Select.Trigger>
										<span>{newChannel}</span>
									</Select.Trigger>
									<Select.Content>
										<Select.Group>
											{#each channelOptions as opt (opt.value)}
												<Select.Item value={opt.value} label={opt.label} />
											{/each}
										</Select.Group>
									</Select.Content>
								</Select.Root>
							</div>
							<div class="flex flex-col gap-1.5">
								<Label class="type-label-md">Segmen</Label>
								<Select.Root type="single" items={segmentOptions} bind:value={newSegment}>
									<Select.Trigger>
										<span>{newSegment}</span>
									</Select.Trigger>
									<Select.Content>
										<Select.Group>
											{#each segmentOptions as opt (opt.value)}
												<Select.Item value={opt.value} label={opt.label} />
											{/each}
										</Select.Group>
									</Select.Content>
								</Select.Root>
							</div>
						</div>

						<Dialog.Footer class="pt-2">
							<Button variant="secondary" onclick={() => (addDialogOpen = false)}>Batal</Button>
							<Button type="submit">Simpan Kontak</Button>
						</Dialog.Footer>
					</form>
				</Dialog.Content>
			</Dialog.Root>
		</div>
	</div>

	{#if importMessage}
		<div class="flex items-center gap-2 rounded-md border border-border bg-card px-gutter-lg py-2.5">
			<Icon icon="material-symbols:check-circle-outline" class="size-4 text-success" aria-hidden="true" />
			<span class="type-body-sm text-foreground">{importMessage}</span>
		</div>
	{/if}

	<!-- Contacts Table Card -->
	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<Table.Root>
			<Table.Header>
				<Table.Row class="border-b border-border bg-muted hover:bg-muted">
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Pelanggan</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Telepon &amp; Email</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Kanal</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Segmen</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Interaksi Terakhir</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-right text-muted-foreground">Aksi</Table.Head>
				</Table.Row>
			</Table.Header>

			<Table.Body>
				{#if filteredContacts.length === 0}
					<Table.Row>
						<Table.Cell colspan={6} class="py-10 text-center">
							<p class="type-body-md text-muted-foreground">Tidak ada kontak yang sesuai dengan filter.</p>
						</Table.Cell>
					</Table.Row>
				{:else}
					{#each filteredContacts as contact (contact.id)}
						<Table.Row class="border-b border-border transition-colors duration-state-change hover:bg-muted">
							<Table.Cell class="px-gutter-lg py-3.5">
								<div class="flex items-center gap-gutter-md">
									<Avatar.Root class="size-10 shrink-0">
										<Avatar.Fallback class="type-label-md">{contact.initials}</Avatar.Fallback>
									</Avatar.Root>
									<div class="flex flex-col">
										<span class="type-title-md text-foreground">{contact.name}</span>
										<span class="type-body-sm text-muted-foreground">{contact.city}</span>
									</div>
								</div>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-3.5">
								<div class="flex flex-col">
									<span class="type-mono-sm text-foreground">{contact.phone}</span>
									<span class="type-body-sm text-muted-foreground">{contact.email}</span>
								</div>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-3.5">
								<Badge variant={channelBadgeVariant(contact.channel)} class="px-2.5 py-1">
									{contact.channel}
								</Badge>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-3.5">
								<Badge variant={segmentBadgeVariant(contact.segment)} class="px-2.5 py-1">
									{contact.segment}
								</Badge>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-3.5">
								<span class="type-mono-sm text-muted-foreground">{contact.lastInteraction}</span>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-3.5 text-right">
								<Button href="/" size="sm">
									<Icon icon="material-symbols:chat-outline" data-icon="inline-start" aria-hidden="true" />
									Buka Chat
								</Button>
							</Table.Cell>
						</Table.Row>
					{/each}
				{/if}
			</Table.Body>
		</Table.Root>
	</div>
</div>
