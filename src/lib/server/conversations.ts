import { fail, type Actions } from '@sveltejs/kit';
import type { Database } from '#lib/types/database.types.js';
import { createAdminClient } from '#lib/server/supabase.js';
import { dispatchUserNotifications } from '#lib/server/notifications.js';
import {
	extractMentionedAgentIds,
	type ChatMessage,
	type Conversation,
	type ConversationChannelFilterItem,
	type ConversationTeamFilterItem,
	type InboxAgent,
	type MessageAgent,
	type OrderContextCard,
	type QuickTemplate
} from '#lib/data/inbox.js';
import {
	dbChannelToUi,
	dbStatusToUi,
	formatDateLabel,
	formatInboxTime,
	formatTimeHm,
	requireWorkspaceContext,
	type ActiveWorkspaceContext
} from '#lib/server/workspace.js';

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

export interface WorkspaceInboxPayload {
	workspaceId: number;
	conversations: Conversation[];
	teams: ConversationTeamFilterItem[];
	channels: ConversationChannelFilterItem[];
	agents: InboxAgent[];
	templates: QuickTemplate[];
	currentUser: MessageAgent;
	initialSelectedId: string;
	counts: {
		all: number;
		mentioned: number;
		unassigned: number;
	};
}

/**
 * Loads all workspace conversations, messages, teams, channel accounts, mentions,
 * agents, and templates for both `/` (Kotak Masuk) and `/percakapan`.
 */
