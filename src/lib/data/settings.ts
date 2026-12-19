export type ChannelProvider = 'whatsapp' | 'email' | 'instagram' | 'facebook';

export interface ChannelProviderMeta {
	id: ChannelProvider;
	label: string;
	description: string;
	icon: string;
	iconTone: 'success' | 'brand' | 'warning' | 'muted';
	identifierLabel: string;
	identifierPlaceholder: string;
	isMono?: boolean;
}

export interface ConnectedChannel {
	id: string;
	provider: ChannelProvider;
	accountName: string;
	identifier: string;
	assignedTeam: string;
	connected: boolean;
}

export interface OdooIntegration {
	connected: boolean;
	url: string;
	database: string;
	username: string;
	apiKey: string;
	syncContacts: boolean;
	syncSalesOrders: boolean;
	lastSync: string;
}

export interface NotificationPreference {
	id: string;
	title: string;
	description: string;
	enabled: boolean;
}

export interface WorkspaceSettings {
	workspaceName: string;
	timezone: string;
	roundRobin: boolean;
	afterHoursAutoReply: boolean;
	afterHoursSchedule: string;
	businessDays: number[];
	businessStartTime: string;
	businessEndTime: string;
	afterHoursReplyMessage: string;
	afterHoursReplyCooldownMinutes: number;
	notificationSchedule: {
		enabled: boolean;
		days: number[];
		startTime: string;
		endTime: string;
		timezone: string;
		inAppEnabled: boolean;
		notifyOnAssignedIndividual: boolean;
		notifyOnAssignedTeam: boolean;
	};
	webhookUrl: string;
	channels: ConnectedChannel[];
	odoo: OdooIntegration;
	notifications: NotificationPreference[];
}

export const CHANNEL_PROVIDERS: ChannelProviderMeta[] = [
	{
		id: 'whatsapp',
		label: 'WhatsApp',
		description: 'WhatsApp Business API / nomor CS & sales',
		icon: 'material-symbols:chat-outline',
		iconTone: 'success',
		identifierLabel: 'Nomor WhatsApp',
		identifierPlaceholder: '+62 811-xxxx-xxxx',
		isMono: true
	},
	{
		id: 'email',
		label: 'Email',
		description: 'Kotak masuk SMTP / IMAP dukungan pelanggan',
		icon: 'material-symbols:mail-outline',
		iconTone: 'warning',
		identifierLabel: 'Alamat Email',
		identifierPlaceholder: 'support@perusahaan.id',
		isMono: false
	},
	{
		id: 'instagram',
		label: 'Instagram',
		description: 'Instagram Direct Message & komentar',
		icon: 'material-symbols:photo-camera-outline',
		iconTone: 'brand',
		identifierLabel: 'Username Instagram',
		identifierPlaceholder: '@akunbisnis',
		isMono: false
	},
	{
		id: 'facebook',
		label: 'Facebook',
		description: 'Facebook Messenger & Halaman Bisnis',
		icon: 'material-symbols:public',
		iconTone: 'muted',
		identifierLabel: 'Halaman / ID Facebook',
		identifierPlaceholder: 'fb.com/halamanbisnis',
		isMono: false
	}
];

export function getChannelProviderMeta(provider: ChannelProvider): ChannelProviderMeta {
	return CHANNEL_PROVIDERS.find((item) => item.id === provider) ?? CHANNEL_PROVIDERS[0];
}

export const TIMEZONE_OPTIONS = [
	{ value: 'Asia/Jakarta', label: 'Asia/Jakarta (WIB, UTC+7)' },
	{ value: 'Asia/Makassar', label: 'Asia/Makassar (WITA, UTC+8)' },
	{ value: 'Asia/Jayapura', label: 'Asia/Jayapura (WIT, UTC+9)' }
] as const;

