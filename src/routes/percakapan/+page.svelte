<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Icon from '@iconify/svelte';
	import {
		ChatRoom,
		ConversationList,
		ConversationScopeSidebar,
		ConversationDetailsPanel,
		type InboxFilter,
		type ReassignTarget,
		type SendMessageOptions
	} from '#lib/components/inbox/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		matchesConversationScope,
		type Conversation,
		type ConversationScope
	} from '#lib/data/inbox.js';
	import {
		applyOptimisticReassign,
		applyOptimisticSend,
		postConversationAction
	} from '#lib/utils/conversation-actions.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let conversations = $state<Conversation[]>([]);
	let selectedId = $state<string>('');
	let scope = $state<ConversationScope>({ kind: 'all' });
	let scopeInitialized = $state(false);
	let searchQuery = $state('');
	let activeFilter = $state<InboxFilter>('semua');
	let mobileView = $state<'scope' | 'list' | 'chat'>('list');
	let showContactDetails = $state(false);
	let actionError = $state('');

	$effect(() => {
		conversations = structuredClone(data.conversations);
		if (!scopeInitialized) {
			scope = data.initialScope;
			scopeInitialized = true;
		}
		if (!selectedId || !data.conversations.some((c) => c.id === selectedId)) {
			selectedId = data.initialSelectedId || data.conversations[0]?.id || '';
		}
	});

	onMount(() => {
		const channel = data.supabase
			.channel(`percakapan-workspace-${data.workspaceId}`)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'messages',
					filter: `workspace_id=eq.${data.workspaceId}`
				},
				() => {
					void invalidateAll();
				}
			)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'conversations',
					filter: `workspace_id=eq.${data.workspaceId}`
				},
				() => {
					void invalidateAll();
				}
			)
			.on(
				'postgres_changes',
				{
					event: '*',
					schema: 'public',
					table: 'conversation_mentions',
					filter: `workspace_id=eq.${data.workspaceId}`
				},
				() => {
					void invalidateAll();
				}
			)
			.subscribe();

		return () => {
			void data.supabase.removeChannel(channel);
		};
	});

	let activeScopeTitle = $derived.by(() => {
		const currentScope = scope;
		if (currentScope.kind === 'all') return 'Semua Percakapan';
		if (currentScope.kind === 'mentioned') return 'Disebutkan';
		if (currentScope.kind === 'unassigned') return 'Belum Ditangani';
		if (currentScope.kind === 'team') {
			const teamId = currentScope.teamId;
			const t = data.teams.find((item) => item.id === teamId);
			return t ? `Tim: ${t.name}` : 'Tim';
		}
		if (currentScope.kind === 'channel') {
			const channelId = currentScope.channelId;
			const ch = data.channels.find((item) => item.id === channelId);
			return ch ? ch.accountName : 'Channel';
		}
		return 'Semua Percakapan';
	});

	let filteredConversations = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();

		return conversations.filter((chat) => {
			if (!matchesConversationScope(chat, scope)) return false;
			if (activeFilter === 'belum-dibaca' && chat.unreadCount === 0) return false;
			if (
				(activeFilter === 'WhatsApp' ||
					activeFilter === 'Instagram' ||
					activeFilter === 'Email' ||
					activeFilter === 'Facebook' ||
					activeFilter === 'Web Chat') &&
				chat.channel !== activeFilter
			) {
				return false;
			}
			if (
				(activeFilter === 'menunggu' || activeFilter === 'selesai') &&
				chat.status !== activeFilter
			) {
				return false;
			}

			if (!query) return true;

			return (
				chat.name.toLowerCase().includes(query) ||
				chat.lastMessage.toLowerCase().includes(query) ||
				chat.channel.toLowerCase().includes(query) ||
				(chat.channelAccountName ?? '').toLowerCase().includes(query) ||
				chat.phone.toLowerCase().includes(query)
			);
		});
	});

	let activeConversation = $derived(
		filteredConversations.find((chat) => chat.id === selectedId) ??
			conversations.find((chat) => chat.id === selectedId) ??
			filteredConversations[0] ??
			conversations[0]
	);

	async function runAction(action: string, payload: Record<string, string>) {
		actionError = '';
		const res = await postConversationAction(action, payload);
		if (!res.ok && res.errorMessage) {
			actionError = res.errorMessage;
		}
	}

	function handleSelectScope(nextScope: ConversationScope) {
		scope = nextScope;
		mobileView = 'list';
		const firstMatch = conversations.find((c) => matchesConversationScope(c, nextScope));
		if (firstMatch) {
			selectedId = firstMatch.id;
		}
	}

	function handleSelectConversation(id: string) {
		selectedId = id;
		mobileView = 'chat';
		const target = conversations.find((chat) => chat.id === id);
		if (target && (target.unreadCount > 0 || (target.unreadMentionCount ?? 0) > 0)) {
			target.unreadCount = 0;
			target.unreadMentionCount = 0;
			void runAction('markRead', { conversationId: id });
		}
	}

	function handleSendMessage(text: string, options?: SendMessageOptions) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const payload = applyOptimisticSend(target, text, data.currentUser, options);
		void runAction('sendMessage', payload);
	}

	function handleToggleResolve() {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const nextStatus = target.status === 'selesai' ? 'aktif' : 'selesai';
		target.status = nextStatus;
		if (nextStatus === 'selesai') {
			target.unreadCount = 0;
		}

		void runAction('toggleResolve', {
			conversationId: target.id,
			nextStatus
		});
	}

	function handleReassign(reassignTarget: ReassignTarget) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const payload = applyOptimisticReassign(target, reassignTarget);
		void runAction('reassign', payload);
	}

	function handleResetFilter() {
		searchQuery = '';
		activeFilter = 'semua';
		scope = { kind: 'all' };
	}
