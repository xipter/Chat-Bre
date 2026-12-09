export type RoutingMode = 'Round-Robin' | 'Manual';

export interface TeamMemberAvatar {
	name: string;
	initials: string;
}

export interface TeamItem {
	id: string;
	name: string;
	description: string;
	icon: string;
	iconTone: 'success' | 'brand' | 'warning' | 'muted';
	routing: RoutingMode;
	onlineCount: number;
	totalAgents: number;
	activeChats: number;
	members: TeamMemberAvatar[];
}

export const DUMMY_TEAMS: TeamItem[] = [
	{
		id: 'team-cs',
		name: 'Customer Support',
		description: 'Penanganan pertanyaan umum & status pesanan',
		icon: 'material-symbols:support-agent',
		iconTone: 'success',
		routing: 'Round-Robin',
		onlineCount: 4,
		totalAgents: 5,
		activeChats: 12,
		members: [
			{ name: 'Raka Pratama', initials: 'RP' },
			{ name: 'Citra Lestari', initials: 'CL' },
			{ name: 'Nadia Putri', initials: 'NP' }
		]
	},
	{
		id: 'team-sales',
		name: 'Sales & Penawaran',
		description: 'Konsultasi paket korporat & demo produk',
		icon: 'material-symbols:storefront-outline',
		iconTone: 'brand',
		routing: 'Round-Robin',
		onlineCount: 3,
		totalAgents: 3,
		activeChats: 7,
		members: [
			{ name: 'Tari Kusuma', initials: 'TK' },
			{ name: 'Raka Pratama', initials: 'RP' }
		]
	},
	{
		id: 'team-billing',
		name: 'Billing & Finance',
		description: 'Verifikasi pembayaran, faktur, dan pengembalian dana',
		icon: 'material-symbols:receipt-long-outline',
		iconTone: 'warning',
		routing: 'Manual',
		onlineCount: 2,
		totalAgents: 2,
		activeChats: 3,
		members: [
			{ name: 'Bagas Wijaya', initials: 'BW' },
			{ name: 'Citra Lestari', initials: 'CL' }
		]
	},
	{
		id: 'team-tech',
		name: 'Teknis & Eskalasi',
		description: 'Penanganan kendala API dan integrasi webhook',
		icon: 'material-symbols:engineering-outline',
		iconTone: 'muted',
		routing: 'Round-Robin',
		onlineCount: 2,
		totalAgents: 3,
		activeChats: 2,
		members: [
			{ name: 'Hendra Gunawan', initials: 'HG' },
			{ name: 'Raka Pratama', initials: 'RP' }
		]
	}
];
