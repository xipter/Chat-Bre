<script lang="ts">
	import { onMount } from 'svelte';
	import { invalidateAll } from '$app/navigation';
	import Icon from '@iconify/svelte';
	import {
		ChatRoom,
		ConversationList,
		type InboxFilter
	} from '#lib/components/inbox/index.js';
	import type { Conversation } from '#lib/data/inbox.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let conversations = $state<Conversation[]>([]);
	let selectedId = $state<string>('');
	let searchQuery = $state('');
	let activeFilter = $state<InboxFilter>('semua');
	let mobileView = $state<'list' | 'chat'>('list');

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
				chat.phone.toLowerCase().includes(query)
			);
		});
	});

	let activeConversation = $derived(
		conversations.find((chat) => chat.id === selectedId) ?? conversations[0]
	);

	function formatCurrentTime(): string {
		const now = new Date();
		const hours = String(now.getHours()).padStart(2, '0');
		const minutes = String(now.getMinutes()).padStart(2, '0');
		return `${hours}:${minutes}`;
	}

	async function postAction(action: string, payload: Record<string, string>) {
		const body = new URLSearchParams(payload);
		await fetch(`?/${action}`, {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: body.toString()
		});
		await invalidateAll();
	}

	function handleSelectConversation(id: string) {
		selectedId = id;
		mobileView = 'chat';
		const target = conversations.find((chat) => chat.id === id);
		if (target && target.unreadCount > 0) {
			target.unreadCount = 0;
			void postAction('markRead', { conversationId: id });
		}
	}

	function handleSendMessage(text: string) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const time = formatCurrentTime();
		target.messages.push({
			id: `temp-${Date.now()}`,
			sender: 'agent',
			text,
			time,
			read: true,
			agent: data.currentUser
		});
		target.lastMessage = text;
		target.lastTime = time;
		target.unreadCount = 0;
		if (target.status === 'menunggu') {
			target.status = 'aktif';
		}

		void postAction('sendMessage', {
			conversationId: target.id,
			body: text
		});
	}

	function handleToggleResolve() {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const nextStatus = target.status === 'selesai' ? 'aktif' : 'selesai';
		target.status = nextStatus;
		if (nextStatus === 'selesai') {
			target.unreadCount = 0;
		}

		void postAction('toggleResolve', {
			conversationId: target.id,
			nextStatus
		});
	}

	function handleReassign(agentName: string) {
		const target = conversations.find((chat) => chat.id === selectedId);
		const matchedAgent = data.agents.find((agent) => agent.name === agentName);
		if (!target || !matchedAgent) return;

		target.assignee = matchedAgent.name;
		void postAction('reassign', {
			conversationId: target.id,
			agentId: matchedAgent.id
		});
	}

	function handleResetFilter() {
		searchQuery = '';
		activeFilter = 'semua';
	}
</script>

<div class="grid h-full min-h-0 flex-1 grid-cols-1 gap-gutter-md lg:grid-cols-[minmax(260px,4fr)_11fr]">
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
			templates={data.templates}
			currentUser={data.currentUser}
			onSendMessage={handleSendMessage}
			onToggleResolve={handleToggleResolve}
			onReassign={handleReassign}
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
				Percakapan dari WhatsApp, Instagram, dan Web Chat akan muncul secara real-time di sini.
			</p>
		</div>
	{/if}
</div>