</script>

<div class="flex h-full min-h-0 flex-1 flex-col gap-gutter-sm">
	{#if actionError}
		<div
			role="alert"
			class="flex shrink-0 items-center justify-between gap-2 rounded-md bg-destructive-container px-gutter-lg py-2 text-destructive-container-foreground"
		>
			<div class="flex items-center gap-2">
				<Icon icon="material-symbols:error-outline" class="size-4 shrink-0" aria-hidden="true" />
				<span class="type-body-sm">{actionError}</span>
			</div>
			<button
				type="button"
				onclick={() => (actionError = '')}
				class="type-label-sm cursor-pointer underline"
			>
				Tutup
			</button>
		</div>
	{/if}

	<!-- Mobile Scope Switcher Bar (< lg) -->
	<div class="flex shrink-0 items-center justify-between gap-2 lg:hidden">
		<Button
			variant={mobileView === 'scope' ? 'default' : 'outline'}
			size="sm"
			onclick={() => (mobileView = mobileView === 'scope' ? 'list' : 'scope')}
		>
			<Icon icon="material-symbols:filter-list" data-icon="inline-start" aria-hidden="true" />
			{activeScopeTitle}
		</Button>
		<span class="type-label-sm text-muted-foreground tabular-nums">
			{filteredConversations.length} percakapan
		</span>
	</div>

	<div
		class={cn(
			'grid min-h-0 min-w-0 flex-1 grid-cols-1 gap-gutter-md lg:grid-cols-[56px_minmax(250px,3.6fr)_minmax(0,8.4fr)]',
			showContactDetails
				? 'xl:grid-cols-[56px_minmax(230px,3fr)_minmax(380px,8fr)_260px]'
				: 'xl:grid-cols-[56px_minmax(230px,3fr)_minmax(380px,8fr)]'
		)}
	>
		<ConversationScopeSidebar
			{scope}
			counts={data.counts}
			teams={data.teams}
			channels={data.channels}
			onSelectScope={handleSelectScope}
			class={cn('min-w-0 lg:flex', mobileView === 'scope' ? 'flex' : 'hidden')}
		/>

		<ConversationList
			conversations={filteredConversations}
			selectedId={activeConversation?.id ?? selectedId}
			bind:searchQuery
			bind:activeFilter
			onSelect={handleSelectConversation}
			onResetFilter={handleResetFilter}
			class={cn('min-w-0 lg:flex', mobileView === 'list' ? 'flex' : 'hidden')}
		/>

		{#if activeConversation}
			<ChatRoom
				conversation={activeConversation}
				agents={data.agents}
				teams={data.teams}
				templates={data.templates}
				currentUser={data.currentUser}
				onSendMessage={handleSendMessage}
				onToggleResolve={handleToggleResolve}
				onReassign={handleReassign}
				{showContactDetails}
				onToggleContactDetails={() => (showContactDetails = !showContactDetails)}
				onBack={() => {
					mobileView = 'list';
				}}
				class={cn('min-w-0 lg:flex', mobileView === 'chat' ? 'flex' : 'hidden')}
			/>
		{:else}
			<div 			class="hidden min-w-0 flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-8 text-center lg:flex">
				<span class="flex size-12 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground">
					<Icon icon="material-symbols:chat-bubble-outline" class="size-6" aria-hidden="true" />
				</span>
				<p class="type-title-md text-foreground">Belum ada percakapan di {activeScopeTitle}</p>
				<p class="type-body-sm max-w-sm text-muted-foreground">
					Pilih kategori, tim, atau akun channel lain di panel sebelah kiri, atau ubah filter pencarian.
				</p>
			</div>
		{/if}

		<ConversationDetailsPanel
			conversation={activeConversation}
			agents={data.agents}
			teams={data.teams}
			templates={data.templates}
			class={cn('hidden min-w-0', showContactDetails && 'xl:flex')}
		/>
	</div>
</div>
