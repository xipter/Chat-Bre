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
		AVAILABLE_TEAMS,
		DUMMY_USERS,
		roleBadgeVariant,
		statusBadgeVariant,
		type UserRole,
		type WorkspaceUser
	} from '#lib/data/users.js';

	let users = $state<WorkspaceUser[]>(structuredClone(DUMMY_USERS));
	let activeTab = $state<'semua' | 'Admin' | 'Supervisor' | 'Agen'>('semua');

	let inviteOpen = $state(false);
	let inviteName = $state('');
	let inviteEmail = $state('');
	let inviteRole = $state<UserRole>('Agen');
	let inviteTeam = $state<string>(AVAILABLE_TEAMS[0]);

	let editOpen = $state(false);
	let editingUserId = $state<string | null>(null);
	let editRole = $state<UserRole>('Agen');
	let editTeam = $state<string>(AVAILABLE_TEAMS[0]);

	const roleOptions: { value: UserRole; label: string }[] = [
		{ value: 'Admin', label: 'Admin' },
		{ value: 'Supervisor', label: 'Supervisor' },
		{ value: 'Agen', label: 'Agen' }
	];

	const teamOptions = AVAILABLE_TEAMS.map((team) => ({ value: team, label: team }));

	let adminCount = $derived(users.filter((u) => u.role === 'Admin').length);
	let supervisorCount = $derived(users.filter((u) => u.role === 'Supervisor').length);
	let agentCount = $derived(users.filter((u) => u.role === 'Agen').length);
	let filteredUsers = $derived(
		activeTab === 'semua' ? users : users.filter((u) => u.role === activeTab)
	);
	let editingUser = $derived(users.find((u) => u.id === editingUserId) ?? null);

	function getInitials(name: string): string {
		return name
			.trim()
			.split(/\s+/)
			.slice(0, 2)
			.map((p) => p[0]?.toUpperCase() ?? '')
			.join('');
	}

	function handleInvite(event: SubmitEvent) {
		event.preventDefault();
		if (!inviteName.trim() || !inviteEmail.trim()) return;

		users = [
			...users,
			{
				id: `usr-${Date.now()}`,
				name: inviteName.trim(),
				initials: getInitials(inviteName),
				email: inviteEmail.trim(),
				role: inviteRole,
				team: inviteTeam,
				status: 'Offline'
			}
		];

		inviteName = '';
		inviteEmail = '';
		inviteRole = 'Agen';
		inviteTeam = AVAILABLE_TEAMS[0];
		inviteOpen = false;
	}

	function openEditRole(user: WorkspaceUser) {
		editingUserId = user.id;
		editRole = user.role;
		editTeam = user.team;
		editOpen = true;
	}

	function handleSaveRole(event: SubmitEvent) {
		event.preventDefault();
		const target = users.find((u) => u.id === editingUserId);
		if (target) {
			target.role = editRole;
			target.team = editTeam;
		}
		editOpen = false;
	}
</script>

