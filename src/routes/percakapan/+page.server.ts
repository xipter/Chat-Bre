import type { ConversationScope } from '#lib/data/inbox.js';
import { conversationActions, loadWorkspaceInboxData } from '#lib/server/conversations.js';
import { requireWorkspaceContext } from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

function parseInitialScope(url: URL): ConversationScope {
	const teamId = url.searchParams.get('teamId')?.trim();
	if (teamId) return { kind: 'team', teamId };

	const channelId = url.searchParams.get('channelId')?.trim();
	if (channelId) return { kind: 'channel', channelId };

	const scope = url.searchParams.get('scope');
	if (scope === 'mentioned') return { kind: 'mentioned' };
	if (scope === 'unassigned') return { kind: 'unassigned' };

	return { kind: 'all' };
}

export const load: PageServerLoad = async ({ locals, url }) => {
	const ctx = await requireWorkspaceContext(locals);
	const inboxData = await loadWorkspaceInboxData(locals, ctx, url);

	return {
		...inboxData,
		initialScope: parseInitialScope(url)
	};
};

export const actions: Actions = conversationActions;
