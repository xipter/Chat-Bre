<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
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
		roleBadgeVariant,
		statusBadgeVariant,
		type UserRole,
		type WorkspaceUser
	} from '#lib/data/users.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let activeTab = $state<'semua' | 'Admin' | 'Supervisor' | 'Agen'>('semua');
	let isSubmitting = $state(false);
	let successNotice = $state('');

	let inviteOpen = $state(false);
	let inviteName = $state('');
	let inviteEmail = $state('');
	let invitePassword = $state('');
	let inviteRole = $state<UserRole>('Agen');
	let inviteTeamId = $state('');

	let editOpen = $state(false);
	let editingUserId = $state<string | null>(null);
	let editRole = $state<UserRole>('Agen');
	let editTeamId = $state('');

	const roleOptions: { value: UserRole; label: string }[] = [
		{ value: 'Admin', label: 'Admin' },
		{ value: 'Supervisor', label: 'Supervisor' },
		{ value: 'Agen', label: 'Agen' }
	];

	let users = $derived(data.users);
	let teamOptions = $derived(data.teams.map((t) => ({ value: t.id, label: t.name })));

	let adminCount = $derived(users.filter((u) => u.role === 'Admin').length);
	let supervisorCount = $derived(users.filter((u) => u.role === 'Supervisor').length);
	let agentCount = $derived(users.filter((u) => u.role === 'Agen').length);
	let filteredUsers = $derived(
		activeTab === 'semua' ? users : users.filter((u) => u.role === activeTab)
	);
	let editingUser = $derived(users.find((u) => u.id === editingUserId) ?? null);

	let inviteTeamLabel = $derived(
		teamOptions.find((t) => t.value === inviteTeamId)?.label ?? 'Pilih Team'
	);
	let editTeamLabel = $derived(
		teamOptions.find((t) => t.value === editTeamId)?.label ?? 'Pilih Team'
	);

	function showSuccess(message: string) {
		successNotice = message;
		setTimeout(() => {
			if (successNotice === message) successNotice = '';
		}, 3500);
	}

	function openInviteDialog() {
		inviteName = '';
		inviteEmail = '';
		invitePassword = '';
		inviteRole = 'Agen';
		inviteTeamId = data.teams[0]?.id ?? '';
		inviteOpen = true;
	}

	function openEditRole(user: WorkspaceUser) {
		editingUserId = user.id;
		editRole = user.role;
		editTeamId = data.teams.find((t) => t.name === user.team)?.id ?? data.teams[0]?.id ?? '';
		editOpen = true;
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

		{#if data.canManageUsers}
			<Button onclick={openInviteDialog} class="type-label-lg">
				<Icon icon="material-symbols:person-add-outline" data-icon="inline-start" aria-hidden="true" />
				Undang Pengguna
			</Button>
		{/if}
	</div>

	{#if successNotice}
		<div role="status" class="flex items-center gap-2 rounded-md bg-success-container px-gutter-lg py-2.5 text-success-container-foreground">
			<Icon icon="material-symbols:check-circle-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{successNotice}</span>
		</div>
	{/if}

	{#if form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{form.errorMessage}</span>
		</div>
	{/if}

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
							{#if data.canManageUsers}
								<Button variant="secondary" size="sm" onclick={() => openEditRole(user)}>
									Atur Peran
								</Button>
							{/if}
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
				Tambahkan akun anggota tim baru ke workspace Chat Bre.
			</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action="?/invite"
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						inviteOpen = false;
						showSuccess('Akun anggota tim berhasil dibuat dan ditambahkan ke workspace.');
					}
					await update();
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			<input type="hidden" name="role" value={inviteRole} />
			<input type="hidden" name="teamId" value={inviteTeamId} />

			<div class="flex flex-col gap-1.5">
				<Label for="invite-name" class="type-label-md">Nama Lengkap</Label>
				<Input
					id="invite-name"
					name="name"
					bind:value={inviteName}
					placeholder="Contoh: Dewi Anggraini"
					required
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="invite-email" class="type-label-md">Email Kerja</Label>
				<Input
					id="invite-email"
					name="email"
					type="email"
					bind:value={inviteEmail}
					placeholder="nama@chatbre.id"
					required
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="invite-password" class="type-label-md">Kata Sandi Awal</Label>
				<Input
					id="invite-password"
					name="password"
					type="password"
					bind:value={invitePassword}
					placeholder="Minimal 8 karakter"
					required
				/>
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
					<Select.Root type="single" items={teamOptions} bind:value={inviteTeamId}>
						<Select.Trigger>
							<span>{inviteTeamLabel}</span>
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
				<Button type="button" variant="secondary" onclick={() => (inviteOpen = false)}>Batal</Button>
				<Button type="submit" disabled={isSubmitting}>
					{isSubmitting ? 'Menambahkan...' : 'Tambahkan Pengguna'}
				</Button>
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
			<form
				method="POST"
				action="?/updateRole"
				use:enhance={() => {
					isSubmitting = true;
					return async ({ result, update }) => {
						isSubmitting = false;
						if (result.type === 'success') {
							editOpen = false;
							showSuccess('Peran dan penempatan tim berhasil diperbarui.');
						}
						await update();
					};
				}}
				class="flex flex-col gap-gutter-md"
			>
				<input type="hidden" name="userId" value={editingUser.id} />
				<input type="hidden" name="role" value={editRole} />
				<input type="hidden" name="teamId" value={editTeamId} />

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
					<Select.Root type="single" items={teamOptions} bind:value={editTeamId}>
						<Select.Trigger>
							<span>{editTeamLabel}</span>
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
					<Button type="button" variant="secondary" onclick={() => (editOpen = false)}>Batal</Button>
					<Button type="submit" disabled={isSubmitting}>
						{isSubmitting ? 'Menyimpan...' : 'Simpan Perubahan'}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
