export type ChatChannel = 'WhatsApp' | 'Instagram' | 'Email' | 'Facebook' | 'Web Chat';
export type ChatStatus = 'aktif' | 'menunggu' | 'selesai';

export type ConversationScope =
	| { kind: 'all' }
	| { kind: 'mentioned' }
	| { kind: 'unassigned' }
	| { kind: 'team'; teamId: string }
	| { kind: 'channel'; channelId: string };

export interface OrderContextCard {
	title: string;
	subtitle: string;
	status: string;
}

export interface MessageAgent {
	name: string;
	initials: string;
	avatarUrl?: string;
}

export interface ChatMessage {
	id: string;
	sender: 'customer' | 'agent';
	text: string;
	time: string;
	read?: boolean;
	isInternal?: boolean;
	agent?: MessageAgent;
	orderContext?: OrderContextCard;
}

export interface Conversation {
	id: string;
	name: string;
	initials: string;
	avatarUrl?: string;
	online: boolean;
	phone: string;
	assignee: string;
	assignedAgentId?: string | null;
	assignedTeamId?: string | null;
	assignedTeamName?: string;
	channelId?: string | null;
	channelAccountName?: string;
	channelIdentifier?: string;
	channel: ChatChannel;
	status: ChatStatus;
	unreadCount: number;
	isMentionedToMe?: boolean;
	unreadMentionCount?: number;
	lastMessage: string;
	lastTime: string;
	dateLabel: string;
	messages: ChatMessage[];
}

export interface ConversationTeamFilterItem {
	id: string;
	name: string;
	icon: string;
	iconTone: 'success' | 'brand' | 'warning' | 'muted';
	activeCount: number;
}

export interface ConversationChannelFilterItem {
	id: string;
	provider: 'whatsapp' | 'email' | 'instagram' | 'facebook' | 'web_chat';
	accountName: string;
	identifier: string;
	connected: boolean;
	activeCount: number;
}

export interface QuickTemplate {
	id: string;
	shortcut: string;
	label: string;
	text: string;
	featured?: boolean;
}

export interface InboxAgent {
	id: string;
	name: string;
	initials: string;
	role: string;
	online: boolean;
}

export const DUMMY_AGENTS: InboxAgent[] = [
	{ id: 'raka', name: 'Raka Pratama', initials: 'RP', role: 'Lead Customer Support', online: true },
	{ id: 'citra', name: 'Citra Lestari', initials: 'CL', role: 'Supervisor', online: true },
	{ id: 'tari', name: 'Tari Kusuma', initials: 'TK', role: 'Sales & Penawaran', online: true },
	{ id: 'bagas', name: 'Bagas Wijaya', initials: 'BW', role: 'Billing & Finance', online: false }
];

export const DUMMY_QUICK_TEMPLATES: QuickTemplate[] = [
	{
		id: 'tpl-resi-auto',
		shortcut: '/resi',
		label: 'Info Resi Otomatis',
		text: 'Baik Kak, nomor resi akan otomatis kami kirimkan melalui WhatsApp begitu kurir melakukan pickup.',
		featured: true
	},
	{
		id: 'tpl-bantuan',
		shortcut: '/bantuan',
		label: 'Tawarkan Bantuan',
		text: 'Terima kasih telah menunggu. Ada lagi yang bisa kami bantu hari ini?',
		featured: true
	},
	{
		id: 'tpl-salam',
		shortcut: '/salam',
		label: 'Salam Pembuka',
		text: 'Halo Kak, terima kasih sudah menghubungi Chat Bre. Ada yang bisa kami bantu hari ini?'
	},
	{
		id: 'tpl-bayar',
		shortcut: '/bayar',
		label: 'Konfirmasi Pembayaran',
		text: 'Pembayaran Kakak telah kami terima dan verifikasi. Tim kami segera memproses pesanan ya.'
	},
	{
		id: 'tpl-selesai',
		shortcut: '/selesai',
		label: 'Penutup Percakapan',
		text: 'Senang bisa membantu, Kak. Jangan ragu menghubungi kami kembali jika ada kendala lain ya.'
	}
];

