import { createAdminClient } from '#lib/server/supabase.js';
import { dispatchUserNotifications } from '#lib/server/notifications.js';
import { buildInitials } from '#lib/server/workspace.js';
import { isWithinSchedule } from '#lib/utils/work-hours.js';
import type { Database } from '#lib/types/database.types.js';

type AdminClient = ReturnType<typeof createAdminClient>;
type ChannelRow = Database['public']['Tables']['channels']['Row'];
type WorkspaceRow = Database['public']['Tables']['workspaces']['Row'];
type ConversationRow = Database['public']['Tables']['conversations']['Row'];

export interface IncomingCustomerMessage {
	channelId: number;
	contact: {
		name: string;
		externalId?: string;
		email?: string;
		phone?: string;
	};
	message: string;
	externalMessageId?: string;
}

export interface InboundMessageResult {
	contactId: number;
	conversationId: number;
	messageId: number | null;
	duplicate: boolean;
	autoReplySent: boolean;
	warnings: string[];
}

function assertNoError(error: { message: string } | null, operation: string): void {
	if (error) throw new Error(`${operation}: ${error.message}`);
}

async function findOrCreateContact(
	admin: AdminClient,
	workspaceId: number,
	channel: ChannelRow,
	input: IncomingCustomerMessage['contact']
): Promise<number> {
	let contactQuery = admin
		.from('contacts')
		.select('id, name, email, phone')
		.eq('workspace_id', workspaceId);
	const externalId = input.externalId?.trim();
	const email = input.email?.trim().toLowerCase();
	const phone = input.phone?.trim();

	if (externalId) {
		contactQuery = contactQuery.eq('external_ref', externalId);
	} else if (phone) {
		contactQuery = contactQuery.eq('phone', phone);
	} else if (email) {
		contactQuery = contactQuery.eq('email', email);
	} else {
		throw new Error('Provide an external contact ID, phone number, or email address.');
	}

	const { data: existing, error: findError } = await contactQuery
		.order('created_at', { ascending: true })
		.limit(1)
		.maybeSingle();
	assertNoError(findError, 'Failed to find inbound contact');

	if (existing) {
		const { error } = await admin
			.from('contacts')
			.update({
				name: input.name.trim() || existing.name,
				email: email || existing.email,
				phone: phone || existing.phone,
				external_ref: externalId || undefined,
				primary_channel: channel.provider
			})
			.eq('id', existing.id)
			.eq('workspace_id', workspaceId);
		assertNoError(error, 'Failed to update inbound contact');
		return existing.id;
	}

	const name = input.name.trim();
	const { data: created, error: createError } = await admin
		.from('contacts')
		.insert({
			workspace_id: workspaceId,
			name,
			initials: buildInitials(name),
			external_ref: externalId || null,
			email: email || '',
			phone: phone || '',
			primary_channel: channel.provider
		})
		.select('id')
		.single();
	assertNoError(createError, 'Failed to create inbound contact');
	if (!created) throw new Error('Contact creation returned no row.');
	return created.id;
}

async function resolveAssignment(
	admin: AdminClient,
	channel: ChannelRow,
	workspace: WorkspaceRow
): Promise<{ assignedTeamId: number | null; assignedAgentId: string | null }> {
	if (channel.assigned_team_id) {
		const { data: team, error } = await admin
			.from('teams')
			.select('id, routing_mode')
			.eq('id', channel.assigned_team_id)
			.eq('workspace_id', workspace.id)
			.maybeSingle();
		assertNoError(error, 'Failed to load channel assignment team');

		if (team) {
			let agentId: string | null = null;
			if (workspace.round_robin_enabled && team.routing_mode === 'round_robin') {
				const { data, error: routeError } = await admin.rpc('pick_round_robin_agent', {
					p_team_id: team.id,
					p_workspace_id: workspace.id
				});
				assertNoError(routeError, 'Failed to select a round-robin agent');
				agentId = data;
			}
			return { assignedTeamId: team.id, assignedAgentId: agentId };
		}
	}

	const { data: managers, error } = await admin
		.from('workspace_members')
		.select('user_id, role, created_at')
		.eq('workspace_id', workspace.id)
		.in('role', ['owner', 'admin', 'supervisor'])
		.order('created_at', { ascending: true });
	assertNoError(error, 'Failed to load fallback workspace managers');

	const roleRank: Record<string, number> = { owner: 0, admin: 1, supervisor: 2 };
	managers?.sort(
		(a, b) => (roleRank[a.role] ?? 3) - (roleRank[b.role] ?? 3) ||
			a.created_at.localeCompare(b.created_at)
	);

	return {
		assignedTeamId: null,
		assignedAgentId: managers?.[0]?.user_id ?? null
	};
}

