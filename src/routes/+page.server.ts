import { fail } from '@sveltejs/kit';
import type {
	ChatMessage,
	Conversation,
	InboxAgent,
	MessageAgent,
	OrderContextCard,
	QuickTemplate
} from '#lib/data/inbox.js';
import {
	dbChannelToUi,
	dbStatusToUi,
	formatDateLabel,
	formatInboxTime,
	formatTimeHm,
	requireWorkspaceContext
} from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

function parseOrderContext(raw: unknown): OrderContextCard | undefined {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return undefined;
	const obj = raw as Record<string, unknown>;
	if (
		typeof obj.title === 'string' &&
		typeof obj.subtitle === 'string' &&
		typeof obj.status === 'string'
	) {
		return {
			title: obj.title,
			subtitle: obj.subtitle,
			status: obj.status
		};
	}
	return undefined;
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const ctx = await requireWorkspaceContext(locals);
	const tz = ctx.workspace.timezone || 'Asia/Jakarta';

	const [convRes, contactRes, msgRes, memberRes, profileRes, templateRes] = await Promise.all([
		locals.supabase
			.from('conversations')
			.select('*')
			.eq('workspace_id', ctx.workspaceId)
			.order('last_message_at', { ascending: false }),
		locals.supabase.from('contacts').select('*').eq('workspace_id', ctx.workspaceId),
		locals.supabase
			.from('messages')
			.select('*')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('workspace_members')
			.select('user_id, role, job_title')
			.eq('workspace_id', ctx.workspaceId),
		locals.supabase.from('profiles').select('id, full_name, initials, avatar_url, presence_status'),
		locals.supabase
			.from('message_templates')
			.select('id, shortcut, title, body, is_featured')
			.eq('workspace_id', ctx.workspaceId)
			.order('is_featured', { ascending: false })
			.order('usage_count', { ascending: false })
	]);

	const contactsById = new Map((contactRes.data ?? []).map((c) => [c.id, c]));
	const profilesById = new Map((profileRes.data ?? []).map((p) => [p.id, p]));

	const messagesByConversation = new Map<number, ChatMessage[]>();
	for (const msg of msgRes.data ?? []) {
		const agentProfile = msg.sender_agent_id ? profilesById.get(msg.sender_agent_id) : undefined;
		const mapped: ChatMessage = {
			id: String(msg.id),
			sender: msg.sender_type === 'agent' ? 'agent' : 'customer',
			text: msg.body,
			time: formatTimeHm(msg.created_at, tz),
			read: msg.is_read,
			agent: agentProfile
				? {
						name: agentProfile.full_name,
						initials: agentProfile.initials,
						avatarUrl: agentProfile.avatar_url ?? undefined
					}
				: undefined,
			orderContext: parseOrderContext(msg.order_context)
		};

		const list = messagesByConversation.get(msg.conversation_id) ?? [];
		list.push(mapped);
		messagesByConversation.set(msg.conversation_id, list);
	}

	const conversations: Conversation[] = (convRes.data ?? []).map((conv) => {
		const contact = contactsById.get(conv.contact_id);
		const assigneeProfile = conv.assigned_agent_id
			? profilesById.get(conv.assigned_agent_id)
			: undefined;

		return {
			id: String(conv.id),
			name: contact?.name ?? 'Pelanggan',
			initials: contact?.initials ?? 'PL',
			avatarUrl: contact?.avatar_url ?? undefined,
			online: contact?.is_online ?? false,
			phone: contact?.phone || contact?.email || '-',
			assignee: assigneeProfile?.full_name ?? 'Belum ditugaskan',
			channel: dbChannelToUi(conv.channel_type),
			status: dbStatusToUi(conv.status),
			unreadCount: conv.unread_count,
			lastMessage: conv.last_message_preview || 'Belum ada pesan',
			lastTime: formatInboxTime(conv.last_message_at, tz),
			dateLabel: formatDateLabel(conv.last_message_at, tz),
			messages: messagesByConversation.get(conv.id) ?? []
		};
	});

	const agents: InboxAgent[] = (memberRes.data ?? [])
		.map((member) => {
			const profile = profilesById.get(member.user_id);
			if (!profile) return null;
			return {
				id: member.user_id,
				name: profile.full_name,
				initials: profile.initials,
				role: member.job_title || member.role,
				online: profile.presence_status === 'online'
			};
		})
		.filter((item): item is InboxAgent => item !== null);

	const templates: QuickTemplate[] = (templateRes.data ?? []).map((tpl) => ({
		id: String(tpl.id),
		shortcut: tpl.shortcut,
		label: tpl.title,
		text: tpl.body,
		featured: tpl.is_featured
	}));

	const currentUser: MessageAgent = {
		name: ctx.profile.full_name,
		initials: ctx.profile.initials,
		avatarUrl: ctx.profile.avatar_url ?? undefined
	};

	// Optional deep-link from /kontak (?contactId=123 or ?conversationId=456)
	let initialSelectedId = conversations[0]?.id ?? '';
	const requestedConvId = url.searchParams.get('conversationId');
	const requestedContactId = Number(url.searchParams.get('contactId'));

	if (requestedConvId && conversations.some((c) => c.id === requestedConvId)) {
		initialSelectedId = requestedConvId;
	} else if (Number.isInteger(requestedContactId) && requestedContactId > 0) {
		const matched = (convRes.data ?? []).find((c) => c.contact_id === requestedContactId);
		if (matched) {
			initialSelectedId = String(matched.id);
		}
	}

	return {
		workspaceId: ctx.workspaceId,
		conversations,
		agents,
		templates,
		currentUser,
		initialSelectedId
	};
};