export const DUMMY_CONVERSATIONS: Conversation[] = [
	{
		id: 'nadia',
		name: 'Nadia Putri',
		initials: 'NP',
		online: true,
		phone: '+62 812-8840-2190',
		assignee: 'Raka Pratama',
		channel: 'WhatsApp',
		status: 'aktif',
		unreadCount: 2,
		lastMessage: 'Resi pengiriman #INV-2048 sudah keluar?',
		lastTime: '10:42',
		dateLabel: 'Hari Ini',
		messages: [
			{
				id: 'nadia-1',
				sender: 'customer',
				text: 'Halo tim Chat Bre, saya mau menanyakan status pesanan saya kemarin sore. Berikut detail transaksinya ya.',
				time: '10:36',
				orderContext: {
					title: 'Pesanan #INV-2048',
					subtitle: 'Paket Bundling Pro • Rp 450.000',
					status: 'Dikemas'
				}
			},
			{
				id: 'nadia-2',
				sender: 'agent',
				text: 'Halo Kak Nadia, terima kasih sudah menghubungi kami. Pesanan #INV-2048 sudah selesai dikemas dan sedang menunggu kurir penjemputan pukul 11:00 WIB.',
				time: '10:39',
				read: true,
				agent: { name: 'Raka Pratama', initials: 'RP' }
			},
			{
				id: 'nadia-3',
				sender: 'customer',
				text: 'Apakah nomor resi pengiriman #INV-2048 sudah keluar? Nanti bisa langsung diinfokan di sini ya kak.',
				time: '10:42'
			}
		]
	},
	{
		id: 'budi',
		name: 'Budi Santoso',
		initials: 'BS',
		online: false,
		phone: '+62 813-4421-9088',
		assignee: 'Raka Pratama',
		channel: 'Instagram',
		status: 'aktif',
		unreadCount: 1,
		lastMessage: 'Bukti transfer sudah saya kirim.',
		lastTime: '10:18',
		dateLabel: 'Hari Ini',
		messages: [
			{
				id: 'budi-1',
				sender: 'customer',
				text: 'Halo min, saya sudah transfer untuk orderan #INV-2051 via BCA ya.',
				time: '10:15',
				orderContext: {
					title: 'Pesanan #INV-2051',
					subtitle: 'Starter Kit Omnichannel • Rp 299.000',
					status: 'Verifikasi'
				}
			},
			{
				id: 'budi-2',
				sender: 'customer',
				text: 'Bukti transfer sudah saya kirim.',
				time: '10:18'
			}
		]
	},
	{
		id: 'sinta',
		name: 'Sinta Maharani',
		initials: 'SM',
		online: true,
		phone: '+62 857-1190-3345',
		assignee: 'Tari Kusuma',
		channel: 'Web Chat',
		status: 'aktif',
		unreadCount: 1,
		lastMessage: 'Minta penawaran untuk 25 lisensi tim.',
		lastTime: '09:54',
		dateLabel: 'Hari Ini',
		messages: [
			{
				id: 'sinta-1',
				sender: 'customer',
				text: 'Selamat pagi, kami dari Maharani Craft sedang mencari solusi kotak masuk omnichannel untuk tim CS.',
				time: '09:50'
			},
			{
				id: 'sinta-2',
				sender: 'agent',
				text: 'Selamat pagi Kak Sinta! Senang sekali mendengar kabar dari Maharani Craft. Boleh dibantu infokan perkiraan jumlah agen yang akan aktif?',
				time: '09:52',
				read: true,
				agent: { name: 'Tari Kusuma', initials: 'TK' }
			},
			{
				id: 'sinta-3',
				sender: 'customer',
				text: 'Minta penawaran untuk 25 lisensi tim.',
				time: '09:54'
			}
		]
	},
	{
		id: 'dimas',
		name: 'Dimas Kurniawan',
		initials: 'DK',
		online: false,
		phone: '+62 821-7760-5412',
		assignee: 'Raka Pratama',
		channel: 'WhatsApp',
		status: 'selesai',
		unreadCount: 0,
		lastMessage: 'Terima kasih, akun sudah bisa login.',
		lastTime: '09:15',
		dateLabel: 'Hari Ini',
		messages: [
			{
				id: 'dimas-1',
				sender: 'customer',
				text: 'Halo kak, saya belum menerima email reset password untuk akun admin.',
				time: '09:05'
			},
			{
				id: 'dimas-2',
				sender: 'agent',
				text: 'Halo Kak Dimas, tautan reset password baru sudah kami kirimkan ulang ke dimas.k@outlook.com ya. Mohon cek folder inbox atau spam.',
				time: '09:10',
				read: true,
				agent: { name: 'Raka Pratama', initials: 'RP' }
			},
			{
				id: 'dimas-3',
				sender: 'customer',
				text: 'Terima kasih, akun sudah bisa login.',
				time: '09:15'
			}
		]
	},
	{
		id: 'maju',
		name: 'PT Maju Bersama',
		initials: 'MB',
		online: false,
		phone: '+62 21-5590-8100',
		assignee: 'Bagas Wijaya',
		channel: 'Web Chat',
		status: 'menunggu',
		unreadCount: 0,
		lastMessage: 'Invoice Desember dikirim ke email finance.',
		lastTime: 'Kemarin',
		dateLabel: 'Kemarin',
		messages: [
			{
				id: 'maju-1',
				sender: 'customer',
				text: 'Halo tim billing, mohon bantu kirimkan ulang faktur pajak dan invoice langganan bulan Desember ya.',
				time: '16:35'
			},
			{
				id: 'maju-2',
				sender: 'customer',
				text: 'Invoice Desember dikirim ke email finance.',
				time: '16:40'
			}
		]
	}
];

export function channelBadgeVariant(
	channel: ChatChannel
): 'success' | 'brand' | 'warning' | 'secondary' | 'muted' {
	if (channel === 'WhatsApp') return 'success';
	if (channel === 'Instagram') return 'brand';
	if (channel === 'Email') return 'warning';
	if (channel === 'Facebook') return 'secondary';
	return 'muted';
}

export function matchesConversationScope(
	conversation: Conversation,
	scope: ConversationScope
): boolean {
	if (scope.kind === 'all') return true;
	if (scope.kind === 'mentioned') return Boolean(conversation.isMentionedToMe);
	if (scope.kind === 'unassigned') {
		return !conversation.assignedAgentId && conversation.status !== 'selesai';
	}
	if (scope.kind === 'team') {
		return conversation.assignedTeamId === scope.teamId;
	}
	if (scope.kind === 'channel') {
		return conversation.channelId === scope.channelId;
	}
	return true;
}

/**
 * Extracts mentioned workspace agent IDs from internal note text matching `@Full Name`.
 */
export function extractMentionedAgentIds(
	text: string,
	agents: Pick<InboxAgent, 'id' | 'name'>[]
): string[] {
	let remaining = text.toLowerCase();
	const matchedIds = new Set<string>();

	const sorted = [...agents].sort((a, b) => b.name.length - a.name.length);
	for (const agent of sorted) {
		const name = agent.name.trim().toLowerCase();
		if (!name) continue;
		const token = `@${name}`;
		if (remaining.includes(token)) {
			matchedIds.add(agent.id);
			remaining = remaining.replaceAll(token, '');
		}
	}

	return [...matchedIds];
}
