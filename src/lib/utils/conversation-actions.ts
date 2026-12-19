import { invalidateAll } from '$app/navigation';
import type { ReassignTarget, SendMessageOptions } from '#lib/components/inbox/index.js';
import type { Conversation, MessageAgent } from '#lib/data/inbox.js';

export function formatCurrentHm(): string {
	const now = new Date();
	const hours = String(now.getHours()).padStart(2, '0');
	const minutes = String(now.getMinutes()).padStart(2, '0');
	return `${hours}:${minutes}`;
}

export async function postConversationAction(
	action: string,
	payload: Record<string, string>
): Promise<{ ok: boolean; errorMessage?: string }> {
	try {
		const body = new URLSearchParams(payload);
		const res = await fetch(`?/${action}`, {
			method: 'POST',
			headers: { 'content-type': 'application/x-www-form-urlencoded' },
			body: body.toString()
		});

		if (!res.ok) {
			let errorMessage = 'Terjadi kesalahan saat memproses permintaan.';
			try {
				const json = (await res.json()) as { data?: string; error?: { message?: string } };
				if (json?.error?.message) {
					errorMessage = json.error.message;
				}
			} catch {
				// Ignore JSON parse fallback
			}
			return { ok: false, errorMessage };
		}

		await invalidateAll();
		return { ok: true };
	} catch {
		return { ok: false, errorMessage: 'Koneksi ke server terputus.' };
	}
}

export function applyOptimisticSend(
	target: Conversation,
	text: string,
	currentUser: MessageAgent,
	options?: SendMessageOptions
): Record<string, string> {
	const time = formatCurrentHm();
	const isInternal = Boolean(options?.isInternal);
	const mentionedUserIds = options?.mentionedUserIds ?? [];

	target.messages.push({
		id: `temp-${Date.now()}`,
		sender: 'agent',
		text,
		time,
		read: true,
		isInternal,
		agent: currentUser
	});

	if (!isInternal) {
		target.lastMessage = text;
		target.lastTime = time;
		target.unreadCount = 0;
		if (target.status === 'menunggu') {
			target.status = 'aktif';
		}
	}

	return {
		conversationId: target.id,
		body: text,
		isInternal: isInternal ? '1' : '0',
		mentionedUserIds: mentionedUserIds.join(',')
	};
}

export function applyOptimisticReassign(
	target: Conversation,
	reassignTarget: ReassignTarget
): Record<string, string> {
	if (reassignTarget.mode === 'agent') {
		target.assignedAgentId = reassignTarget.agentId;
		target.assignee = reassignTarget.agentName;
		return {
			conversationId: target.id,
			mode: 'agent',
			agentId: reassignTarget.agentId
		};
	}

	if (reassignTarget.mode === 'team') {
		target.assignedAgentId = null;
		target.assignedTeamId = reassignTarget.teamId;
		target.assignedTeamName = reassignTarget.teamName;
		target.assignee = `Tim ${reassignTarget.teamName}`;
		return {
			conversationId: target.id,
			mode: 'team',
			teamId: reassignTarget.teamId
		};
	}

	target.assignedAgentId = null;
	target.assignee = target.assignedTeamName ? `Tim ${target.assignedTeamName}` : 'Belum ditugaskan';
	return {
		conversationId: target.id,
		mode: 'unassign'
	};
}
