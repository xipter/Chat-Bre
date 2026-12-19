<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import type { RoutingMode, TeamItem } from '#lib/data/teams.js';
	let {
		teams: providedTeams,
		canManage,
		form = null,
		actionBase = ''
	}: {
		teams: TeamItem[];
		canManage: boolean;
		form?: { errorMessage?: string } | null;
		actionBase?: string;
	} = $props();

	let activeTab = $state<'semua' | 'Round-Robin' | 'Manual'>('semua');
	let isSubmitting = $state(false);
	let actionError = $state('');
	let actionNotice = $state('');

	let createDialogOpen = $state(false);
	let newTeamName = $state('');
	let newTeamDesc = $state('');
	let newTeamRouting = $state<RoutingMode>('Round-Robin');

	let manageDialogOpen = $state(false);
	let managedTeamId = $state<string | null>(null);
	let editRouting = $state<RoutingMode>('Round-Robin');

	const routingOptions: { value: RoutingMode; label: string }[] = [
		{ value: 'Round-Robin', label: 'Round-Robin (Otomatis)' },
		{ value: 'Manual', label: 'Manual' }
	];

	let teams = $derived(providedTeams);
	let autoRoutingCount = $derived(teams.filter((t) => t.routing === 'Round-Robin').length);
	let manualRoutingCount = $derived(teams.filter((t) => t.routing === 'Manual').length);
	let filteredTeams = $derived(
		activeTab === 'semua' ? teams : teams.filter((t) => t.routing === activeTab)
	);
	let managedTeam = $derived(teams.find((t) => t.id === managedTeamId) ?? null);

	function actionFor(action: string) {
		return actionBase ? `${actionBase}?/${action}` : `?/${action}`;
	}

	function resultError(
		result: { type: string; data?: unknown; error?: { message?: string } },
		fallback: string
	) {
		if (
			result.type === 'failure' &&
			result.data &&
			typeof result.data === 'object' &&
			'errorMessage' in result.data &&
			typeof result.data.errorMessage === 'string'
		) {
			return result.data.errorMessage;
		}
		return result.type === 'error' ? (result.error?.message ?? fallback) : fallback;
	}

	function iconBgClass(tone: TeamItem['iconTone']): string {
		if (tone === 'success') return 'bg-success-container text-success-container-foreground';
		if (tone === 'brand') return 'bg-brand-container text-brand-container-foreground';
		if (tone === 'warning') return 'bg-warning-container text-warning-container-foreground';
		return 'bg-secondary text-foreground';
	}

	function routingBadgeVariant(team: TeamItem): 'success' | 'brand' | 'warning' {
		if (team.routing === 'Manual') return 'warning';
		return team.iconTone === 'brand' ? 'brand' : 'success';
	}

	function openManageDialog(team: TeamItem) {
		managedTeamId = team.id;
		editRouting = team.routing;
		manageDialogOpen = true;
	}
</script>

