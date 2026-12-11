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
		type InboxAgent,
		type MessageAgent,
		type QuickTemplate
	} from '#lib/data/inbox.js';
	import { DUMMY_CURRENT_USER } from '#lib/data/shell.js';

	interface Props {
		conversation: Conversation;
		agents?: InboxAgent[];
		templates?: QuickTemplate[];
		currentUser?: MessageAgent;
		onSendMessage: (text: string) => void;
		onToggleResolve: () => void;
		onReassign: (agentName: string) => void;
		onBack?: () => void;
		class?: string;
	}

	let {
		conversation,
		agents = DUMMY_AGENTS,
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
		class: className
	}: Props = $props();

	let draft = $state('');
	let composerInput = $state<HTMLInputElement | null>(null);
	let messagesContainer = $state<HTMLDivElement | null>(null);

	let isResolved = $derived(conversation.status === 'selesai');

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

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const trimmed = draft.trim();
		if (!trimmed) return;
		onSendMessage(trimmed);
		draft = '';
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
		class="flex min-h-[63px] shrink-0 flex-wrap items-center justify-between gap-gutter-md border-b border-border px-gutter-lg py-2"
	>
		<div class="flex min-w-0 items-center gap-gutter-md">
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
				<Avatar.Root class="size-11">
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

			<div class="flex flex-col">
				<div class="flex flex-wrap items-center gap-2">
					<h2 class="type-title-lg text-foreground">{conversation.name}</h2>
					<Badge variant={channelBadgeVariant(conversation.channel)}>
						{conversation.channel}
					</Badge>
					{#if isResolved}
						<Badge variant="success">Selesai</Badge>
					{:else if conversation.status === 'menunggu'}
						<Badge variant="warning">Menunggu</Badge>
					{/if}
				</div>
				<span class="type-body-sm text-muted-foreground tabular-nums">
					{conversation.phone} • Ditugaskan ke {conversation.assignee}
				</span>
			</div>
		</div>

		<div class="flex items-center gap-gutter-sm">
			<!-- Alihkan (Assign Agent Dropdown) -->
			<DropdownMenu.Root>
				<DropdownMenu.Trigger
					class="type-label-md inline-flex h-10 cursor-pointer items-center justify-center gap-gutter-sm rounded-full border border-border/60 bg-secondary px-4 text-secondary-foreground transition-colors duration-state-change ease-state-change hover:bg-accent"
				>
					<Icon icon="material-symbols:person-add-outline" class="size-[16px]" aria-hidden="true" />
					<span>Alihkan</span>
				</DropdownMenu.Trigger>

				<DropdownMenu.Content align="end" sideOffset={8} class="w-64 p-1.5">
					<div class="px-2.5 py-1.5">
						<span class="type-label-md text-muted-foreground">Alihkan Percakapan ke Agen</span>
					</div>
					<DropdownMenu.Separator />
					<DropdownMenu.Group>
						{#each agents as agent (agent.id)}
							{@const isCurrentAssignee = agent.name === conversation.assignee}
							<DropdownMenu.Item
								class="cursor-pointer justify-between rounded-md px-2.5 py-2"
								onSelect={() => onReassign(agent.name)}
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
				</DropdownMenu.Content>
			</DropdownMenu.Root>

			<!-- Tandai Selesai / Buka Kembali -->
			<Button
				variant={isResolved ? 'outline' : 'default'}
				onclick={onToggleResolve}
				class="type-label-lg"
			>
				<Icon
					icon={isResolved
						? 'material-symbols:replay'
						: 'material-symbols:check-circle-outline'}
					data-icon="inline-start"
					aria-hidden="true"
				/>
				{isResolved ? 'Buka Kembali' : 'Tandai Selesai'}
			</Button>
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
				<!-- Outgoing Message (with replying agent avatar) -->
				<div class="flex max-w-xl items-end gap-2 self-end">
					<div class="flex flex-col items-end gap-1">
						<div
							class="rounded-lg rounded-br-sm border border-bubble-outgoing-border bg-bubble-outgoing px-3 py-2.5 text-bubble-outgoing-foreground"
						>
							<p class="type-body-md text-pretty">{message.text}</p>
						</div>

						<div class="flex items-center gap-1 text-muted-foreground">
							<span class="type-mono-sm">{message.time}</span>
							{#if message.read}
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
									aria-label={`Dibalas oleh ${replyAgent.name}`}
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
	<div class="flex shrink-0 flex-col border-t border-border bg-muted p-gutter-sm">
		<!-- Input Row -->
		<form
			onsubmit={handleSubmit}
			class="flex items-center gap-gutter-sm rounded-full border border-border bg-card p-1.5 transition-colors duration-state-change focus-within:border-primary"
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
					type="text"
					placeholder={`Tulis balasan untuk ${conversation.name}...`}
					class="type-body-md w-full border-0 bg-transparent px-1 text-foreground placeholder:text-muted-foreground focus:ring-0"
				/>
			</label>

			<Button type="submit" disabled={!draft.trim()} class="type-label-lg h-10 px-5">
				<span>Kirim</span>
				<Icon
					icon="material-symbols:send-outline"
					data-icon="inline-end"
					aria-hidden="true"
				/>
			</Button>
		</form>
	</div>
</section>
