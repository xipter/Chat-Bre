<script lang="ts">
	import Icon from '@iconify/svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { cn } from '#lib/utils.js';
	import {
		DUMMY_AGENTS,
		DUMMY_QUICK_TEMPLATES,
		type Conversation,
		type ConversationTeamFilterItem,
		type InboxAgent,
		type QuickTemplate
	} from '#lib/data/inbox.js';

	interface Props {
		conversation: Conversation | undefined;
		agents?: InboxAgent[];
		teams?: ConversationTeamFilterItem[];
		templates?: QuickTemplate[];
		class?: string;
	}

	let {
		conversation,
		agents = DUMMY_AGENTS,
		teams = [],
		templates = DUMMY_QUICK_TEMPLATES,
		class: className
	}: Props = $props();

	let assignedAgent = $derived(
		conversation
			? agents.find(
					(agent) =>
						agent.id === conversation.assignedAgentId || agent.name === conversation.assignee
				)
			: undefined
	);
	let assignedTeam = $derived(
		conversation?.assignedTeamName ??
			teams.find((team) => team.id === conversation?.assignedTeamId)?.name
	);
</script>

<aside
	aria-label="Detail percakapan"
	class={cn(
		'h-full min-h-0 flex-col overflow-y-auto rounded-lg border border-border bg-card',
		className
	)}
>
	<div class="flex min-h-[57px] shrink-0 items-center gap-2 border-b border-border px-gutter-lg">
		<Icon icon="material-symbols:contact-page-outline" class="size-[18px] text-brand" aria-hidden="true" />
		<h2 class="type-title-md text-foreground">Detail Kontak</h2>
	</div>

	{#if conversation}
		<div class="flex flex-col gap-gutter-md p-gutter-sm">
			<section aria-labelledby="contact-heading" class="flex min-w-0 flex-col gap-2">
				<div class="flex min-w-0 flex-col gap-1">
					<h3 id="contact-heading" class="type-title-md truncate text-foreground">
						{conversation.name}
					</h3>
					<Badge variant={conversation.online ? 'success' : 'muted'} class="w-fit">
						{conversation.online ? 'Online' : 'Offline'}
					</Badge>
				</div>

				<div class="flex min-w-0 items-start gap-2 text-muted-foreground">
					<Icon
						icon="material-symbols:phone-iphone-outline"
						class="mt-0.5 size-4 shrink-0"
						aria-hidden="true"
					/>
					<span class="type-body-sm min-w-0 break-all text-foreground">{conversation.phone}</span>
				</div>
				<div class="flex min-w-0 items-start gap-2 text-muted-foreground">
					<Icon icon="material-symbols:mail-outline" class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
					<div class="flex min-w-0 flex-col">
						<span class="type-body-sm break-all text-foreground">pelanggan@example.com</span>
						<span class="type-label-sm">Email contoh</span>
					</div>
				</div>
				<div class="flex min-w-0 items-start gap-2 text-muted-foreground">
					<Icon
						icon="material-symbols:forum-outline"
						class="mt-0.5 size-4 shrink-0"
						aria-hidden="true"
					/>
					<span class="type-body-sm min-w-0 break-words text-foreground">
						{conversation.channelAccountName || conversation.channel}
					</span>
				</div>
			</section>

			<section aria-labelledby="assignment-heading" class="flex flex-col gap-2 border-t border-border pt-gutter-sm">
				<h3 id="assignment-heading" class="type-label-md text-muted-foreground">Penugasan</h3>
				<div class="flex items-start gap-2">
					<Icon icon="material-symbols:person-outline" class="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
					<div class="flex min-w-0 flex-col">
						<span class="type-label-sm text-muted-foreground">Agen</span>
						<span class="type-body-sm break-words text-foreground">
							{assignedAgent?.name ?? conversation.assignee ?? 'Belum ditugaskan'}
						</span>
						{#if assignedAgent}
							<span class="type-label-sm text-muted-foreground">{assignedAgent.role}</span>
						{/if}
					</div>
				</div>
				<div class="flex items-start gap-2">
					<Icon icon="material-symbols:groups-outline" class="mt-0.5 size-4 shrink-0 text-brand" aria-hidden="true" />
					<div class="flex min-w-0 flex-col">
						<span class="type-label-sm text-muted-foreground">Tim</span>
						<span class="type-body-sm break-words text-foreground">
							{assignedTeam ?? 'Belum ditentukan'}
						</span>
					</div>
				</div>
			</section>

			<section aria-labelledby="macros-heading" class="flex flex-col gap-1.5 border-t border-border pt-gutter-sm">
				<div class="flex items-center gap-2">
					<Icon
						icon="material-symbols:quick-phrases-outline"
						class="size-4 shrink-0 text-brand"
						aria-hidden="true"
					/>
					<h3 id="macros-heading" class="type-label-md text-muted-foreground">Macro yang tersedia</h3>
				</div>
				<p class="type-label-sm text-muted-foreground">Contoh balasan cepat</p>
				{#each templates.slice(0, 3) as template (template.id)}
					<div class="flex min-w-0 flex-col gap-0.5 rounded-md border border-border bg-muted px-2.5 py-1.5">
						<div class="flex min-w-0 items-center justify-between gap-2">
							<span class="type-label-md min-w-0 truncate text-foreground">{template.label}</span>
							<code class="type-mono-sm shrink-0 text-brand">{template.shortcut}</code>
						</div>
						<span class="type-label-sm line-clamp-2 text-muted-foreground">{template.text}</span>
					</div>
				{:else}
					<p class="type-body-sm text-muted-foreground">Belum ada contoh macro.</p>
				{/each}
			</section>
		</div>
	{/if}
</aside>
