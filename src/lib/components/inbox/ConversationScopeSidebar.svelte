<script lang="ts">
	import Icon from '@iconify/svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import {
		getChannelProviderMeta,
		type ChannelProviderMeta
	} from '#lib/data/settings.js';
	import type {
		ConversationChannelFilterItem,
		ConversationScope,
		ConversationTeamFilterItem
	} from '#lib/data/inbox.js';

	interface Props {
		scope: ConversationScope;
		counts: {
			all: number;
			mentioned: number;
			unassigned: number;
		};
		teams: ConversationTeamFilterItem[];
		channels: ConversationChannelFilterItem[];
		onSelectScope: (nextScope: ConversationScope) => void;
		class?: string;
	}

	let {
		scope,
		counts,
		teams,
		channels,
		onSelectScope,
		class: className
	}: Props = $props();

	let teamsExpanded = $state(true);
	let channelsExpanded = $state(true);

	function isScopeActive(candidate: ConversationScope): boolean {
		if (candidate.kind !== scope.kind) return false;
		if (candidate.kind === 'team' && scope.kind === 'team') {
			return candidate.teamId === scope.teamId;
		}
		if (candidate.kind === 'channel' && scope.kind === 'channel') {
			return candidate.channelId === scope.channelId;
		}
		return true;
	}

	function toneClass(tone: ChannelProviderMeta['iconTone']): string {
		if (tone === 'success') return 'bg-success-container text-success-container-foreground';
		if (tone === 'brand') return 'bg-brand-container text-brand-container-foreground';
		if (tone === 'warning') return 'bg-warning-container text-warning-container-foreground';
		return 'bg-secondary text-foreground';
	}

	function channelMeta(provider: ConversationChannelFilterItem['provider']): {
		icon: string;
		tone: ChannelProviderMeta['iconTone'];
		isMono: boolean;
	} {
		if (provider === 'web_chat') {
			return { icon: 'material-symbols:language', tone: 'muted', isMono: false };
		}
		const meta = getChannelProviderMeta(provider);
		return { icon: meta.icon, tone: meta.iconTone, isMono: Boolean(meta.isMono) };
	}

	let primaryScopes = $derived([
		{
			kind: 'all' as const,
			label: 'Semua Percakapan',
			icon: 'material-symbols:forum-outline',
			activeIcon: 'material-symbols:forum',
			count: counts.all,
			variant: 'brand' as const
		},
		{
			kind: 'mentioned' as const,
			label: 'Disebutkan',
			icon: 'material-symbols:alternate-email',
			activeIcon: 'material-symbols:alternate-email',
			count: counts.mentioned,
			variant: 'brand' as const
		},
		{
			kind: 'unassigned' as const,
			label: 'Belum Ditangani',
			icon: 'material-symbols:person-off-outline',
			activeIcon: 'material-symbols:person-off-outline',
			count: counts.unassigned,
			variant: 'warning' as const
		}
	]);
</script>

<aside
	aria-label="Kategori Percakapan"
	class={cn(
		'flex h-full min-h-0 w-full flex-col overflow-hidden rounded-lg border border-border bg-card lg:w-14 lg:shrink-0',
		className
	)}
