<script lang="ts">
	import Icon from '@iconify/svelte';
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
	import { DUMMY_TEAMS, type RoutingMode, type TeamItem } from '#lib/data/teams.js';

	let teams = $state<TeamItem[]>(structuredClone(DUMMY_TEAMS));
	let activeTab = $state<'semua' | 'Round-Robin' | 'Manual'>('semua');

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

	let autoRoutingCount = $derived(teams.filter((t) => t.routing === 'Round-Robin').length);
	let manualRoutingCount = $derived(teams.filter((t) => t.routing === 'Manual').length);
	let filteredTeams = $derived(
		activeTab === 'semua' ? teams : teams.filter((t) => t.routing === activeTab)
	);
	let managedTeam = $derived(teams.find((t) => t.id === managedTeamId) ?? null);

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

	function handleCreateTeam(event: SubmitEvent) {
		event.preventDefault();
		if (!newTeamName.trim()) return;

		teams = [
			...teams,
			{
				id: `team-${Date.now()}`,
				name: newTeamName.trim(),
				description: newTeamDesc.trim() || 'Tim dukungan pelanggan workspace Chat Bre',
				icon: 'material-symbols:groups-outline',
				iconTone: 'brand',
				routing: newTeamRouting,
				onlineCount: 1,
				totalAgents: 1,
				activeChats: 0,
				members: [{ name: 'Raka Pratama', initials: 'RP' }]
			}
		];

		newTeamName = '';
		newTeamDesc = '';
		newTeamRouting = 'Round-Robin';
		createDialogOpen = false;
	}

	function openManageDialog(team: TeamItem) {
		managedTeamId = team.id;
		editRouting = team.routing;
		manageDialogOpen = true;
	}

	function handleSaveManage(event: SubmitEvent) {
		event.preventDefault();
		const target = teams.find((t) => t.id === managedTeamId);
		if (target) {
			target.routing = editRouting;
		}
		manageDialogOpen = false;
	}
</script>

<div class="flex flex-col gap-gutter-lg">
	<!-- Page Header + Tabs & Action Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-md border-b border-border pb-gutter-md">
		<div class="flex flex-wrap items-center gap-gutter-lg">
			<h1 class="type-headline-md text-foreground">Team</h1>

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

		<Button onclick={() => (createDialogOpen = true)} class="type-label-lg">
			<Icon icon="material-symbols:group-add-outline" data-icon="inline-start" aria-hidden="true" />
			Buat Team
		</Button>
	</div>

	<!-- 2-Column Team Cards Grid -->
	<div class="grid grid-cols-1 items-stretch gap-gutter-lg lg:grid-cols-2">
		{#each filteredTeams as team (team.id)}
			<Card.Root class="h-full justify-between gap-gutter-lg p-gutter-xl">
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
						<div class="rounded-md bg-muted p-3">
							<span class="type-label-sm text-muted-foreground">Anggota Online</span>
							<p class="type-title-md text-foreground tabular-nums">
								{team.onlineCount} / {team.totalAgents} Agen
							</p>
						</div>
						<div class="rounded-md bg-muted p-3">
							<span class="type-label-sm text-muted-foreground">Obrolan Aktif</span>
							<p class="type-title-md text-foreground tabular-nums">
								{team.activeChats} Percakapan
							</p>
						</div>
					</div>
				</div>

				<div class="flex items-center justify-between gap-4 border-t border-border pt-gutter-md">
					<div class="flex items-center -space-x-2">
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
					</div>

					<Button size="sm" onclick={() => openManageDialog(team)}>Kelola Team</Button>
				</div>
			</Card.Root>
		{/each}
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

		<form onsubmit={handleCreateTeam} class="flex flex-col gap-gutter-md">
			<div class="flex flex-col gap-1.5">
				<Label for="team-name" class="type-label-md">Nama Team</Label>
				<Input id="team-name" bind:value={newTeamName} placeholder="Contoh: VIP Concierge" required />
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="team-desc" class="type-label-md">Deskripsi</Label>
				<Input id="team-desc" bind:value={newTeamDesc} placeholder="Tanggung jawab utama tim..." />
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
				<Button variant="secondary" onclick={() => (createDialogOpen = false)}>Batal</Button>
				<Button type="submit">Buat Team</Button>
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
			<form onsubmit={handleSaveManage} class="flex flex-col gap-gutter-md">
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
						{#each managedTeam.members as member (member.name)}
							<div class="flex items-center gap-2.5 rounded-md border border-border bg-muted px-3 py-2">
								<Avatar.Root class="size-7">
									<Avatar.Fallback class="type-label-sm">{member.initials}</Avatar.Fallback>
								</Avatar.Root>
								<span class="type-body-md text-foreground">{member.name}</span>
							</div>
						{/each}
					</div>
				</div>

				<Dialog.Footer class="pt-2">
					<Button variant="secondary" onclick={() => (manageDialogOpen = false)}>Batal</Button>
					<Button type="submit">Simpan Pengaturan</Button>
				</Dialog.Footer>
			</form>
		{/if}
	</Dialog.Content>
</Dialog.Root>
