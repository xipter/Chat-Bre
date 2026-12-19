<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Icon from '@iconify/svelte';
	import {
		ChatRoom,
		ConversationList,
		ConversationDetailsPanel,
		type InboxFilter,
		type ReassignTarget,
		type SendMessageOptions
	} from '#lib/components/inbox/index.js';
	import type { Conversation } from '#lib/data/inbox.js';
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
	let searchQuery = $state('');
	let activeFilter = $state<InboxFilter>('semua');
	let mobileView = $state<'list' | 'chat'>('list');
	let showContactDetails = $state(false);

	$effect(() => {
		conversations = structuredClone(data.conversations);
		if (!selectedId || !data.conversations.some((c) => c.id === selectedId)) {
			selectedId = data.initialSelectedId || data.conversations[0]?.id || '';
		}
	});

	onMount(() => {
		const channel = data.supabase
			.channel(`inbox-workspace-${data.workspaceId}`)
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
			.subscribe();

		return () => {
			void data.supabase.removeChannel(channel);
		};
	});

	let filteredConversations = $derived.by(() => {
		const query = searchQuery.trim().toLowerCase();

		return conversations.filter((chat) => {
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
		conversations.find((chat) => chat.id === selectedId) ?? conversations[0]
	);

	function handleSelectConversation(id: string) {
		selectedId = id;
		mobileView = 'chat';
		const target = conversations.find((chat) => chat.id === id);
		if (target && (target.unreadCount > 0 || (target.unreadMentionCount ?? 0) > 0)) {
			target.unreadCount = 0;
			target.unreadMentionCount = 0;
			void postConversationAction('markRead', { conversationId: id });
		}
	}

	function handleSendMessage(text: string, options?: SendMessageOptions) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const payload = applyOptimisticSend(target, text, data.currentUser, options);
		void postConversationAction('sendMessage', payload);
	}

	function handleToggleResolve() {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const nextStatus = target.status === 'selesai' ? 'aktif' : 'selesai';
		target.status = nextStatus;
		if (nextStatus === 'selesai') {
			target.unreadCount = 0;
		}

		void postConversationAction('toggleResolve', {
			conversationId: target.id,
			nextStatus
		});
	}

	function handleReassign(reassignTarget: ReassignTarget) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const payload = applyOptimisticReassign(target, reassignTarget);
		void postConversationAction('reassign', payload);
	}

	function handleResetFilter() {
		searchQuery = '';
		activeFilter = 'semua';
	}
</script>

<div
	class={cn(
		'grid h-full min-h-0 flex-1 grid-cols-1 gap-gutter-md lg:grid-cols-[minmax(260px,4fr)_11fr]',
		showContactDetails
			? 'xl:grid-cols-[minmax(260px,4fr)_11fr_260px]'
			: 'xl:grid-cols-[minmax(260px,4fr)_11fr]'
	)}
>
	<ConversationList
		conversations={filteredConversations}
		{selectedId}
		bind:searchQuery
		bind:activeFilter
		onSelect={handleSelectConversation}
		onResetFilter={handleResetFilter}
		class={cn('lg:flex', mobileView === 'chat' ? 'hidden' : 'flex')}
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
			class={cn('lg:flex', mobileView === 'list' ? 'hidden' : 'flex')}
		/>
	{:else}
		<div class="hidden flex-col items-center justify-center gap-2 rounded-lg border border-border bg-card p-8 text-center lg:flex">
			<span class="flex size-12 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground">
				<Icon icon="material-symbols:inbox-outline" class="size-6" aria-hidden="true" />
			</span>
			<p class="type-title-md text-foreground">Belum ada percakapan</p>
			<p class="type-body-sm max-w-sm text-muted-foreground">
				Percakapan dari WhatsApp, Instagram, Email, Facebook, dan Web Chat akan muncul secara real-time di sini.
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