export const DUMMY_WORKSPACE_SETTINGS: WorkspaceSettings = {
	workspaceName: 'Chat Bre Indonesia',
	timezone: 'Asia/Jakarta',
	roundRobin: true,
	afterHoursAutoReply: true,
	afterHoursSchedule: 'Aktif Senin–Jumat pukul 17:00 – 08:00 WIB.',
	businessDays: [1, 2, 3, 4, 5],
	businessStartTime: '08:00',
	businessEndTime: '17:00',
	afterHoursReplyMessage:
		'Terima kasih telah menghubungi kami. Tim kami akan segera membalas pada jam kerja berikutnya.',
	afterHoursReplyCooldownMinutes: 60,
	notificationSchedule: {
		enabled: false,
		days: [1, 2, 3, 4, 5],
		startTime: '08:00',
		endTime: '17:00',
		timezone: 'Asia/Jakarta',
		inAppEnabled: true,
		notifyOnAssignedIndividual: true,
		notifyOnAssignedTeam: true
	},
	webhookUrl: 'https://api.chatbre.id/v1/webhooks/incoming',
	channels: [
		{
			id: 'ch-wa-1',
			provider: 'whatsapp',
			accountName: 'WhatsApp CS Utama',
			identifier: '+62 811-9000-4421',
			assignedTeam: 'Customer Support',
			connected: true
		},
		{
			id: 'ch-wa-2',
			provider: 'whatsapp',
			accountName: 'WhatsApp Sales Korporat',
			identifier: '+62 811-9000-8872',
			assignedTeam: 'Sales & Penawaran',
			connected: true
		},
		{
			id: 'ch-email-1',
			provider: 'email',
			accountName: 'Email Support Resmi',
			identifier: 'support@chatbre.id',
			assignedTeam: 'Customer Support',
			connected: true
		},
		{
			id: 'ch-ig-1',
			provider: 'instagram',
			accountName: 'Instagram Official',
			identifier: '@chatbre.id',
			assignedTeam: 'Sales & Penawaran',
			connected: true
		},
		{
			id: 'ch-fb-1',
			provider: 'facebook',
			accountName: 'Facebook Page Indonesia',
			identifier: 'fb.com/chatbre.indonesia',
			assignedTeam: 'Customer Support',
			connected: false
		}
	],
	odoo: {
		connected: true,
		url: 'https://erp.chatbre.id',
		database: 'chatbre_prod',
		username: 'integration@chatbre.id',
		apiKey: 'odoo_live_9f8a7b6c5d4e3f2a1b',
		syncContacts: true,
		syncSalesOrders: true,
		lastSync: 'Hari ini, 10:40 WIB'
	},
	notifications: [
		{
			id: 'notif-sound',
			title: 'Suara Pesan Baru',
			description: 'Putar nada notifikasi saat percakapan baru masuk ke kotak masuk.',
			enabled: true
		},
		{
			id: 'notif-desktop',
			title: 'Notifikasi Browser Desktop',
			description: 'Tampilkan popup notifikasi saat tab Chat Bre berjalan di latar belakang.',
			enabled: true
		},
		{
			id: 'notif-sla',
			title: 'Peringatan SLA Menunggu',
			description: 'Beri peringatan jika pesan pelanggan belum dibalas lebih dari 10 menit.',
			enabled: true
		},
		{
			id: 'notif-digest',
			title: 'Ringkasan Harian via Email',
			description: 'Kirim rekap performa percakapan setiap hari pukul 18:00 WIB.',
			enabled: false
		}
	]
};

export interface ProfileData {
	fullName: string;
	initials: string;
	email: string;
	phone: string;
	role: string;
	team: string;
	status: 'Online' | 'Sibuk' | 'Offline';
	twoFactorEnabled: boolean;
	stats: {
		resolved: string;
		rating: string;
		responseTime: string;
	};
}

export const DUMMY_PROFILE_DATA: ProfileData = {
	fullName: 'Raka Pratama',
	initials: 'RP',
	email: 'raka@chatbre.id',
	phone: '+62 811-2233-4455',
	role: 'Lead Customer Support',
	team: 'Tim Jakarta',
	status: 'Online',
	twoFactorEnabled: true,
	stats: {
		resolved: '148',
		rating: '98%',
		responseTime: '2m'
	}
};