<div class="flex flex-col gap-gutter-lg">
	<!-- Page Header + Filter Tabs & Invite Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-md border-b border-border pb-gutter-md">
		<div class="flex flex-wrap items-center gap-gutter-lg">
			<h1 class="type-headline-md text-foreground">Pengguna</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Filter peran pengguna">
					<Tabs.Trigger value="semua">
						<span>Semua</span>
						<Badge variant={activeTab === 'semua' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{users.length}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Admin">
						<span>Admin</span>
						<Badge variant={activeTab === 'Admin' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{adminCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Supervisor">
						<span>Supervisor</span>
						<Badge variant={activeTab === 'Supervisor' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{supervisorCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Agen">
						<span>Agen</span>
						<Badge variant={activeTab === 'Agen' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{agentCount}
						</Badge>
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		<Button onclick={() => (inviteOpen = true)} class="type-label-lg">
			<Icon icon="material-symbols:person-add-outline" data-icon="inline-start" aria-hidden="true" />
			Undang Pengguna
		</Button>
	</div>

	<!-- Users Table Card -->
	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<Table.Root>
			<Table.Header>
				<Table.Row class="border-b border-border bg-muted hover:bg-muted">
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Pengguna</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Peran</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Team</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-muted-foreground">Status</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3.5 text-right text-muted-foreground">Aksi</Table.Head>
				</Table.Row>
			</Table.Header>

			<Table.Body>
				{#each filteredUsers as user (user.id)}
					<Table.Row class="border-b border-border transition-colors duration-state-change hover:bg-muted">
						<Table.Cell class="px-gutter-lg py-3.5">
							<div class="flex items-center gap-gutter-md">
								<Avatar.Root class="size-10 shrink-0">
									<Avatar.Fallback class="type-label-md">{user.initials}</Avatar.Fallback>
								</Avatar.Root>
								<div class="flex flex-col">
									<span class="type-title-md text-foreground">{user.name}</span>
									<span class="type-body-sm text-muted-foreground">{user.email}</span>
								</div>
							</div>
						</Table.Cell>

						<Table.Cell class="px-gutter-lg py-3.5">
							<Badge variant={roleBadgeVariant(user.role)} class="px-2.5 py-1">
								{user.role}
							</Badge>
						</Table.Cell>

						<Table.Cell class="px-gutter-lg py-3.5">
							<span class="type-body-md text-foreground">{user.team}</span>
						</Table.Cell>

						<Table.Cell class="px-gutter-lg py-3.5">
							<Badge variant={statusBadgeVariant(user.status)} class="px-2.5 py-1">
								{user.status}
							</Badge>
						</Table.Cell>

						<Table.Cell class="px-gutter-lg py-3.5 text-right">
							<Button variant="secondary" size="sm" onclick={() => openEditRole(user)}>
								Atur Peran
							</Button>
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
</div>

<!-- Invite User Dialog -->
<Dialog.Root bind:open={inviteOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Undang Pengguna Baru</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Kirim undangan akses workspace Chat Bre ke anggota tim baru.
			</Dialog.Description>
		</Dialog.Header>

		<form onsubmit={handleInvite} class="flex flex-col gap-gutter-md">
			<div class="flex flex-col gap-1.5">
				<Label for="invite-name" class="type-label-md">Nama Lengkap</Label>
				<Input id="invite-name" bind:value={inviteName} placeholder="Contoh: Dewi Anggraini" required />
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="invite-email" class="type-label-md">Email Kerja</Label>
				<Input id="invite-email" type="email" bind:value={inviteEmail} placeholder="nama@chatbre.id" required />
			</div>

			<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Peran</Label>
					<Select.Root type="single" items={roleOptions} bind:value={inviteRole}>
						<Select.Trigger>
							<span>{inviteRole}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each roleOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>

				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Team</Label>
					<Select.Root type="single" items={teamOptions} bind:value={inviteTeam}>
						<Select.Trigger>
							<span>{inviteTeam}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each teamOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>
			</div>

			<Dialog.Footer class="pt-2">
				<Button variant="secondary" onclick={() => (inviteOpen = false)}>Batal</Button>
				<Button type="submit">Kirim Undangan</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Edit Role Dialog -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Atur Peran — {editingUser?.name ?? ''}</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Perbarui hak akses peran dan penempatan tim pengguna.
			</Dialog.Description>
		</Dialog.Header>

		{#if editingUser}
			<form onsubmit={handleSaveRole} class="flex flex-col gap-gutter-md">
				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Peran</Label>
					<Select.Root type="single" items={roleOptions} bind:value={editRole}>
						<Select.Trigger>
							<span>{editRole}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each roleOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>

				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Team</Label>
					<Select.Root type="single" items={teamOptions} bind:value={editTeam}>
						<Select.Trigger>
							<span>{editTeam}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each teamOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>

				<Dialog.Footer class="pt-2">
					<Button variant="secondary" onclick={() => (editOpen = false)}>Batal</Button>
					<Button type="submit">Simpan Perubahan</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