export async function loadWorkspaceInboxData(
	locals: App.Locals,
	ctx: ActiveWorkspaceContext,
	url: URL
): Promise<WorkspaceInboxPayload> {
	const tz = ctx.workspace.timezone || 'Asia/Jakarta';

	const [
		convRes,
		contactRes,
		msgRes,
		memberRes,
		profileRes,
		templateRes,
		teamRes,
		channelRes,
		mentionRes
	] = await Promise.all([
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
			.order('usage_count', { ascending: false }),
		locals.supabase
			.from('teams')
			.select('id, name, icon, icon_tone')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('channels')
			.select('id, provider, account_name, identifier, is_connected')
			.eq('workspace_id', ctx.workspaceId)
			.order('created_at', { ascending: true }),
		locals.supabase
			.from('conversation_mentions')
			.select('conversation_id, is_read')
			.eq('workspace_id', ctx.workspaceId)
			.eq('mentioned_user_id', ctx.userId)
	]);

	const contactsById = new Map((contactRes.data ?? []).map((c) => [c.id, c]));
	const profilesById = new Map((profileRes.data ?? []).map((p) => [p.id, p]));
	const teamsById = new Map((teamRes.data ?? []).map((t) => [t.id, t]));
	const channelsById = new Map((channelRes.data ?? []).map((ch) => [ch.id, ch]));

	const mentionStateByConv = new Map<number, { total: number; unread: number }>();
	if (!mentionRes.error) {
		for (const m of mentionRes.data ?? []) {
			const prev = mentionStateByConv.get(m.conversation_id) ?? { total: 0, unread: 0 };
			prev.total += 1;
			if (!m.is_read) prev.unread += 1;
			mentionStateByConv.set(m.conversation_id, prev);
		}
	}

	const messagesByConversation = new Map<number, ChatMessage[]>();
	for (const msg of msgRes.data ?? []) {
		const agentProfile = msg.sender_agent_id ? profilesById.get(msg.sender_agent_id) : undefined;
		const isInternal = Boolean((msg as { is_internal?: boolean }).is_internal);

		const mapped: ChatMessage = {
			id: String(msg.id),
			sender: msg.sender_type === 'customer' ? 'customer' : 'agent',
			text: msg.body,
			time: formatTimeHm(msg.created_at, tz),
			read: msg.is_read,
			isInternal,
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

	const teamCountById = new Map<number, number>();
	const channelCountById = new Map<number, number>();

	const conversations: Conversation[] = (convRes.data ?? []).map((conv) => {
		const contact = contactsById.get(conv.contact_id);
		const assigneeProfile = conv.assigned_agent_id
			? profilesById.get(conv.assigned_agent_id)
			: undefined;
		const team = conv.assigned_team_id ? teamsById.get(conv.assigned_team_id) : undefined;
		const channelAccount = conv.channel_id ? channelsById.get(conv.channel_id) : undefined;
		const mentionInfo = mentionStateByConv.get(conv.id);

		if (conv.assigned_team_id) {
			teamCountById.set(conv.assigned_team_id, (teamCountById.get(conv.assigned_team_id) ?? 0) + 1);
		}
		if (conv.channel_id) {
			channelCountById.set(conv.channel_id, (channelCountById.get(conv.channel_id) ?? 0) + 1);
		}

		const channelUi = dbChannelToUi(conv.channel_type);

		return {
			id: String(conv.id),
			name: contact?.name ?? 'Pelanggan',
			initials: contact?.initials ?? 'PL',
			avatarUrl: contact?.avatar_url ?? undefined,
			online: contact?.is_online ?? false,
			phone: contact?.phone || contact?.email || '-',
			assignee: assigneeProfile?.full_name ?? (team ? `Tim ${team.name}` : 'Belum ditugaskan'),
			assignedAgentId: conv.assigned_agent_id,
			assignedTeamId: conv.assigned_team_id ? String(conv.assigned_team_id) : null,
			assignedTeamName: team?.name ?? '',
			channelId: conv.channel_id ? String(conv.channel_id) : null,
			channelAccountName: channelAccount?.account_name ?? channelUi,
			channelIdentifier: channelAccount?.identifier ?? '',
			channel: channelUi,
			status: dbStatusToUi(conv.status),
			unreadCount: conv.unread_count,
			isMentionedToMe: (mentionInfo?.total ?? 0) > 0,
			unreadMentionCount: mentionInfo?.unread ?? 0,
			lastMessage: conv.last_message_preview || 'Belum ada pesan',
			lastTime: formatInboxTime(conv.last_message_at, tz),
			dateLabel: formatDateLabel(conv.last_message_at, tz),
			messages: messagesByConversation.get(conv.id) ?? []
		};
	});

	const teams: ConversationTeamFilterItem[] = (teamRes.data ?? []).map((team) => ({
		id: String(team.id),
		name: team.name,
		icon: team.icon,
		iconTone: (team.icon_tone as ConversationTeamFilterItem['iconTone']) || 'brand',
		activeCount: teamCountById.get(team.id) ?? 0
	}));

	const channels: ConversationChannelFilterItem[] = (channelRes.data ?? []).map((ch) => ({
		id: String(ch.id),
		provider: (ch.provider as ConversationChannelFilterItem['provider']) || 'web_chat',
		accountName: ch.account_name,
		identifier: ch.identifier,
		connected: ch.is_connected,
		activeCount: channelCountById.get(ch.id) ?? 0
	}));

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

	const mentionedCount = conversations.filter((c) => c.isMentionedToMe).length;
	const unassignedCount = conversations.filter(
		(c) => !c.assignedAgentId && c.status !== 'selesai'
	).length;

	return {
		workspaceId: ctx.workspaceId,
		conversations,
		teams,
		channels,
		agents,
		templates,
		currentUser,
		initialSelectedId,
		counts: {
			all: conversations.length,
			mentioned: mentionedCount,
			unassigned: unassignedCount
		}
	};
}

export const conversationActions: Actions = {
	sendMessage: async ({ request, locals }) => {
		const ctx = await requireWorkspaceContext(locals);
		const formData = await request.formData();
		const conversationId = Number(formData.get('conversationId'));
		const body = String(formData.get('body') ?? '').trim();
		const isInternal = formData.get('isInternal') === '1';

		if (!Number.isInteger(conversationId) || conversationId <= 0 || !body) {
			return fail(400, { errorMessage: 'Pesan tidak valid.' });
		}

		const insertPayload: Database['public']['Tables']['messages']['Insert'] = {
			workspace_id: ctx.workspaceId,
			conversation_id: conversationId,
			sender_type: 'agent',
			sender_agent_id: ctx.userId,
			body,
			is_read: true,
			...(isInternal ? { is_internal: true } : {})
		};

		const { data: insertedMessage, error: msgError } = await locals.supabase
			.from('messages')
			.insert(insertPayload)
			.select('id')
			.single();

		if (msgError || !insertedMessage) {
			return fail(500, {
				errorMessage: isInternal
					? 'Gagal menyimpan catatan internal. Pastikan migrasi database terbaru sudah dijalankan.'
					: 'Gagal mengirim pesan.'
			});
		}

		if (isInternal) {
			const [{ data: members }, { data: profiles }] = await Promise.all([
				locals.supabase
					.from('workspace_members')
					.select('user_id')
					.eq('workspace_id', ctx.workspaceId),
				locals.supabase.from('profiles').select('id, full_name')
			]);

			const memberIds = new Set((members ?? []).map((m) => m.user_id));
			const workspaceAgents = (profiles ?? [])
				.filter((p) => memberIds.has(p.id))
				.map((p) => ({ id: p.id, name: p.full_name }));

			const rawMentionIds = String(formData.get('mentionedUserIds') ?? '')
				.split(',')
				.map((id) => id.trim())
				.filter((id) => memberIds.has(id));

			const parsedIds = extractMentionedAgentIds(body, workspaceAgents);
			const uniqueMentionIds = [...new Set([...rawMentionIds, ...parsedIds])];

			if (uniqueMentionIds.length > 0) {
				await locals.supabase.from('conversation_mentions').insert(
					uniqueMentionIds.map((mentionedUserId) => ({
						workspace_id: ctx.workspaceId,
						conversation_id: conversationId,
						message_id: insertedMessage.id,
						mentioned_user_id: mentionedUserId,
						mentioned_by_user_id: ctx.userId,
						is_read: mentionedUserId === ctx.userId
					}))
				);
			}
		} else {
			await locals.supabase
				.from('conversations')
				.update({ status: 'active' })
				.eq('id', conversationId)
				.eq('workspace_id', ctx.workspaceId)
				.eq('status', 'pending');
		}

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
				.eq('is_read', false),
			locals.supabase
				.from('conversation_mentions')
				.update({ is_read: true })
				.eq('conversation_id', conversationId)
				.eq('workspace_id', ctx.workspaceId)
				.eq('mentioned_user_id', ctx.userId)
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
		const mode = String(formData.get('mode') ?? 'agent');
		const agentId = String(formData.get('agentId') ?? '').trim();
		const teamId = Number(formData.get('teamId'));

		if (!Number.isInteger(conversationId) || conversationId <= 0) {
			return fail(400, { errorMessage: 'ID percakapan tidak valid.' });
		}

		const { data: current, error: currentError } = await locals.supabase
			.from('conversations')
			.select('assigned_agent_id, assigned_team_id')
			.eq('id', conversationId)
			.eq('workspace_id', ctx.workspaceId)
			.maybeSingle();
		if (currentError) {
			return fail(500, { errorMessage: 'Gagal memuat penugasan percakapan.' });
		}
		if (!current) {
			return fail(404, { errorMessage: 'Percakapan tidak ditemukan.' });
		}
		if (!['agent', 'team', 'unassign'].includes(mode)) {
			return fail(400, { errorMessage: 'Mode pengalihan tidak valid.' });
		}

		let updatePatch: { assigned_agent_id?: string | null; assigned_team_id?: number | null } | null =
			null;

		if (mode === 'unassign') {
			updatePatch = { assigned_agent_id: null };
		} else if (mode === 'team') {
			if (!Number.isInteger(teamId) || teamId <= 0) {
				return fail(400, { errorMessage: 'Tim tujuan tidak valid.' });
			}
			const { data: team, error: teamError } = await locals.supabase
				.from('teams')
				.select('id')
				.eq('id', teamId)
				.eq('workspace_id', ctx.workspaceId)
				.maybeSingle();
			if (teamError) {
				return fail(500, { errorMessage: 'Gagal memvalidasi tim tujuan.' });
			}
			if (!team) {
				return fail(400, { errorMessage: 'Tim tujuan tidak ditemukan di workspace ini.' });
			}
			updatePatch = { assigned_team_id: teamId, assigned_agent_id: null };
		} else {
			if (!agentId) {
				return fail(400, { errorMessage: 'Data pengalihan agen tidak valid.' });
			}
			const { data: member, error: memberError } = await locals.supabase
				.from('workspace_members')
				.select('user_id')
				.eq('user_id', agentId)
				.eq('workspace_id', ctx.workspaceId)
				.maybeSingle();
			if (memberError) {
				return fail(500, { errorMessage: 'Gagal memvalidasi agen tujuan.' });
			}
			if (!member) {
				return fail(400, { errorMessage: 'Agen tujuan tidak ditemukan di workspace ini.' });
			}
			updatePatch = { assigned_agent_id: agentId };
		}

		const { data: updated, error } = await locals.supabase
			.from('conversations')
			.update(updatePatch)
			.eq('id', conversationId)
			.eq('workspace_id', ctx.workspaceId)
			.select('id')
			.maybeSingle();

		if (error) {
			return fail(500, { errorMessage: 'Gagal mengalihkan percakapan.' });
		}
		if (!updated) {
			return fail(404, { errorMessage: 'Percakapan tidak ditemukan.' });
		}

		const changed =
			(mode === 'agent' && current.assigned_agent_id !== agentId) ||
			(mode === 'team' &&
				(current.assigned_team_id !== teamId || current.assigned_agent_id !== null));
		if (changed) {
			try {
				const admin = createAdminClient();
				let recipientIds: string[] = [];
				if (mode === 'agent') {
					recipientIds = [agentId];
				} else {
					const { data: members, error: membersError } = await admin
						.from('team_members')
						.select('user_id')
						.eq('team_id', teamId)
						.eq('workspace_id', ctx.workspaceId);
					if (membersError) {
						throw new Error(`Failed to load assigned team members: ${membersError.message}`);
					}
					recipientIds = (members ?? []).map((member) => member.user_id);
				}

				const delivery = await dispatchUserNotifications(admin, {
					recipients: [...new Set(recipientIds)]
						.filter((userId) => userId !== ctx.userId)
						.map((userId) => ({ userId, workspaceId: ctx.workspaceId })),
					kind: mode === 'team' ? 'assigned_team' : 'assigned_individual',
					title: 'Percakapan dialihkan kepada Anda',
					body: 'Ada percakapan yang baru ditugaskan kepada Anda.',
					url: `/?conversationId=${conversationId}`,
					conversationId
				});
				if (delivery.pushFailed > 0) {
					console.warn('[chat-bre:conversations] Some assignment push notifications were not delivered.', {
						conversationId,
						failedCount: delivery.pushFailed
					});
				}
			} catch (error) {
				console.error('[chat-bre:conversations] Assignment notification dispatch failed.', {
					conversationId,
					error: error instanceof Error ? error.message : String(error)
				});
			}
		}

		return { success: true };
	}
};
