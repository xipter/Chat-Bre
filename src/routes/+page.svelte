<script lang="ts">
	import {
		ChatRoom,
		ConversationList,
		type InboxFilter
	} from '#lib/components/inbox/index.js';
	import { DUMMY_CONVERSATIONS, type Conversation } from '#lib/data/inbox.js';
	import { DUMMY_CURRENT_USER } from '#lib/data/shell.js';
	import { cn } from '#lib/utils.js';

	let conversations = $state<Conversation[]>(structuredClone(DUMMY_CONVERSATIONS));
	let selectedId = $state<string>(DUMMY_CONVERSATIONS[0].id);
	let searchQuery = $state('');
	let activeFilter = $state<InboxFilter>('semua');
	let mobileView = $state<'list' | 'chat'>('list');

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

	function handleSelectConversation(id: string) {
		selectedId = id;
		mobileView = 'chat';
		const target = conversations.find((chat) => chat.id === id);
		if (target && target.unreadCount > 0) {
			target.unreadCount = 0;
		}
	}

	function handleSendMessage(text: string) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		const time = formatCurrentTime();
		target.messages.push({
			id: `${target.id}-${Date.now()}`,
			sender: 'agent',
			text,
			time,
			read: true,
			agent: {
				name: DUMMY_CURRENT_USER.name,
				initials: DUMMY_CURRENT_USER.initials,
				avatarUrl: DUMMY_CURRENT_USER.avatarUrl
			}
		});
		target.lastMessage = text;
		target.lastTime = time;
		target.unreadCount = 0;
		if (target.status === 'menunggu') {
			target.status = 'aktif';
		}
	}

	function handleToggleResolve() {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;

		target.status = target.status === 'selesai' ? 'aktif' : 'selesai';
		if (target.status === 'selesai') {
			target.unreadCount = 0;
		}
	}

	function handleReassign(agentName: string) {
		const target = conversations.find((chat) => chat.id === selectedId);
		if (!target) return;
		target.assignee = agentName;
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
			onSendMessage={handleSendMessage}
			onToggleResolve={handleToggleResolve}
			onReassign={handleReassign}
			onBack={() => {
				mobileView = 'list';
			}}
			class={cn('lg:flex', mobileView === 'list' ? 'hidden' : 'flex')}
		/>
	{/if}
</div>
