import { describe, expect, test } from 'bun:test';
import {
	channelBadgeVariant,
	extractMentionedAgentIds,
	matchesConversationScope,
	type Conversation
} from './inbox.js';

function makeConv(overrides: Partial<Conversation> = {}): Conversation {
	return {
		id: '1',
		name: 'Pelanggan Uji',
		initials: 'PU',
		online: true,
		phone: '+62 811-0000-0001',
		assignee: 'Belum ditugaskan',
		assignedAgentId: null,
		assignedTeamId: null,
		assignedTeamName: '',
		channelId: null,
		channelAccountName: 'WhatsApp CS Utama',
		channelIdentifier: '+62 811-9000-4421',
		channel: 'WhatsApp',
		status: 'aktif',
		unreadCount: 0,
		isMentionedToMe: false,
		unreadMentionCount: 0,
		lastMessage: 'Halo',
		lastTime: '10:00',
		dateLabel: 'Hari Ini',
		messages: [],
		...overrides
	};
}

describe('matchesConversationScope', () => {
	const convWa1 = makeConv({
		id: '1',
		channelId: 'ch-wa-1',
		channelAccountName: 'WhatsApp 1',
		assignedTeamId: 'team-cs',
		assignedAgentId: 'agent-1',
		isMentionedToMe: true
	});
	const convWa2Unassigned = makeConv({
		id: '2',
		channelId: 'ch-wa-2',
		channelAccountName: 'WhatsApp 2',
		assignedTeamId: 'team-sales',
		assignedAgentId: null,
		status: 'aktif'
	});
	const convResolvedUnassigned = makeConv({
		id: '3',
		channelId: 'ch-email-a',
		channel: 'Email',
		channelAccountName: 'Email A',
		assignedAgentId: null,
		status: 'selesai'
	});

	test('filters all conversations', () => {
		expect(matchesConversationScope(convWa1, { kind: 'all' })).toBe(true);
		expect(matchesConversationScope(convWa2Unassigned, { kind: 'all' })).toBe(true);
		expect(matchesConversationScope(convResolvedUnassigned, { kind: 'all' })).toBe(true);
	});

	test('filters mentioned conversations only', () => {
		expect(matchesConversationScope(convWa1, { kind: 'mentioned' })).toBe(true);
		expect(matchesConversationScope(convWa2Unassigned, { kind: 'mentioned' })).toBe(false);
	});

	test('filters unassigned active/pending conversations', () => {
		expect(matchesConversationScope(convWa1, { kind: 'unassigned' })).toBe(false);
		expect(matchesConversationScope(convWa2Unassigned, { kind: 'unassigned' })).toBe(true);
		expect(matchesConversationScope(convResolvedUnassigned, { kind: 'unassigned' })).toBe(false);
	});

	test('filters by specific team ID', () => {
		expect(matchesConversationScope(convWa1, { kind: 'team', teamId: 'team-cs' })).toBe(true);
		expect(matchesConversationScope(convWa2Unassigned, { kind: 'team', teamId: 'team-cs' })).toBe(
			false
		);
	});

	test('filters by specific channel account ID (WhatsApp 1 vs WhatsApp 2)', () => {
		expect(matchesConversationScope(convWa1, { kind: 'channel', channelId: 'ch-wa-1' })).toBe(true);
		expect(
			matchesConversationScope(convWa2Unassigned, { kind: 'channel', channelId: 'ch-wa-1' })
		).toBe(false);
		expect(
			matchesConversationScope(convWa2Unassigned, { kind: 'channel', channelId: 'ch-wa-2' })
		).toBe(true);
	});
});

describe('extractMentionedAgentIds', () => {
	const agents = [
		{ id: 'u1', name: 'Raka' },
		{ id: 'u2', name: 'Raka Pratama' },
		{ id: 'u3', name: 'Citra Lestari' }
	];

	test('matches exact @Full Name mentions case-insensitively and deduplicates', () => {
		const ids = extractMentionedAgentIds(
			'Tolong cek ya @raka pratama dan @Citra Lestari, cc @Citra Lestari',
			agents
		);
		expect(ids.sort()).toEqual(['u2', 'u3']);
	});

	test('returns empty array when no mentions exist', () => {
		expect(extractMentionedAgentIds('Catatan tanpa mention', agents)).toEqual([]);
	});
});

describe('channelBadgeVariant', () => {
	test('maps all supported channels', () => {
		expect(channelBadgeVariant('WhatsApp')).toBe('success');
		expect(channelBadgeVariant('Instagram')).toBe('brand');
		expect(channelBadgeVariant('Email')).toBe('warning');
		expect(channelBadgeVariant('Facebook')).toBe('secondary');
		expect(channelBadgeVariant('Web Chat')).toBe('muted');
	});
});
