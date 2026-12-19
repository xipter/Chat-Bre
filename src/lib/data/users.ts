export type UserRole = 'Admin' | 'Supervisor' | 'Agen';
export type UserStatus = 'Online' | 'Sibuk' | 'Offline';

export interface WorkspaceUser {
	id: string;
	name: string;
	initials: string;
	email: string;
	role: UserRole;
	team: string;
	status: UserStatus;
	isActive: boolean;
	isOwner?: boolean;
}

export const DUMMY_USERS: WorkspaceUser[] = [
	{
		id: 'usr-raka',
		name: 'Raka Pratama',
		initials: 'RP',
		email: 'raka@chatbre.id',
		role: 'Admin',
		team: 'Customer Support',
		status: 'Online',
		isActive: true,
		isOwner: true
	},
	{
		id: 'usr-citra',
		name: 'Citra Lestari',
		initials: 'CL',
		email: 'citra@chatbre.id',
		role: 'Supervisor',
		team: 'Customer Support',
		status: 'Online',
		isActive: true
	},
	{
		id: 'usr-bagas',
		name: 'Bagas Wijaya',
		initials: 'BW',
		email: 'bagas@chatbre.id',
		role: 'Agen',
		team: 'Billing & Finance',
		status: 'Sibuk',
		isActive: true
	},
	{
		id: 'usr-tari',
		name: 'Tari Kusuma',
		initials: 'TK',
		email: 'tari@chatbre.id',
		role: 'Agen',
		team: 'Sales & Penawaran',
		status: 'Online',
		isActive: true
	},
	{
		id: 'usr-hendra',
		name: 'Hendra Gunawan',
		initials: 'HG',
		email: 'hendra@chatbre.id',
		role: 'Agen',
		team: 'Teknis & Eskalasi',
		status: 'Offline',
		isActive: true
	}
];

export const AVAILABLE_TEAMS = [
	'Customer Support',
	'Sales & Penawaran',
	'Billing & Finance',
	'Teknis & Eskalasi'
] as const;

export function roleBadgeVariant(role: UserRole): 'brand' | 'secondary' | 'muted' {
	if (role === 'Admin') return 'brand';
	if (role === 'Supervisor') return 'secondary';
	return 'muted';
}

export function statusBadgeVariant(status: UserStatus): 'success' | 'warning' | 'muted' {
	if (status === 'Online') return 'success';
	if (status === 'Sibuk') return 'warning';
	return 'muted';
}
