<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import {
		roleBadgeVariant,
		statusBadgeVariant,
		type UserRole,
		type WorkspaceUser
	} from '#lib/data/users.js';
	let {
		users: providedUsers,
		teams,
		canManageUsers,
		currentUserId,
		form = null,
		actionBase = ''
	}: {
		users: WorkspaceUser[];
		teams: { id: string; name: string }[];
		canManageUsers: boolean;
		currentUserId: string;
		form?: { action?: string; errorMessage?: string } | null;
		actionBase?: string;
	} = $props();

	let activeTab = $state<'semua' | 'Admin' | 'Supervisor' | 'Agen' | 'Nonaktif'>('semua');
	let isSubmitting = $state(false);
	let successNotice = $state('');
	let dismissFormError = $state(false);
	let localForm = $state<{ action: string; errorMessage: string } | null>(null);

	let inviteOpen = $state(false);
	let inviteName = $state('');
	let inviteEmail = $state('');
	let invitePassword = $state('');
	let inviteRole = $state<UserRole>('Agen');
	let inviteTeamId = $state('');

	let editOpen = $state(false);
	let editingUserId = $state<string | null>(null);
	let editName = $state('');
	let editRole = $state<UserRole>('Agen');
	let editTeamId = $state('');

	let toggleOpen = $state(false);
	let togglingUserId = $state<string | null>(null);

	let deleteOpen = $state(false);
	let deletingUserId = $state<string | null>(null);

	const roleOptions: { value: UserRole; label: string }[] = [
		{ value: 'Admin', label: 'Admin' },
		{ value: 'Supervisor', label: 'Supervisor' },
		{ value: 'Agen', label: 'Agen' }
	];

	let users = $derived(providedUsers);
	let teamOptions = $derived(teams.map((t) => ({ value: t.id, label: t.name })));
	let resultForm = $derived(localForm ?? form);

	let adminCount = $derived(users.filter((u) => u.role === 'Admin').length);
	let supervisorCount = $derived(users.filter((u) => u.role === 'Supervisor').length);
	let agentCount = $derived(users.filter((u) => u.role === 'Agen').length);
	let inactiveCount = $derived(users.filter((u) => !u.isActive).length);

	let filteredUsers = $derived.by(() => {
		if (activeTab === 'semua') return users;
		if (activeTab === 'Nonaktif') return users.filter((u) => !u.isActive);
		return users.filter((u) => u.role === activeTab);
	});

	let editingUser = $derived(users.find((u) => u.id === editingUserId) ?? null);
	let togglingUser = $derived(users.find((u) => u.id === togglingUserId) ?? null);
	let deletingUser = $derived(users.find((u) => u.id === deletingUserId) ?? null);

	let inviteTeamLabel = $derived(
		teamOptions.find((t) => t.value === inviteTeamId)?.label ?? 'Pilih Team'
	);
	let editTeamLabel = $derived(
		teamOptions.find((t) => t.value === editTeamId)?.label ?? 'Pilih Team'
	);

	let inviteErrorMessage = $derived(
		!dismissFormError && resultForm?.action === 'invite' ? (resultForm.errorMessage ?? '') : ''
	);
	let editErrorMessage = $derived(
		!dismissFormError && resultForm?.action === 'updateRole' ? (resultForm.errorMessage ?? '') : ''
	);
	let toggleErrorMessage = $derived(
		!dismissFormError && resultForm?.action === 'toggleActive' ? (resultForm.errorMessage ?? '') : ''
	);
	let deleteErrorMessage = $derived(
		!dismissFormError && resultForm?.action === 'deleteUser' ? (resultForm.errorMessage ?? '') : ''
	);
	let pageErrorMessage = $derived(
		!dismissFormError && !inviteOpen && !editOpen && !toggleOpen && !deleteOpen
			? (resultForm?.errorMessage ?? '')
			: ''
	);

	function actionFor(action: string) {
		return actionBase ? `${actionBase}?/${action}` : `?/${action}`;
	}

	function resultError(result: { type: string; data?: unknown; error?: { message?: string } }, fallback: string) {
		if (result.type === 'failure' && result.data && typeof result.data === 'object'
			&& 'errorMessage' in result.data && typeof result.data.errorMessage === 'string') {
			return result.data.errorMessage;
		}
		return result.type === 'error' ? (result.error?.message ?? fallback) : fallback;
	}

	function clearFormError() {
		dismissFormError = true;
	}

	function showSuccess(message: string) {
		successNotice = message;
		setTimeout(() => {
			if (successNotice === message) successNotice = '';
		}, 3500);
	}

	function openInviteDialog() {
		dismissFormError = true;
		localForm = null;
		inviteName = '';
		inviteEmail = '';
		invitePassword = '';
		inviteRole = 'Agen';
		inviteTeamId = teams[0]?.id ?? '';
		inviteOpen = true;
	}

	function openEditUser(user: WorkspaceUser) {
		dismissFormError = true;
		localForm = null;
		editingUserId = user.id;
		editName = user.name;
		editRole = user.role;
		editTeamId = teams.find((t) => t.name === user.team)?.id ?? teams[0]?.id ?? '';
		editOpen = true;
	}

	function openToggleActive(user: WorkspaceUser) {
		dismissFormError = true;
		localForm = null;
		togglingUserId = user.id;
		toggleOpen = true;
	}

	function openDeleteUser(user: WorkspaceUser) {
		dismissFormError = true;
		localForm = null;
		deletingUserId = user.id;
		deleteOpen = true;
	}