export const actions: Actions = {
	sendMessage: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const conversationId = Number(formData.get('conversationId'));
		const body = String(formData.get('body') ?? '').trim();

		if (!Number.isInteger(conversationId) || conversationId <= 0 || !body) {
			return fail(400, { errorMessage: 'Pesan tidak valid.' });
		}

		const { error: msgError } = await locals.supabase.from('messages').insert({
			workspace_id: ctx.workspaceId,
			conversation_id: conversationId,
			sender_type: 'agent',
			sender_agent_id: ctx.userId,
			body,
			is_read: true
		});

		if (msgError) {
			return fail(500, { errorMessage: 'Gagal mengirim pesan.' });
		}

		await locals.supabase
			.from('conversations')
			.update({ status: 'active' })
			.eq('id', conversationId)
			.eq('workspace_id', ctx.workspaceId)
			.eq('status', 'pending');

		return { success: true };
	},

	markRead: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const conversationId = Number(formData.get('conversationId'));

		if (!Number.isInteger(conversationId) || conversationId <= 0) {
			return fail(400, { errorMessage: 'ID percakapan tidak valid.' });
		}

		await Promise.all([
			locals.supabase
				.from('conversations')
				.update({ unread_count: 0 })
				.eq('id', conversationId)
				.eq('workspace_id', ctx.workspaceId),
			locals.supabase
				.from('messages')
				.update({ is_read: true })
				.eq('conversation_id', conversationId)
				.eq('workspace_id', ctx.workspaceId)
				.eq('is_read', false)
		]);

		return { success: true };
	},

	toggleResolve: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const conversationId = Number(formData.get('conversationId'));
		const nextStatus = String(formData.get('nextStatus') ?? '') === 'selesai' ? 'resolved' : 'active';

		if (!Number.isInteger(conversationId) || conversationId <= 0) {
			return fail(400, { errorMessage: 'ID percakapan tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('conversations')
			.update({
				status: nextStatus,
				unread_count: nextStatus === 'resolved' ? 0 : undefined,
				resolved_at: nextStatus === 'resolved' ? new Date().toISOString() : null
			})
			.eq('id', conversationId)
			.eq('workspace_id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal memperbarui status percakapan.' });
		}

		return { success: true };
	},

	reassign: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const conversationId = Number(formData.get('conversationId'));
		const agentId = String(formData.get('agentId') ?? '').trim();

		if (!Number.isInteger(conversationId) || conversationId <= 0 || !agentId) {
			return fail(400, { errorMessage: 'Data pengalihan agen tidak valid.' });
		}

		const { error } = await locals.supabase
			.from('conversations')
			.update({ assigned_agent_id: agentId })
			.eq('id', conversationId)
			.eq('workspace_id', ctx.workspaceId);

		if (error) {
			return fail(500, { errorMessage: 'Gagal mengalihkan percakapan.' });
		}

		return { success: true };
	}
};
