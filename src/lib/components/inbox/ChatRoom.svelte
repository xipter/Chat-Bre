<script lang="ts">
	import { tick } from 'svelte';
	import Icon from '@iconify/svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import {
		DUMMY_AGENTS,
		DUMMY_QUICK_TEMPLATES,
		channelBadgeVariant,
		type Conversation,
		type ConversationTeamFilterItem,
		type InboxAgent,
		type MessageAgent,
		type QuickTemplate
	} from '#lib/data/inbox.js';
	import { DUMMY_CURRENT_USER } from '#lib/data/shell.js';

	export interface SendMessageOptions {
		isInternal?: boolean;
		mentionedUserIds?: string[];
	}

	export type ReassignTarget =
		| { mode: 'agent'; agentId: string; agentName: string }
		| { mode: 'team'; teamId: string; teamName: string }
		| { mode: 'unassign' };

	interface Props {
		conversation: Conversation;
		agents?: InboxAgent[];
		teams?: ConversationTeamFilterItem[];
		templates?: QuickTemplate[];
		currentUser?: MessageAgent;
		onSendMessage: (text: string, options?: SendMessageOptions) => void;
		onToggleResolve: () => void;
		onReassign: (target: ReassignTarget) => void;
		onBack?: () => void;
		showContactDetails?: boolean;
		onToggleContactDetails?: () => void;
		class?: string;
	}

	let {
		conversation,
		agents = DUMMY_AGENTS,
		teams = [],
		templates = DUMMY_QUICK_TEMPLATES,
		currentUser = {
			name: DUMMY_CURRENT_USER.name,
			initials: DUMMY_CURRENT_USER.initials,
			avatarUrl: DUMMY_CURRENT_USER.avatarUrl
		},
		onSendMessage,
		onToggleResolve,
		onReassign,
		onBack,
		showContactDetails,
		onToggleContactDetails,
		class: className
	}: Props = $props();

	let draft = $state('');
	let isInternalMode = $state(false);
	let mentionedUserIds = $state<string[]>([]);
	let showMentionMenu = $state(false);
	let mentionFilter = $state('');
	let composerInput = $state<HTMLInputElement | null>(null);
	let messagesContainer = $state<HTMLDivElement | null>(null);

	let isResolved = $derived(conversation.status === 'selesai');

	let filteredMentionAgents = $derived.by(() => {
		const q = mentionFilter.trim().toLowerCase();
		if (!q) return agents;
		return agents.filter(
			(a) => a.name.toLowerCase().includes(q) || a.role.toLowerCase().includes(q)
		);
	});

	async function scrollToBottom() {
		await tick();
		if (messagesContainer) {
			messagesContainer.scrollTop = messagesContainer.scrollHeight;
		}
	}

	$effect(() => {
		const _chatId = conversation.id;
		const _messageCount = conversation.messages.length;
		void _chatId;
		void _messageCount;
		void scrollToBottom();
	});

	function applyTemplate(text: string) {
		draft = text;
		composerInput?.focus();
	}

	function handleDraftInput() {
		if (!isInternalMode) {
			showMentionMenu = false;
			return;
		}
		const match = draft.match(/@([^\s@]*)$/);
		if (match) {
			mentionFilter = match[1] ?? '';
			showMentionMenu = true;
		} else {
			showMentionMenu = false;
		}
	}

	function insertMention(agent: InboxAgent) {
		const mentionText = `@${agent.name} `;
		if (/@([^\s@]*)$/.test(draft)) {
			draft = draft.replace(/@([^\s@]*)$/, mentionText);
		} else {
			draft = draft ? `${draft.trimEnd()} ${mentionText}` : mentionText;
		}
		if (!mentionedUserIds.includes(agent.id)) {
			mentionedUserIds = [...mentionedUserIds, agent.id];
		}
		showMentionMenu = false;
		mentionFilter = '';
		composerInput?.focus();
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = draft.trim();
		if (!trimmed) return;
		onSendMessage(trimmed, {
			isInternal: isInternalMode,
			mentionedUserIds: isInternalMode ? mentionedUserIds : []
		});
		draft = '';
		mentionedUserIds = [];
		showMentionMenu = false;
	}