async function assignExistingConversation(
	admin: AdminClient,
	conversation: ConversationRow,
	channel: ChannelRow,
	workspace: WorkspaceRow
): Promise<ConversationRow> {
	if (conversation.assigned_agent_id) return conversation;

	let assignment: { assignedTeamId: number | null; assignedAgentId: string | null };
	if (conversation.assigned_team_id) {
		const { data: team, error } = await admin
			.from('teams')
			.select('id, routing_mode')
			.eq('id', conversation.assigned_team_id)
			.eq('workspace_id', workspace.id)
			.maybeSingle();
		assertNoError(error, 'Failed to load conversation team');

		if (!team || !workspace.round_robin_enabled || team.routing_mode !== 'round_robin') {
			return conversation;
		}

		const { data: agentId, error: routeError } = await admin.rpc('pick_round_robin_agent', {
			p_team_id: team.id,
			p_workspace_id: workspace.id
		});
		assertNoError(routeError, 'Failed to select a round-robin agent');
		if (!agentId) return conversation;
		assignment = { assignedTeamId: conversation.assigned_team_id, assignedAgentId: agentId };
	} else {
		assignment = await resolveAssignment(admin, channel, workspace);
	}

	if (!assignment.assignedTeamId && !assignment.assignedAgentId) return conversation;

	let updateQuery = admin
		.from('conversations')
		.update({
			assigned_team_id: assignment.assignedTeamId,
			assigned_agent_id: assignment.assignedAgentId
		})
		.eq('id', conversation.id)
		.eq('workspace_id', workspace.id)
		.is('assigned_agent_id', null);
	updateQuery =
		conversation.assigned_team_id === null
			? updateQuery.is('assigned_team_id', null)
			: updateQuery.eq('assigned_team_id', conversation.assigned_team_id);
	const { data: updated, error } = await updateQuery.select('*').maybeSingle();
	assertNoError(error, 'Failed to assign inbound conversation');
	if (updated) return updated;

	const { data: latest, error: reloadError } = await admin
		.from('conversations')
		.select('*')
		.eq('id', conversation.id)
		.eq('workspace_id', workspace.id)
		.single();
	assertNoError(reloadError, 'Failed to reload inbound conversation assignment');
	if (!latest) throw new Error('Conversation assignment returned no row.');
	return latest;
}

async function getNotificationRecipients(
	admin: AdminClient,
	conversation: ConversationRow,
	workspaceId: number
): Promise<string[]> {
	if (conversation.assigned_agent_id) return [conversation.assigned_agent_id];
	if (!conversation.assigned_team_id) return [];

	const { data: members, error } = await admin
		.from('team_members')
		.select('user_id')
		.eq('team_id', conversation.assigned_team_id)
		.eq('workspace_id', workspaceId);
	assertNoError(error, 'Failed to load assigned team members');
	return [...new Set((members ?? []).map((member) => member.user_id))];
}

async function maybeSendAfterHoursReply(
	admin: AdminClient,
	workspace: WorkspaceRow,
	conversation: ConversationRow
): Promise<boolean> {
	if (!workspace.after_hours_auto_reply) return false;

	const now = new Date();
	if (
		isWithinSchedule(
			now,
			workspace.business_days,
			workspace.business_hours_start.slice(0, 5),
			workspace.business_hours_end.slice(0, 5),
			workspace.timezone
		)
	) {
		return false;
	}

	const cutoff = new Date(
		now.getTime() - workspace.after_hours_cooldown_minutes * 60_000
	).toISOString();
	const sentAt = now.toISOString();
	const { data: claimed, error: claimError } = await admin
		.from('conversations')
		.update({ last_auto_reply_at: sentAt })
		.eq('id', conversation.id)
		.eq('workspace_id', workspace.id)
		.or(`last_auto_reply_at.is.null,last_auto_reply_at.lt.${cutoff}`)
		.select('id')
		.maybeSingle();
	assertNoError(claimError, 'Failed to claim after-hours reply cooldown');
	if (!claimed) return false;

	const { error: messageError } = await admin.from('messages').insert({
		workspace_id: workspace.id,
		conversation_id: conversation.id,
		sender_type: 'system',
		sender_agent_id: null,
		body: workspace.after_hours_message,
		is_read: true
	});

	if (messageError) {
		const { error: rollbackError } = await admin
			.from('conversations')
			.update({ last_auto_reply_at: conversation.last_auto_reply_at })
			.eq('id', conversation.id)
			.eq('workspace_id', workspace.id)
			.eq('last_auto_reply_at', sentAt);
		if (rollbackError) {
			console.error('[chat-bre:inbound] Failed to roll back after-hours reply cooldown.', {
				conversationId: conversation.id,
				error: rollbackError.message
			});
		}
		throw new Error(`Failed to insert after-hours reply: ${messageError.message}`);
	}

	return true;
}

