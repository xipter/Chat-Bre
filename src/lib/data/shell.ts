export interface NavItem {
	id: string;
	label: string;
	href: string;
	icon: string;
	activeIcon: string;
	unreadCount?: number;
}

export interface ShellUser {
	name: string;
	initials: string;
	email: string;
	role: string;
	team: string;
	status: 'Online' | 'Sibuk' | 'Offline';
	avatarUrl?: string;
}

export const APP_BRAND = {
	name: 'Chat Bre',
	logoIcon: 'material-symbols:forum',
	homeHref: '/'
} as const;

export const MAIN_NAV_ITEMS: NavItem[] = [
	{
		id: 'kotak-masuk',
		label: 'Kotak Masuk',
		href: '/',
		icon: 'material-symbols:inbox-outline',
		activeIcon: 'material-symbols:inbox',
		unreadCount: 4
	},
	{
		id: 'percakapan',
		label: 'Percakapan',
		href: '/percakapan',
		icon: 'material-symbols:chat-bubble-outline',
		activeIcon: 'material-symbols:chat-bubble'
	},
	{
		id: 'kontak',
		label: 'Kontak',
		href: '/kontak',
		icon: 'material-symbols:contacts-outline',
		activeIcon: 'material-symbols:contacts'
	},
	{
		id: 'template-pesan',
		label: 'Template Pesan',
		href: '/template',
		icon: 'material-symbols:quick-phrases-outline',
		activeIcon: 'material-symbols:quick-phrases'
	},
	{
		id: 'team',
		label: 'Team',
		href: '/team',
		icon: 'material-symbols:groups-outline',
		activeIcon: 'material-symbols:groups'
	},
	{
		id: 'pengguna',
		label: 'Pengguna',
		href: '/pengguna',
		icon: 'material-symbols:manage-accounts-outline',
		activeIcon: 'material-symbols:manage-accounts'
	}
];

export const SETTINGS_NAV_ITEM: NavItem = {
	id: 'pengaturan',
	label: 'Pengaturan',
	href: '/pengaturan',
	icon: 'material-symbols:settings-outline',
	activeIcon: 'material-symbols:settings'
};

export const PAGE_TITLES: Record<string, string> = {
	'/': 'Kotak Masuk',
	'/percakapan': 'Percakapan',
	'/kontak': 'Kontak',
	'/template': 'Template Pesan',
	'/team': 'Team',
	'/pengguna': 'Pengguna',
	'/pengaturan': 'Pengaturan',
	'/profile': 'Profile',
	'/auth/login': 'Masuk',
	'/auth/otp': 'Verifikasi OTP',
	'/auth/forgot-password': 'Lupa Kata Sandi',
	'/auth/new-password': 'Kata Sandi Baru'
};

export const DUMMY_CURRENT_USER: ShellUser = {
	name: 'Raka Pratama',
	initials: 'RP',
	email: 'raka@chatbre.id',
	role: 'Lead Customer Support',
	team: 'Tim Jakarta',
	status: 'Online'
};

export function resolvePageTitle(pathname: string): string {
	if (PAGE_TITLES[pathname]) {
		return PAGE_TITLES[pathname];
	}

	const matchedEntry = Object.entries(PAGE_TITLES).find(
		([route]) => route !== '/' && pathname.startsWith(`${route}/`)
	);

	return matchedEntry ? matchedEntry[1] : 'Kotak Masuk';
}