<div class="flex flex-col gap-gutter-md">
	<!-- Page Header + Tabs & Action Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<div class="flex flex-wrap items-center gap-gutter-sm">
			<h1 class="type-title-lg text-foreground">Team</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Filter team">
					<Tabs.Trigger value="semua">
						<span>Semua</span>
						<Badge variant={activeTab === 'semua' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{teams.length}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Round-Robin">
						<span>Round-Robin</span>
						<Badge variant={activeTab === 'Round-Robin' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{autoRoutingCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Manual">
						<span>Manual</span>
						<Badge variant={activeTab === 'Manual' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{manualRoutingCount}
						</Badge>
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		{#if canManage}
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							size="icon"
							onclick={() => (createDialogOpen = true)}
							aria-label="Buat Team"
							title="Buat Team"
						>
							<Icon icon="material-symbols:group-add-outline" class="size-[18px]" aria-hidden="true" />
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="bottom" sideOffset={6}>
					<span>Buat Team</span>
				</Tooltip.Content>
			</Tooltip.Root>
		{/if}
	</div>

	{#if actionNotice}
		<div role="status" class="rounded-md bg-success-container px-gutter-lg py-2.5 text-success-container-foreground">
			<span class="type-body-sm">{actionNotice}</span>
		</div>
	{/if}

	{#if actionError || form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{actionError || form?.errorMessage}</span>
		</div>
	{/if}

	<!-- 2-Column Team Cards Grid -->
	<div class="grid grid-cols-1 items-stretch gap-gutter-md lg:grid-cols-2">
		{#if filteredTeams.length === 0}
			<div class="col-span-full rounded-lg border border-dashed border-border px-gutter-lg py-10 text-center">
				<p class="type-title-md text-foreground">Belum ada team.</p>
				<p class="type-body-sm text-muted-foreground">Team akan muncul di sini setelah tersedia.</p>
			</div>
		{:else}
			{#each filteredTeams as team (team.id)}
			<Card.Root class="h-full justify-between gap-gutter-md p-gutter-lg">
				<div class="flex flex-col gap-gutter-md">
					<div class="flex items-start justify-between gap-2">
						<div class="flex items-center gap-gutter-md">
							<span
								class={cn(
									'flex size-10 shrink-0 items-center justify-center rounded-full',
									iconBgClass(team.iconTone)
								)}
							>
								<Icon icon={team.icon} class="size-5" aria-hidden="true" />
							</span>
							<div class="flex flex-col">
								<h2 class="type-title-lg text-foreground">{team.name}</h2>
								<span class="type-body-sm text-muted-foreground">{team.description}</span>
							</div>
						</div>

						<Badge variant={routingBadgeVariant(team)} class="px-2.5 py-1">
							{team.routing}
						</Badge>
					</div>

					<div class="grid grid-cols-2 gap-gutter-md">
						<div class="rounded-md bg-muted p-2.5">
							<span class="type-label-sm text-muted-foreground">Anggota Online</span>
							<p class="type-title-md text-foreground tabular-nums">
								{team.onlineCount} / {team.totalAgents} Agen
							</p>
						</div>
						<div class="rounded-md bg-muted p-2.5">
							<span class="type-label-sm text-muted-foreground">Obrolan Aktif</span>
							<p class="type-title-md text-foreground tabular-nums">
								{team.activeChats} Percakapan
							</p>
						</div>
					</div>
				</div>

				<div class="flex items-center justify-between gap-4 border-t border-border pt-gutter-md">
					<div class="flex items-center -space-x-2">
						{#if team.members.length === 0}
							<span class="type-body-sm text-muted-foreground">Belum ada anggota</span>
						{:else}
							{#each team.members as member (member.name)}
								<Tooltip.Root>
									<Tooltip.Trigger>
										{#snippet child({ props })}
											<span {...props} class="inline-flex rounded-full ring-2 ring-card">
												<Avatar.Root class="size-8">
													<Avatar.Fallback class="type-label-sm">{member.initials}</Avatar.Fallback>
												</Avatar.Root>
											</span>
										{/snippet}
									</Tooltip.Trigger>
									<Tooltip.Content side="top" sideOffset={6}>
										<span>{member.name}</span>
									</Tooltip.Content>
								</Tooltip.Root>
							{/each}
						{/if}
					</div>

					{#if canManage}
						<Button size="sm" onclick={() => openManageDialog(team)}>Kelola Team</Button>
					{/if}
				</div>
			</Card.Root>
			{/each}
		{/if}
	</div>
</div>

<!-- Create Team Dialog -->
<Dialog.Root bind:open={createDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Buat Team Baru</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Kelompokkan agen berdasarkan departemen untuk distribusi percakapan yang terarah.
			</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action={actionFor('create')}
			use:enhance={() => {
				isSubmitting = true;
				actionError = '';
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						newTeamName = '';
						newTeamDesc = '';
						newTeamRouting = 'Round-Robin';
						createDialogOpen = false;
						actionNotice = 'Team berhasil dibuat.';
						await update({ reset: true, navigate: false });
						await invalidateAll();
					} else {
						actionError = resultError(result, 'Gagal membuat team.');
						await update({ reset: false, navigate: false });
					}
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			<input type="hidden" name="routing" value={newTeamRouting} />

			<div class="flex flex-col gap-1.5">
				<Label for="team-name" class="type-label-md">Nama Team</Label>
				<Input
					id="team-name"
					name="name"
					bind:value={newTeamName}
					placeholder="Contoh: VIP Concierge"
					required
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="team-desc" class="type-label-md">Deskripsi</Label>
				<Input
					id="team-desc"
					name="description"
					bind:value={newTeamDesc}
					placeholder="Tanggung jawab utama tim..."
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label class="type-label-md">Mode Routing</Label>
				<Select.Root type="single" items={routingOptions} bind:value={newTeamRouting}>
					<Select.Trigger>
						<span>{newTeamRouting}</span>
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each routingOptions as opt (opt.value)}
								<Select.Item value={opt.value} label={opt.label} />
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="secondary" onclick={() => (createDialogOpen = false)}>
					Batal
				</Button>
				<Button type="submit" disabled={isSubmitting}>
					{isSubmitting ? 'Menyimpan...' : 'Buat Team'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<!-- Manage Team Dialog -->
<Dialog.Root bind:open={manageDialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Kelola {managedTeam?.name ?? 'Team'}</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Atur metode distribusi percakapan dan lihat anggota tim aktif.
			</Dialog.Description>
		</Dialog.Header>

		{#if managedTeam}
			<form
				method="POST"
				action={actionFor('updateRouting')}
				use:enhance={() => {
					isSubmitting = true;
					actionError = '';
					return async ({ result, update }) => {
						isSubmitting = false;
						if (result.type === 'success') {
							manageDialogOpen = false;
							actionNotice = 'Pengaturan routing berhasil diperbarui.';
							await update({ navigate: false });
							await invalidateAll();
						} else {
							actionError = resultError(result, 'Gagal memperbarui routing team.');
							await update({ reset: false, navigate: false });
						}
					};
				}}
				class="flex flex-col gap-gutter-md"
			>
				<input type="hidden" name="teamId" value={managedTeam.id} />
				<input type="hidden" name="routing" value={editRouting} />

				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Metode Distribusi</Label>
					<Select.Root type="single" items={routingOptions} bind:value={editRouting}>
						<Select.Trigger>
							<span>{editRouting}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each routingOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>

				<div class="flex flex-col gap-2">
					<span class="type-label-md text-foreground">Anggota ({managedTeam.members.length})</span>
					<div class="flex flex-col gap-1.5">
						{#if managedTeam.members.length === 0}
							<p class="type-body-sm text-muted-foreground">Belum ada agen yang tergabung di tim ini.</p>
						{:else}
							{#each managedTeam.members as member (member.name)}
								<div class="flex items-center gap-2.5 rounded-md border border-border bg-muted px-3 py-2">
									<Avatar.Root class="size-7">
										<Avatar.Fallback class="type-label-sm">{member.initials}</Avatar.Fallback>
									</Avatar.Root>
									<span class="type-body-md text-foreground">{member.name}</span>
								</div>
							{/each}
						{/if}
					</div>
				</div>

				<Dialog.Footer class="pt-2">
					<Button type="button" variant="secondary" onclick={() => (manageDialogOpen = false)}>
						Batal
					</Button>
					<Button type="submit" disabled={isSubmitting}>
						{isSubmitting ? 'Menyimpan...' : 'Simpan Pengaturan'}
					</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