</script>

<section
	aria-label="Ruang Obrolan Aktif"
	class={cn(
		'flex h-full min-h-0 flex-col overflow-hidden rounded-lg border border-border bg-card',
		className
	)}
>
	<!-- Chat Room Header (height aligned with ConversationList search divider) -->
	<div
		class="flex min-h-[57px] shrink-0 flex-wrap items-center justify-between gap-gutter-sm border-b border-border px-gutter-lg py-1.5"
	>
		<div class="flex min-w-0 items-center gap-gutter-sm">
			{#if onBack}
				<Button
					variant="outline"
					size="icon"
					onclick={onBack}
					aria-label="Kembali ke daftar percakapan"
					class="lg:hidden"
				>
					<Icon icon="material-symbols:arrow-back" class="size-[18px]" aria-hidden="true" />
				</Button>
			{/if}

			<div class="relative shrink-0">
				<Avatar.Root class="size-10">
					{#if conversation.avatarUrl}
						<Avatar.Image src={conversation.avatarUrl} alt={conversation.name} />
					{/if}
					<Avatar.Fallback class="type-label-lg">{conversation.initials}</Avatar.Fallback>
				</Avatar.Root>
				{#if conversation.online}
					<span
						aria-label="Online"
						class="absolute right-0 bottom-0 size-3 rounded-full bg-success ring-2 ring-card"
					></span>
				{/if}
			</div>

			<div class="flex min-w-0 flex-col">
				<div class="flex flex-wrap items-center gap-1.5">
					<h2 class="type-title-lg text-foreground">{conversation.name}</h2>
					<Badge variant={channelBadgeVariant(conversation.channel)}>
						{conversation.channelAccountName || conversation.channel}
					</Badge>
					{#if isResolved}
						<Badge variant="success">Selesai</Badge>
					{:else if conversation.status === 'menunggu'}
						<Badge variant="warning">Menunggu</Badge>
					{/if}
				</div>
				<div class="type-body-sm flex min-w-0 items-center gap-1 truncate text-muted-foreground tabular-nums">
					<span>{conversation.phone}</span>
					{#if conversation.assignedTeamName}
						<span aria-hidden="true">•</span>
						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<button
										type="button"
										{...props}
										aria-label={`Tim ${conversation.assignedTeamName}`}
										title={`Tim ${conversation.assignedTeamName}`}
										class="inline-flex size-4 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-muted-foreground"
									>
										<Icon
											icon="material-symbols:groups-outline"
											class="size-3.5"
											aria-hidden="true"
										/>
									</button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="bottom" sideOffset={6}>
								<span>Tim {conversation.assignedTeamName}</span>
							</Tooltip.Content>
						</Tooltip.Root>
					{/if}
					<span aria-hidden="true">•</span>
					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<button
									type="button"
									{...props}
									aria-label={`Ditugaskan ke ${conversation.assignee}`}
									title={`Ditugaskan ke ${conversation.assignee}`}
									class="inline-flex size-4 shrink-0 items-center justify-center rounded-full border-0 bg-transparent p-0 text-muted-foreground"
								>
									<Icon
										icon="material-symbols:person-outline"
										class="size-3.5"
										aria-hidden="true"
									/>
								</button>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="bottom" sideOffset={6}>
							<span>Ditugaskan ke {conversation.assignee}</span>
						</Tooltip.Content>
					</Tooltip.Root>
				</div>
			</div>
		</div>

		<div class="flex items-center gap-gutter-sm">
			{#if onToggleContactDetails}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								variant="outline"
								size="icon"
								onclick={onToggleContactDetails}
								aria-label={showContactDetails
									? 'Sembunyikan detail kontak'
									: 'Tampilkan detail kontak'}
								aria-expanded={showContactDetails}
								aria-pressed={showContactDetails}
								title={showContactDetails
									? 'Sembunyikan detail kontak'
									: 'Tampilkan detail kontak'}
								class={cn(
									'hidden xl:inline-flex',
									showContactDetails && 'bg-brand-container text-brand-container-foreground'
								)}
							>
								<Icon
									icon="material-symbols:contact-page-outline"
									class="size-[18px]"
									aria-hidden="true"
								/>
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6}>
						<span>
							{showContactDetails ? 'Sembunyikan detail kontak' : 'Tampilkan detail kontak'}
						</span>
					</Tooltip.Content>
				</Tooltip.Root>
			{/if}

			<!-- Alihkan (Assign Agent / Team Dropdown) -->
			<Tooltip.Root>
				<DropdownMenu.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<DropdownMenu.Trigger
								{...props}
								aria-label="Alihkan"
								title="Alihkan"
								class="inline-flex size-9 cursor-pointer items-center justify-center rounded-full border border-border/60 bg-secondary text-secondary-foreground transition-colors duration-state-change ease-state-change hover:bg-accent"
							>
								<Icon
									icon="material-symbols:person-add-outline"
									class="size-[18px]"
									aria-hidden="true"
								/>
							</DropdownMenu.Trigger>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6}>
						<span>Alihkan</span>
					</Tooltip.Content>
					<DropdownMenu.Content
						align="end"
						sideOffset={8}
						class="max-h-80 w-64 overflow-y-auto p-1.5"
					>
						<div class="px-2.5 py-1.5">
							<span class="type-label-md text-muted-foreground">Alihkan ke Agen</span>
						</div>
						<DropdownMenu.Separator />
						<DropdownMenu.Group>
							{#each agents as agent (agent.id)}
								{@const isCurrentAssignee =
									conversation.assignedAgentId
										? conversation.assignedAgentId === agent.id
										: agent.name === conversation.assignee}
								<DropdownMenu.Item
									class="cursor-pointer justify-between rounded-md px-2.5 py-2"
									onSelect={() =>
										onReassign({ mode: 'agent', agentId: agent.id, agentName: agent.name })
									}
								>
									<div class="flex min-w-0 items-center gap-2.5">
										<div class="relative shrink-0">
											<Avatar.Root size="sm" class="size-7">
												<Avatar.Fallback class="type-label-sm">{agent.initials}</Avatar.Fallback>
											</Avatar.Root>
											{#if agent.online}
												<span
													class="absolute right-0 bottom-0 size-2 rounded-full bg-success ring-2 ring-popover"
													aria-hidden="true"
												></span>
											{/if}
										</div>
										<div class="flex min-w-0 flex-col">
											<span class="type-label-md truncate text-foreground">{agent.name}</span>
											<span class="type-label-sm truncate text-muted-foreground">{agent.role}</span>
										</div>
									</div>
									{#if isCurrentAssignee}
										<Icon
											icon="material-symbols:check"
											class="size-4 shrink-0 text-brand"
											aria-hidden="true"
										/>
									{/if}
								</DropdownMenu.Item>
							{/each}
						</DropdownMenu.Group>

						{#if teams.length > 0}
							<DropdownMenu.Separator />
							<div class="px-2.5 py-1.5">
								<span class="type-label-md text-muted-foreground">Alihkan ke Tim</span>
							</div>
							<DropdownMenu.Group>
								{#each teams as team (team.id)}
									{@const isCurrentTeam =
										!conversation.assignedAgentId && conversation.assignedTeamId === team.id}
									<DropdownMenu.Item
										class="cursor-pointer justify-between rounded-md px-2.5 py-2"
										onSelect={() =>
											onReassign({ mode: 'team', teamId: team.id, teamName: team.name })
										}
									>
										<div class="flex min-w-0 items-center gap-2">
											<Icon icon={team.icon} class="size-4 shrink-0 text-brand" aria-hidden="true" />
											<span class="type-label-md truncate text-foreground">{team.name}</span>
										</div>
										{#if isCurrentTeam}
											<Icon
												icon="material-symbols:check"
												class="size-4 shrink-0 text-brand"
												aria-hidden="true"
											/>
										{/if}
									</DropdownMenu.Item>
								{/each}
							</DropdownMenu.Group>
						{/if}

						{#if conversation.assignedAgentId}
							<DropdownMenu.Separator />
							<DropdownMenu.Item
								class="cursor-pointer rounded-md px-2.5 py-2 text-warning"
								onSelect={() => onReassign({ mode: 'unassign' })}
							>
								<Icon icon="material-symbols:person-off-outline" class="size-4" aria-hidden="true" />
								<span class="type-label-md">Lepas Penugasan</span>
							</DropdownMenu.Item>
						{/if}
					</DropdownMenu.Content>
				</DropdownMenu.Root>
			</Tooltip.Root>

			<!-- Tandai Selesai / Buka Kembali -->
			<Tooltip.Root>
				<Tooltip.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							variant={isResolved ? 'outline' : 'default'}
							size="icon"
							onclick={onToggleResolve}
							aria-label={isResolved ? 'Buka Kembali' : 'Tandai Selesai'}
							title={isResolved ? 'Buka Kembali' : 'Tandai Selesai'}
						>
							<Icon
								icon={isResolved
									? 'material-symbols:replay'
									: 'material-symbols:check-circle-outline'}
								class="size-[18px]"
								aria-hidden="true"
							/>
						</Button>
					{/snippet}
				</Tooltip.Trigger>
				<Tooltip.Content side="bottom" sideOffset={6}>
					<span>{isResolved ? 'Buka Kembali' : 'Tandai Selesai'}</span>
				</Tooltip.Content>
			</Tooltip.Root>
		</div>
	</div>

	<!-- Message Thread -->
	<div
		bind:this={messagesContainer}
		class="flex min-h-0 flex-1 flex-col gap-gutter-md overflow-y-auto p-gutter-lg"
	>
		<!-- Date Separator -->
		<div class="flex justify-center">
			<Badge variant="muted" class="h-auto px-3 py-1">{conversation.dateLabel}</Badge>
		</div>

		{#each conversation.messages as message (message.id)}
			{#if message.sender === 'customer'}
				<!-- Incoming Message (without avatar) -->
				<div class="flex max-w-xl flex-col gap-1">
					<div class="rounded-lg rounded-bl-sm border border-border bg-muted px-3 py-2.5">
						<p class="type-body-md text-pretty text-foreground">{message.text}</p>

						{#if message.orderContext}
							<div
								class="mt-2 flex items-center justify-between gap-3 rounded-md border border-border bg-card p-2"
							>
								<div class="flex items-center gap-2">
									<Icon
										icon="material-symbols:inventory-2-outline"
										class="size-5 shrink-0 text-brand"
										aria-hidden="true"
									/>
									<div class="flex flex-col">
										<span class="type-label-md text-foreground">
											{message.orderContext.title}
										</span>
										<span class="type-body-sm text-muted-foreground">
											{message.orderContext.subtitle}
										</span>
									</div>
								</div>
								<Badge variant="brand">{message.orderContext.status}</Badge>
							</div>
						{/if}
					</div>

					<span class="type-mono-sm text-muted-foreground">{message.time}</span>
				</div>
			{:else}
				{@const replyAgent = message.agent ?? currentUser}
				<!-- Outgoing Message / Internal Note -->
				<div class="flex max-w-xl items-end gap-2 self-end">
					<div class="flex flex-col items-end gap-1">
						<div
							class={cn(
								'rounded-lg rounded-br-sm border px-3 py-2.5',
								message.isInternal
									? 'border-warning/35 bg-warning-container/65 text-warning-container-foreground'
									: 'border-bubble-outgoing-border bg-bubble-outgoing text-bubble-outgoing-foreground'
							)}
						>
							{#if message.isInternal}
								<div class="mb-1 flex items-center gap-1.5 opacity-85">
									<Icon icon="material-symbols:lock-outline" class="size-3.5" aria-hidden="true" />
									<span class="type-label-sm">Catatan Internal (tidak terkirim ke pelanggan)</span>
								</div>
							{/if}
							<p class="type-body-md text-pretty">{message.text}</p>
						</div>

						<div class="flex items-center gap-1 text-muted-foreground">
							<span class="type-mono-sm">{message.time}</span>
							{#if message.read && !message.isInternal}
								<Icon
									icon="material-symbols:done-all"
									class="size-3.5 text-brand"
									aria-hidden="true"
								/>
							{/if}
						</div>
					</div>

					<Tooltip.Root>
						<Tooltip.Trigger>
							{#snippet child({ props })}
								<span
									{...props}
									class="mb-5 inline-flex shrink-0 rounded-full"
									aria-label={`Oleh ${replyAgent.name}`}
								>
									<Avatar.Root class="size-7">
										{#if replyAgent.avatarUrl}
											<Avatar.Image src={replyAgent.avatarUrl} alt={replyAgent.name} />
										{/if}
										<Avatar.Fallback class="type-label-sm">{replyAgent.initials}</Avatar.Fallback>
									</Avatar.Root>
								</span>
							{/snippet}
						</Tooltip.Trigger>
						<Tooltip.Content side="left" sideOffset={6}>
							<span>{replyAgent.name}</span>
						</Tooltip.Content>
					</Tooltip.Root>
				</div>
			{/if}
		{/each}
	</div>

	<!-- Message Composer -->
	<div class="relative flex shrink-0 flex-col gap-2 border-t border-border bg-muted p-gutter-sm">
		{#if showMentionMenu && filteredMentionAgents.length > 0}
			<div
				class="absolute bottom-full left-gutter-sm z-20 mb-2 w-72 rounded-lg border border-border bg-popover p-1.5"
			>
				<div class="px-2.5 py-1">
					<span class="type-label-sm text-muted-foreground">Sebutkan Anggota Tim (@)</span>
				</div>
				<div class="flex max-h-48 flex-col gap-0.5 overflow-y-auto">
					{#each filteredMentionAgents as agent (agent.id)}
						<button
							type="button"
							onclick={() => insertMention(agent)}
							class="flex w-full cursor-pointer items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors duration-state-change hover:bg-accent"
						>
							<Avatar.Root size="sm" class="size-6">
								<Avatar.Fallback class="type-label-sm">{agent.initials}</Avatar.Fallback>
							</Avatar.Root>
							<div class="flex min-w-0 flex-col">
								<span class="type-label-md truncate text-foreground">{agent.name}</span>
								<span class="type-label-sm truncate text-muted-foreground">{agent.role}</span>
							</div>
						</button>
					{/each}
				</div>
			</div>
		{/if}

		<!-- Mode Switcher: Balas Pelanggan vs Catatan Internal -->
		<div class="flex items-center justify-between gap-2 px-1">
			<div class="inline-flex items-center gap-1 rounded-full bg-secondary p-0.5">
				<button
					type="button"
					onclick={() => {
						isInternalMode = false;
						showMentionMenu = false;
					}}
					class={cn(
						'type-label-sm cursor-pointer rounded-full px-3 py-1 transition-colors duration-state-change',
						!isInternalMode
							? 'bg-card text-foreground'
							: 'text-muted-foreground hover:text-foreground'
					)}
				>
					Balas Pelanggan
				</button>
				<button
					type="button"
					onclick={() => {
						isInternalMode = true;
						composerInput?.focus();
					}}
					class={cn(
						'type-label-sm inline-flex cursor-pointer items-center gap-1 rounded-full px-3 py-1 transition-colors duration-state-change',
						isInternalMode
							? 'bg-warning-container text-warning-container-foreground'
							: 'text-muted-foreground hover:text-foreground'
					)}
				>
					<Icon icon="material-symbols:lock-outline" class="size-3.5" aria-hidden="true" />
					Catatan Internal
				</button>
			</div>

			{#if isInternalMode}
				<button
					type="button"
					onclick={() => {
						showMentionMenu = !showMentionMenu;
						mentionFilter = '';
						composerInput?.focus();
					}}
					class="type-label-sm inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-brand transition-colors duration-state-change hover:bg-brand-container"
				>
					<Icon icon="material-symbols:alternate-email" class="size-3.5" aria-hidden="true" />
					Sebutkan Rekan
				</button>
			{/if}
		</div>

		<!-- Input Row -->
		<form
			onsubmit={handleSubmit}
			class={cn(
				'flex items-center gap-gutter-sm rounded-full border p-1.5 transition-colors duration-state-change focus-within:border-primary',
				isInternalMode
					? 'border-warning/45 bg-warning-container/35'
					: 'border-border bg-card'
			)}
		>
			<Button variant="ghost" size="icon" aria-label="Lampirkan file" title="Lampirkan file">
				<Icon icon="material-symbols:attach-file" class="size-[18px]" aria-hidden="true" />
			</Button>

			<!-- Template Picker Dropdown -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					aria-label="Sisipkan template pesan"
					title="Sisipkan template pesan"
					class="inline-flex size-9 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
				>
					<Icon
						icon="material-symbols:quick-phrases-outline"
						class="size-[18px]"
						aria-hidden="true"
					/>
				</DropdownMenu.Trigger>

				<DropdownMenu.Content side="top" align="start" sideOffset={8} class="w-80 p-1.5">
					<div class="px-2.5 py-1.5">
						<span class="type-label-md text-muted-foreground">Sisipkan Template Pesan</span>
					</div>
					<DropdownMenu.Separator />
					<DropdownMenu.Group class="flex flex-col gap-0.5 py-0.5">
						{#each templates as tpl (tpl.id)}
							<DropdownMenu.Item
								class="flex cursor-pointer flex-col items-stretch gap-1 rounded-md px-2.5 py-2"
								onSelect={() => applyTemplate(tpl.text)}
							>
								<div class="flex items-center justify-between gap-2">
									<span class="type-label-md text-foreground">{tpl.label}</span>
									<span
										class="type-mono-sm rounded-full bg-secondary px-2 py-0.5 text-foreground"
									>
										{tpl.shortcut}
									</span>
								</div>
								<p class="type-body-sm truncate text-muted-foreground">{tpl.text}</p>
							</DropdownMenu.Item>
						{/each}
					</DropdownMenu.Group>
				</DropdownMenu.Content>
			</DropdownMenu.Root>

			<label class="flex flex-1 items-center">
				<span class="sr-only">Tulis balasan</span>
				<input
					bind:this={composerInput}
					bind:value={draft}
					oninput={handleDraftInput}
					type="text"
					placeholder={isInternalMode
						? 'Tulis catatan internal... ketik @ untuk menyebut rekan tim'
						: `Tulis balasan untuk ${conversation.name}...`}
					class="type-body-md w-full border-0 bg-transparent px-1 text-foreground placeholder:text-muted-foreground focus:ring-0"
				/>
			</label>

			<Button type="submit" disabled={!draft.trim()} class="type-label-lg h-10 px-5">
				<span>{isInternalMode ? 'Simpan Catatan' : 'Kirim'}</span>
				<Icon
					icon={isInternalMode ? 'material-symbols:lock-outline' : 'material-symbols:send-outline'}
					data-icon="inline-end"
					aria-hidden="true"
				/>
			</Button>
		</form>
	</div>
</section>