export async function processInboundCustomerMessage(
	input: IncomingCustomerMessage
): Promise<InboundMessageResult> {
	const admin = createAdminClient();
	const { data: channel, error: channelError } = await admin
		.from('channels')
		.select('*')
		.eq('id', input.channelId)
		.eq('is_connected', true)
		.maybeSingle();
	assertNoError(channelError, 'Failed to load inbound channel');
	if (!channel) throw new Error('Inbound channel was not found or is disconnected.');

	const { data: workspace, error: workspaceError } = await admin
		.from('workspaces')
		.select('*')
		.eq('id', channel.workspace_id)
		.single();
	assertNoError(workspaceError, 'Failed to load inbound workspace');
	if (!workspace) throw new Error('Inbound channel has no workspace.');

	const externalMessageId = input.externalMessageId?.trim();
	const storedExternalId = externalMessageId
		? `${channel.id}:${externalMessageId}`
		: null;

	if (storedExternalId) {
		const { data: existingMessage, error } = await admin
			.from('messages')
			.select('id, conversation_id')
			.eq('workspace_id', workspace.id)
			.eq('external_message_id', storedExternalId)
			.limit(1)
			.maybeSingle();
		assertNoError(error, 'Failed to check inbound message duplicate');
		if (existingMessage) {
			const { data: existingConversation, error: conversationError } = await admin
				.from('conversations')
				.select('contact_id')
				.eq('id', existingMessage.conversation_id)
				.single();
			assertNoError(conversationError, 'Failed to load duplicate conversation');
			if (!existingConversation) throw new Error('Duplicate message conversation is missing.');
			return {
				contactId: existingConversation.contact_id,
				conversationId: existingMessage.conversation_id,
				messageId: existingMessage.id,
				duplicate: true,
				autoReplySent: false,
				warnings: []
			};
		}
	}

	const contactId = await findOrCreateContact(
		admin,
		workspace.id,
		channel,
		input.contact
	);
	const { data: previousConversation, error: conversationError } = await admin
		.from('conversations')
		.select('*')
		.eq('workspace_id', workspace.id)
		.eq('channel_id', channel.id)
		.eq('contact_id', contactId)
		.in('status', ['active', 'pending'])
		.order('last_message_at', { ascending: false })
		.limit(1)
		.maybeSingle();
	assertNoError(conversationError, 'Failed to find active inbound conversation');

	let conversation: ConversationRow;
	if (previousConversation) {
		conversation = await assignExistingConversation(
			admin,
			previousConversation,
			channel,
			workspace
		);
	} else {
		const assignment = await resolveAssignment(admin, channel, workspace);
		const { data: created, error } = await admin
			.from('conversations')
			.insert({
				workspace_id: workspace.id,
				contact_id: contactId,
				channel_id: channel.id,
				channel_type: channel.provider,
				status: 'active',
				assigned_team_id: assignment.assignedTeamId,
				assigned_agent_id: assignment.assignedAgentId
			})
			.select('*')
			.single();
		assertNoError(error, 'Failed to create inbound conversation');
		if (!created) throw new Error('Conversation creation returned no row.');
		conversation = created;
	}

	const { data: insertedMessage, error: messageError } = await admin
		.from('messages')
		.insert({
			workspace_id: workspace.id,
			conversation_id: conversation.id,
			sender_type: 'customer',
			body: input.message,
			is_read: false,
			external_message_id: storedExternalId
		})
		.select('id')
		.single();
	assertNoError(messageError, 'Failed to store inbound customer message');
	if (!insertedMessage) throw new Error('Inbound message creation returned no row.');

	const warnings: string[] = [];
	let autoReplySent = false;
	try {
		autoReplySent = await maybeSendAfterHoursReply(admin, workspace, conversation);
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		warnings.push(message);
		console.error('[chat-bre:inbound] After-hours auto-reply failed.', {
			conversationId: conversation.id,
			error: message
		});
	}

	try {
		const recipients = await getNotificationRecipients(admin, conversation, workspace.id);
		const result = await dispatchUserNotifications(admin, {
			recipients: recipients.map((userId) => ({ userId, workspaceId: workspace.id })),
			kind: 'new_message',
			title: input.contact.name.trim() || 'Pesan baru',
			body: input.message,
			url: `/?conversationId=${conversation.id}`,
			conversationId: conversation.id,
			messageId: insertedMessage.id
		});
		if (result.pushFailed > 0) {
			warnings.push(`${result.pushFailed} notifikasi push tidak terkirim.`);
		}
	} catch (error) {
		const message = error instanceof Error ? error.message : String(error);
		warnings.push(message);
		console.error('[chat-bre:inbound] Notification dispatch failed.', {
			conversationId: conversation.id,
			error: message
		});
	}

	return {
		contactId,
		conversationId: conversation.id,
		messageId: insertedMessage.id,
		duplicate: false,
		autoReplySent,
		warnings
	};
}
