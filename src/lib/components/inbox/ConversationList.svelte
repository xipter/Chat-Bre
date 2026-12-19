<script lang="ts">
	import Icon from '@iconify/svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { cn } from '#lib/utils.js';
	import { channelBadgeVariant, type Conversation } from '#lib/data/inbox.js';

	export type InboxFilter =
		| 'semua'
		| 'belum-dibaca'
		| 'WhatsApp'
		| 'Instagram'
		| 'Email'
		| 'Facebook'
		| 'Web Chat'
		| 'menunggu'
		| 'selesai';

	interface Props {
		conversations: Conversation[];
		selectedId: string;
		searchQuery?: string;
		activeFilter?: InboxFilter;
		onSelect: (id: string) => void;
		onResetFilter?: () => void;
		class?: string;
	}

	let {
		conversations,
		selectedId,
		searchQuery = $bindable(''),
		activeFilter = $bindable<InboxFilter>('semua'),
		onSelect,
		onResetFilter,
		class: className
	}: Props = $props();

	const filterOptions: { value: InboxFilter; label: string }[] = [
		{ value: 'semua', label: 'Semua Percakapan' },
		{ value: 'belum-dibaca', label: 'Belum Dibaca' },
		{ value: 'WhatsApp', label: 'Kanal: WhatsApp' },
		{ value: 'Instagram', label: 'Kanal: Instagram' },
		{ value: 'Email', label: 'Kanal: Email' },
		{ value: 'Facebook', label: 'Kanal: Facebook' },
		{ value: 'Web Chat', label: 'Kanal: Web Chat' },
		{ value: 'menunggu', label: 'Status: Menunggu' },
		{ value: 'selesai', label: 'Status: Selesai' }
	];

	let hasActiveFilter = $derived(activeFilter !== 'semua');
	let activeFilterLabel = $derived(
		filterOptions.find((option) => option.value === activeFilter)?.label ?? 'Semua Percakapan'
	);
</script>