</script>

<div class="flex flex-col gap-gutter-md">
	<!-- Page Header + Filter Tabs & Invite Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<div class="flex flex-wrap items-center gap-gutter-sm">
			<h1 class="type-title-lg text-foreground">Pengguna</h1>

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
					<Tabs.Trigger value="Nonaktif">
						<span>Nonaktif</span>
						<Badge variant={activeTab === 'Nonaktif' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{inactiveCount}
						</Badge>
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		{#if canManageUsers}
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="icon"
							onclick={openInviteDialog}
							aria-label="Undang Pengguna"
							title="Undang Pengguna"
						>
							<Icon icon="material-symbols:person-add-outline" class="size-[18px]" aria-hidden="true" />
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="bottom" sideOffset={6}>
					<span>Undang Pengguna</span>
				</Tooltip.Content>
			</Tooltip.Root>
		{/if}
	</div>

	{#if successNotice}
		<div role="status" class="flex items-center gap-2 rounded-md bg-success-container px-gutter-lg py-2.5 text-success-container-foreground">
			<Icon icon="material-symbols:check-circle-outline" class="size-4 shrink-0" aria-hidden="true" />
			<span class="type-body-sm">{successNotice}</span>
		</div>
	{/if}

	{#if pageErrorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
			<span class="type-body-sm">{pageErrorMessage}</span>
		</div>
	{/if}

	<!-- Users Table Card -->
	<div class="overflow-hidden rounded-lg border border-border bg-card">
		<Table.Root>
			<Table.Header>
				<Table.Row class="border-b border-border bg-muted hover:bg-muted">
					<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Pengguna</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Peran</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Team</Table.Head>
					<Table.Head class="type-label-md px-gutter-lg py-3 text-muted-foreground">Status</Table.Head>
					{#if canManageUsers}
						<Table.Head class="type-label-md px-gutter-lg py-3 text-right text-muted-foreground">Aksi</Table.Head>
					{/if}
				</Table.Row>
			</Table.Header>

			<Table.Body>
				{#if filteredUsers.length === 0}
					<Table.Row>
						<Table.Cell colspan={canManageUsers ? 5 : 4} class="py-10 text-center">
							<p class="type-body-md text-muted-foreground">
								Tidak ada pengguna pada kategori ini.
							</p>
						</Table.Cell>
					</Table.Row>
				{:else}
					{#each filteredUsers as user (user.id)}
						{@const isSelf = user.id === currentUserId}
						{@const canDisableOrDelete = canManageUsers && !isSelf && !user.isOwner}
						<Table.Row class="border-b border-border transition-colors duration-state-change hover:bg-muted">
							<Table.Cell class="px-gutter-lg py-2.5">
								<div class={cn('flex items-center gap-gutter-md', !user.isActive && 'opacity-65')}>
									<Avatar.Root class="size-10 shrink-0">
										<Avatar.Fallback class="type-label-md">{user.initials}</Avatar.Fallback>
									</Avatar.Root>
									<div class="flex flex-col">
										<div class="flex items-center gap-2">
											<span class="type-title-md text-foreground">{user.name}</span>
											{#if user.isOwner}
												<Badge variant="outline" class="px-2">Owner</Badge>
											{/if}
											{#if isSelf}
												<Badge variant="muted" class="px-2">Anda</Badge>
											{/if}
										</div>
										<span class="type-body-sm text-muted-foreground">{user.email}</span>
									</div>
								</div>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-2.5">
								<Badge variant={roleBadgeVariant(user.role)} class="px-2.5 py-1">
									{user.role}
								</Badge>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-2.5">
								<span class="type-body-md text-foreground">{user.team}</span>
							</Table.Cell>

							<Table.Cell class="px-gutter-lg py-2.5">
								{#if user.isActive}
									<Badge variant={statusBadgeVariant(user.status)} class="px-2.5 py-1">
										{user.status}
									</Badge>
								{:else}
									<Badge variant="destructive" class="px-2.5 py-1">
										Nonaktif
									</Badge>
								{/if}
							</Table.Cell>

							{#if canManageUsers}
								<Table.Cell class="px-gutter-lg py-2.5 text-right">
									<div class="inline-flex items-center justify-end gap-2">
										<Button variant="secondary" size="sm" onclick={() => openEditUser(user)}>
											<Icon icon="material-symbols:edit-outline" data-icon="inline-start" aria-hidden="true" />
											Edit
										</Button>

										{#if canDisableOrDelete}
											<Button
												variant={user.isActive ? 'outline' : 'secondary'}
												size="sm"
												onclick={() => openToggleActive(user)}
											>
												<Icon
													icon={user.isActive
														? 'material-symbols:person-off-outline'
														: 'material-symbols:person-check-outline'}
													data-icon="inline-start"
													aria-hidden="true"
												/>
												{user.isActive ? 'Nonaktifkan' : 'Aktifkan'}
											</Button>

											<Button
												variant="destructive"
												size="icon-sm"
												aria-label={`Hapus ${user.name}`}
												title={`Hapus ${user.name}`}
												onclick={() => openDeleteUser(user)}
											>
												<Icon icon="material-symbols:delete-outline" class="size-4" aria-hidden="true" />
											</Button>
										{/if}
									</div>
								</Table.Cell>
							{/if}
						</Table.Row>
					{/each}
				{/if}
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
			action={actionFor('invite')}
			use:enhance={() => {
				isSubmitting = true;
				dismissFormError = false;
				localForm = null;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						inviteOpen = false;
						showSuccess('Akun anggota tim berhasil dibuat dan ditambahkan ke workspace.');
						localForm = null;
						await update({ reset: true, navigate: false });
						await invalidateAll();
					} else {
						localForm = {
							action: 'invite',
							errorMessage: resultError(result, 'Gagal mengundang pengguna.')
						};
						await update({ reset: false, navigate: false });
					}
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			<input type="hidden" name="role" value={inviteRole} />
			<input type="hidden" name="teamId" value={inviteTeamId} />

			{#if inviteErrorMessage}
				<div
					role="alert"
					class="flex items-center gap-2 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
				>
					<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
					<span class="type-body-sm">{inviteErrorMessage}</span>
				</div>
			{/if}

			<div class="flex flex-col gap-1.5">
				<Label for="invite-name" class="type-label-md">Nama Lengkap</Label>
				<Input
					id="invite-name"
					name="name"
					bind:value={inviteName}
					oninput={clearFormError}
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
					oninput={clearFormError}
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
					oninput={clearFormError}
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

<!-- Edit User Dialog -->
<Dialog.Root bind:open={editOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Edit Pengguna — {editingUser?.name ?? ''}</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Perbarui nama, hak akses peran, dan penempatan tim pengguna.
			</Dialog.Description>
		</Dialog.Header>

		{#if editingUser}
			<form
				method="POST"
				action={actionFor('updateRole')}
				use:enhance={() => {
					isSubmitting = true;
					dismissFormError = false;
					localForm = null;
					return async ({ result, update }) => {
						isSubmitting = false;
						if (result.type === 'success') {
							editOpen = false;
							showSuccess('Data pengguna berhasil diperbarui.');
							localForm = null;
							await update({ reset: true, navigate: false });
							await invalidateAll();
						} else {
							localForm = {
								action: 'updateRole',
								errorMessage: resultError(result, 'Gagal memperbarui pengguna.')
							};
							await update({ reset: false, navigate: false });
						}
					};
				}}
				class="flex flex-col gap-gutter-md"
			>
				<input type="hidden" name="userId" value={editingUser.id} />
				<input type="hidden" name="role" value={editRole} />
				<input type="hidden" name="teamId" value={editTeamId} />

				{#if editErrorMessage}
					<div
						role="alert"
						class="flex items-center gap-2 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
					>
						<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
						<span class="type-body-sm">{editErrorMessage}</span>
					</div>
				{/if}

				<div class="flex flex-col gap-1.5">
					<Label for="edit-name" class="type-label-md">Nama Lengkap</Label>
					<Input
						id="edit-name"
						name="name"
						bind:value={editName}
						oninput={clearFormError}
						required
					/>
				</div>

				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Peran</Label>
					<Select.Root
						type="single"
						items={roleOptions}
						bind:value={editRole}
						disabled={editingUser.isOwner}
					>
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
					{#if editingUser.isOwner}
						<span class="type-body-sm text-muted-foreground">
							Peran Owner workspace tidak dapat diubah.
						</span>
					{/if}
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

<!-- Disable / Activate User Dialog -->
<Dialog.Root bind:open={toggleOpen}>
	<Dialog.Content>
		{#if togglingUser}
			{@const nextActive = !togglingUser.isActive}
			<Dialog.Header>
				<Dialog.Title class="type-title-lg">
					{nextActive ? 'Aktifkan Pengguna' : 'Nonaktifkan Pengguna'}
				</Dialog.Title>
				<Dialog.Description class="type-body-sm text-muted-foreground">
					{#if nextActive}
						Aktifkan kembali akun <strong>{togglingUser.name}</strong> ({togglingUser.email}) agar dapat masuk ke workspace Chat Bre.
					{:else}
						Nonaktifkan akun <strong>{togglingUser.name}</strong> ({togglingUser.email})? Pengguna tidak akan dapat masuk hingga diaktifkan kembali.
					{/if}
				</Dialog.Description>
			</Dialog.Header>

			<form
				method="POST"
				action={actionFor('toggleActive')}
				use:enhance={() => {
					isSubmitting = true;
					dismissFormError = false;
					localForm = null;
					return async ({ result, update }) => {
						isSubmitting = false;
						if (result.type === 'success') {
							toggleOpen = false;
							showSuccess(
								nextActive
									? 'Akun pengguna berhasil diaktifkan kembali.'
									: 'Akun pengguna berhasil dinonaktifkan.'
							);
							localForm = null;
							await update({ navigate: false });
							await invalidateAll();
						} else {
							localForm = {
								action: 'toggleActive',
								errorMessage: resultError(result, 'Gagal mengubah status pengguna.')
							};
							await update({ reset: false, navigate: false });
						}
					};
				}}
				class="flex flex-col gap-gutter-md"
			>
				<input type="hidden" name="userId" value={togglingUser.id} />
				<input type="hidden" name="nextActive" value={nextActive ? '1' : '0'} />

				{#if toggleErrorMessage}
					<div
						role="alert"
						class="flex items-center gap-2 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
					>
						<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
						<span class="type-body-sm">{toggleErrorMessage}</span>
					</div>
				{/if}

				<Dialog.Footer class="pt-2">
					<Button type="button" variant="secondary" onclick={() => (toggleOpen = false)}>Batal</Button>
					<Button
						type="submit"
						variant={nextActive ? 'default' : 'destructive'}
						disabled={isSubmitting}
					>
						{isSubmitting
							? 'Memproses...'
							: nextActive
								? 'Ya, Aktifkan'
								: 'Ya, Nonaktifkan'}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>

<!-- Delete User Confirmation Dialog -->
<Dialog.Root bind:open={deleteOpen}>
	<Dialog.Content>
		{#if deletingUser}
			<Dialog.Header>
				<Dialog.Title class="type-title-lg">Hapus Pengguna</Dialog.Title>
				<Dialog.Description class="type-body-sm text-muted-foreground">
					Apakah Anda yakin ingin menghapus <strong>{deletingUser.name}</strong> ({deletingUser.email}) dari workspace? Tindakan ini tidak dapat dibatalkan.
				</Dialog.Description>
			</Dialog.Header>

			<form
				method="POST"
				action={actionFor('deleteUser')}
				use:enhance={() => {
					isSubmitting = true;
					dismissFormError = false;
					localForm = null;
					return async ({ result, update }) => {
						isSubmitting = false;
						if (result.type === 'success') {
							deleteOpen = false;
							showSuccess('Pengguna berhasil dihapus dari workspace.');
							localForm = null;
							await update({ navigate: false });
							await invalidateAll();
						} else {
							localForm = {
								action: 'deleteUser',
								errorMessage: resultError(result, 'Gagal menghapus pengguna.')
							};
							await update({ reset: false, navigate: false });
						}
					};
				}}
				class="flex flex-col gap-gutter-md"
			>
				<input type="hidden" name="userId" value={deletingUser.id} />

				{#if deleteErrorMessage}
					<div
						role="alert"
						class="flex items-center gap-2 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
					>
						<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
						<span class="type-body-sm">{deleteErrorMessage}</span>
					</div>
				{/if}

				<Dialog.Footer class="pt-2">
					<Button type="button" variant="secondary" onclick={() => (deleteOpen = false)}>Batal</Button>
					<Button type="submit" variant="destructive" disabled={isSubmitting}>
						{isSubmitting ? 'Menghapus...' : 'Ya, Hapus Pengguna'}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