>
	<div class="flex min-h-[57px] shrink-0 items-center justify-between border-b border-border px-gutter-lg lg:justify-center lg:px-0">
		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<button
						{...props}
						type="button"
						aria-label={`Kategori Percakapan, ${counts.all} total`}
						class="flex cursor-pointer items-center gap-2 text-brand lg:size-9 lg:justify-center"
					>
						<Icon icon="material-symbols:filter-list" class="size-[18px]" aria-hidden="true" />
						<span class="type-title-md text-foreground lg:hidden">Percakapan</span>
					</button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="right" sideOffset={8}>
				<span>Semua Percakapan ({counts.all})</span>
			</Tooltip.Content>
		</Tooltip.Root>
		<Badge variant="muted" class="px-2 tabular-nums lg:hidden">{counts.all}</Badge>
	</div>

	<div class="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto p-1 lg:items-center">
		<nav aria-label="Tampilan Percakapan" class="flex flex-col gap-0.5 lg:items-center">
			{#each primaryScopes as item (item.kind)}
				{@const active = isScopeActive({ kind: item.kind })}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<button
								{...props}
								type="button"
								onclick={() => onSelectScope({ kind: item.kind })}
								aria-label={`${item.label}, ${item.count}`}
								aria-pressed={active}
								class={cn(
									'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-state-change ease-state-change lg:size-9 lg:justify-center lg:p-0',
									active
										? 'bg-conversation-active text-foreground'
										: 'bg-transparent text-foreground hover:bg-muted'
								)}
							>
								<span class="flex min-w-0 items-center gap-2.5 lg:contents">
									<Icon
										icon={active ? item.activeIcon : item.icon}
										class={cn(
											'size-4 shrink-0',
											item.kind === 'unassigned' ? 'text-warning' : 'text-brand'
										)}
										aria-hidden="true"
									/>
									<span class="type-label-lg truncate lg:hidden">{item.label}</span>
								</span>
								<Badge
									variant={item.count > 0 ? item.variant : 'muted'}
									class="px-1.5 tabular-nums lg:hidden"
								>
									{item.count}
								</Badge>
							</button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="right" sideOffset={8}>
						<span>{item.label} ({item.count})</span>
					</Tooltip.Content>
				</Tooltip.Root>
			{/each}
		</nav>

		<div class="flex flex-col gap-0.5 border-t border-border pt-1 lg:w-full lg:items-center">
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<button
							{...props}
							type="button"
							onclick={() => (teamsExpanded = !teamsExpanded)}
							aria-label="Tim"
							aria-expanded={teamsExpanded}
							class="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1 text-muted-foreground transition-colors duration-state-change hover:text-foreground lg:size-9 lg:justify-center lg:px-0"
						>
							<span class="type-label-md uppercase tracking-wide lg:hidden">Tim</span>
							<Icon icon="material-symbols:groups-outline" class="size-4" aria-hidden="true" />
						</button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="right" sideOffset={8}><span>Tim</span></Tooltip.Content>
			</Tooltip.Root>

			{#if teamsExpanded}
				<div class="flex flex-col gap-0.5 lg:items-center">
					{#if teams.length === 0}
						<p class="type-body-sm px-2.5 py-1.5 text-muted-foreground lg:hidden">Belum ada tim.</p>
					{:else}
						{#each teams as team (team.id)}
							{@const active = isScopeActive({ kind: 'team', teamId: team.id })}
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<button
											{...props}
											type="button"
											onclick={() => onSelectScope({ kind: 'team', teamId: team.id })}
											aria-label={`Tim ${team.name}, ${team.activeCount} percakapan`}
											aria-pressed={active}
											class={cn(
												'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-state-change ease-state-change lg:size-9 lg:justify-center lg:p-0',
												active ? 'bg-conversation-active text-foreground' : 'hover:bg-muted'
											)}
										>
											<span class="flex min-w-0 items-center gap-2 lg:contents">
												<span
													class={cn(
														'flex size-5 shrink-0 items-center justify-center rounded-full',
														toneClass(team.iconTone)
													)}
												>
													<Icon icon={team.icon} class="size-3" aria-hidden="true" />
												</span>
												<span class="type-body-md truncate text-foreground lg:hidden">
													{team.name}
												</span>
											</span>
											<Badge
												variant={active ? 'brand' : 'muted'}
												class="px-1.5 tabular-nums lg:hidden"
											>
												{team.activeCount}
											</Badge>
										</button>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content side="right" sideOffset={8}>
									<span>Tim {team.name} ({team.activeCount})</span>
								</Tooltip.Content>
							</Tooltip.Root>
						{/each}
					{/if}
				</div>
			{/if}
		</div>

		<div class="flex flex-col gap-0.5 border-t border-border pt-1 lg:w-full lg:items-center">
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<button
							{...props}
							type="button"
							onclick={() => (channelsExpanded = !channelsExpanded)}
							aria-label="Channel"
							aria-expanded={channelsExpanded}
							class="flex w-full cursor-pointer items-center justify-between rounded-md px-2 py-1 text-muted-foreground transition-colors duration-state-change hover:text-foreground lg:size-9 lg:justify-center lg:px-0"
						>
							<span class="type-label-md uppercase tracking-wide lg:hidden">Channel</span>
							<Icon icon="material-symbols:language" class="size-4" aria-hidden="true" />
						</button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="right" sideOffset={8}><span>Channel</span></Tooltip.Content>
			</Tooltip.Root>

			{#if channelsExpanded}
				<div class="flex flex-col gap-0.5 lg:items-center">
					{#if channels.length === 0}
						<p class="type-body-sm px-2.5 py-1.5 text-muted-foreground lg:hidden">
							Belum ada akun channel.
						</p>
					{:else}
						{#each channels as channel (channel.id)}
							{@const active = isScopeActive({ kind: 'channel', channelId: channel.id })}
							{@const meta = channelMeta(channel.provider)}
							<Tooltip.Root>
								<Tooltip.Trigger>
									{#snippet child({ props })}
										<button
											{...props}
											type="button"
											onclick={() => onSelectScope({ kind: 'channel', channelId: channel.id })}
											aria-label={`${channel.accountName}, ${channel.identifier}, ${channel.activeCount} percakapan${channel.connected ? '' : ', dijeda'}`}
											aria-pressed={active}
											class={cn(
												'flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2 py-1.5 text-left transition-colors duration-state-change ease-state-change lg:size-9 lg:justify-center lg:p-0',
												active ? 'bg-conversation-active text-foreground' : 'hover:bg-muted'
											)}
										>
											<span class="flex min-w-0 items-center gap-2.5 lg:contents">
												<span
													class={cn(
														'flex size-6 shrink-0 items-center justify-center rounded-full',
														toneClass(meta.tone)
													)}
												>
													<Icon icon={meta.icon} class="size-3.5" aria-hidden="true" />
												</span>
												<span class="flex min-w-0 flex-col lg:hidden">
													<span class="type-label-md truncate text-foreground">
														{channel.accountName}
													</span>
													<span
														class={cn(
															'truncate text-muted-foreground',
															meta.isMono ? 'type-mono-sm' : 'type-label-sm'
														)}
													>
														{channel.identifier}
													</span>
												</span>
											</span>
											<div class="flex shrink-0 items-center gap-1 lg:hidden">
												{#if !channel.connected}
													<span
														title="Channel dijeda"
														class="size-2 rounded-full bg-warning"
														aria-label="Dijeda"
													></span>
												{/if}
												<Badge
													variant={active ? 'brand' : 'muted'}
													class="px-1.5 tabular-nums"
												>
													{channel.activeCount}
												</Badge>
											</div>
										</button>
									{/snippet}
								</Tooltip.Trigger>
								<Tooltip.Content side="right" sideOffset={8}>
									<span>
										{channel.accountName} · {channel.identifier} ({channel.activeCount})
										{channel.connected ? '' : ' · Dijeda'}
									</span>
								</Tooltip.Content>
							</Tooltip.Root>
						{/each}
					{/if}
				</div>
			{/if}
		</div>
	</div>
</aside>