<section aria-label="Daftar Percakapan" class={cn('flex h-full min-h-0 flex-col', className)}>
	<!-- Search Kotak Masuk & Filter Icon (height aligned with ChatRoom header) -->
	<div class="flex min-h-[57px] shrink-0 items-center gap-gutter-sm border-b border-border">
		<label class="relative flex flex-1 items-center">
			<span class="sr-only">Cari kotak masuk</span>
			<Icon
				icon="material-symbols:search"
				class="pointer-events-none absolute left-3.5 size-[18px] text-muted-foreground"
				aria-hidden="true"
			/>
			<input
				id="inbox-search"
				type="search"
				bind:value={searchQuery}
				placeholder="Cari kotak masuk..."
				class="type-body-md h-11 w-full rounded-full border border-border bg-card py-2.5 pr-4 pl-10 text-foreground placeholder:text-muted-foreground focus:border-primary focus:ring-1 focus:ring-primary"
			/>
		</label>

		<DropdownMenu.Root>
			<DropdownMenu.Trigger
				aria-label={`Filter kotak masuk (${activeFilterLabel})`}
				class="relative inline-flex size-11 shrink-0 cursor-pointer items-center justify-center rounded-full border border-border/70 bg-card text-foreground transition-colors duration-state-change ease-state-change hover:bg-secondary"
			>
				<Icon icon="material-symbols:tune" class="size-[18px]" aria-hidden="true" />
				{#if hasActiveFilter}
					<span
						class="absolute top-1.5 right-1.5 inline-block size-2.5 rounded-full bg-brand ring-2 ring-card"
						aria-hidden="true"
					></span>
				{/if}
			</DropdownMenu.Trigger>

			<DropdownMenu.Content align="end" sideOffset={8} class="w-56 p-1.5">
				<div class="px-2.5 py-1.5">
					<span class="type-label-md text-muted-foreground">Filter Percakapan</span>
				</div>
				<DropdownMenu.Separator />
				<DropdownMenu.RadioGroup bind:value={activeFilter}>
					{#each filterOptions as option (option.value)}
						<DropdownMenu.RadioItem value={option.value} closeOnSelect class="cursor-pointer rounded-md">
							<span class="type-body-md">{option.label}</span>
						</DropdownMenu.RadioItem>
					{/each}
				</DropdownMenu.RadioGroup>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</div>

	<div class="flex min-h-0 flex-1 flex-col gap-gutter-sm pt-gutter-sm">
		{#if hasActiveFilter}
			<div class="flex shrink-0 items-center justify-between gap-2 px-1">
				<Badge variant="brand" class="h-6 px-2.5">
					{activeFilterLabel}
				</Badge>
				<button
					type="button"
					onclick={() => {
						activeFilter = 'semua';
					}}
					class="type-label-sm cursor-pointer text-muted-foreground transition-colors duration-state-change hover:text-foreground"
				>
					Reset filter
				</button>
			</div>
		{/if}

		<!-- Conversation Items -->
		{#if conversations.length === 0}
			<div
				class="flex min-h-0 flex-1 flex-col items-center justify-center gap-gutter-md overflow-y-auto rounded-lg border border-border bg-muted p-gutter-xl text-center"
			>
				<span
					class="flex size-11 items-center justify-center rounded-full border border-border bg-card text-muted-foreground"
				>
					<Icon icon="material-symbols:inbox-outline" class="size-5" aria-hidden="true" />
				</span>
				<div class="flex flex-col gap-1">
					<p class="type-title-md text-foreground">Percakapan tidak ditemukan</p>
					<p class="type-body-sm text-muted-foreground">
						Coba ubah kata kunci pencarian atau reset filter aktif.
					</p>
				</div>
				{#if onResetFilter}
					<Button variant="secondary" size="sm" onclick={onResetFilter}>Tampilkan Semua</Button>
				{/if}
			</div>
		{:else}
			<div class="flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto pr-1">
				{#each conversations as chat (chat.id)}
					{@const isSelected = chat.id === selectedId}
					{@const channelVariant = channelBadgeVariant(chat.channel)}
					<button
						type="button"
						onclick={() => onSelect(chat.id)}
						aria-pressed={isSelected}
						class={cn(
							'group flex w-full cursor-pointer items-start gap-2 rounded-lg p-2 text-left transition-colors duration-state-change ease-state-change',
							isSelected
								? 'bg-conversation-active'
								: 'bg-transparent hover:bg-surface-bright/55'
						)}
					>
						<div class="relative shrink-0">
							<Avatar.Root class="size-9">
								{#if chat.avatarUrl}
									<Avatar.Image src={chat.avatarUrl} alt={chat.name} />
								{/if}
								<Avatar.Fallback
									class={cn(
										'type-label-md transition-colors duration-state-change',
										isSelected &&
											'bg-conversation-active-avatar text-conversation-active-avatar-foreground'
									)}
								>
									{chat.initials}
								</Avatar.Fallback>
							</Avatar.Root>
							{#if chat.online}
								<span
									aria-label="Online"
									class={cn(
										'absolute right-0 bottom-0 size-2.5 rounded-full bg-success ring-2 transition-colors duration-state-change',
										isSelected ? 'ring-conversation-active' : 'ring-surface'
									)}
								></span>
							{/if}
						</div>

						<div class="flex min-w-0 flex-1 flex-col gap-0.5">
							<div class="flex items-center justify-between gap-2">
								<span class="type-title-md truncate text-foreground">{chat.name}</span>
								<span class="type-mono-sm shrink-0 text-muted-foreground">{chat.lastTime}</span>
							</div>

							<p class="type-body-sm truncate text-muted-foreground">
								{chat.lastMessage}
							</p>

							<div class="flex items-center justify-between gap-2 pt-0.5">
								<Badge
									variant={channelVariant}
									class={cn(
										'max-w-[155px] truncate',
										isSelected &&
											channelVariant === 'brand' &&
											'bg-conversation-active-avatar text-conversation-active-avatar-foreground'
									)}
								>
									<span class="truncate">{chat.channelAccountName || chat.channel}</span>
								</Badge>

								<div class="flex shrink-0 items-center gap-1">
									{#if (chat.unreadMentionCount ?? 0) > 0}
										<Badge variant="brand" class="px-1.5" title="Anda disebutkan">
											@{chat.unreadMentionCount}
										</Badge>
									{/if}

									{#if chat.unreadCount > 0}
										<Badge
											variant="brand"
											class={cn(
												'px-1.5 tabular-nums',
												isSelected &&
													'bg-conversation-active-avatar text-conversation-active-avatar-foreground'
											)}
										>
											{chat.unreadCount}
										</Badge>
									{:else if chat.status === 'menunggu'}
										<Badge variant="warning">Menunggu</Badge>
									{:else if chat.status === 'selesai'}
										<span class="type-label-sm text-muted-foreground">Selesai</span>
									{/if}
								</div>
							</div>
						</div>
					</button>
				{/each}
			</div>
		{/if}
	</div>
</section>
