import { conversationActions, loadWorkspaceInboxData } from '#lib/server/conversations.js';
import { requireWorkspaceContext } from '#lib/server/workspace.js';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const ctx = await requireWorkspaceContext(locals);
	return loadWorkspaceInboxData(locals, ctx, url);
};

export const actions: Actions = conversationActions;
