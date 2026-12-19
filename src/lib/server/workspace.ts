import { redirect } from '@sveltejs/kit';
import type { ChatChannel, ChatStatus } from '#lib/data/inbox.js';
import type { ContactSegment } from '#lib/data/contacts.js';
import type { RoutingMode } from '#lib/data/teams.js';
import type { TemplateCategory } from '#lib/data/templates.js';
import type { UserRole, UserStatus } from '#lib/data/users.js';
import type { Database } from '#lib/types/database.types.js';

export type WorkspaceRow = Database['public']['Tables']['workspaces']['Row'];
export type ProfileRow = Database['public']['Tables']['profiles']['Row'];
export type WorkspaceRoleDb = 'owner' | 'admin' | 'supervisor' | 'agent';

export interface ActiveWorkspaceContext {
	userId: string;
	workspaceId: number;
	role: WorkspaceRoleDb;
	jobTitle: string;
	workspace: WorkspaceRow;
	profile: ProfileRow;
}

export function buildInitials(name: string): string {
	const parts = name
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2);
	return parts.map((part) => part[0]?.toUpperCase() ?? '').join('') || 'CB';
}

export async function getActiveWorkspaceContext(
	locals: App.Locals
): Promise<ActiveWorkspaceContext | null> {
	const userId = locals.claims?.sub;
	if (!userId) return null;

	const [{ data: membership }, { data: profile }] = await Promise.all([
		locals.supabase
			.from('workspace_members')
			.select('workspace_id, role, job_title')
			.eq('user_id', userId)
			.order('created_at', { ascending: true })
			.limit(1)
			.maybeSingle(),
		locals.supabase.from('profiles').select('*').eq('id', userId).maybeSingle()
	]);

	if (!membership || !profile) return null;

	const { data: workspace } = await locals.supabase
		.from('workspaces')
		.select('*')
		.eq('id', membership.workspace_id)
		.maybeSingle();

	if (!workspace) return null;

	return {
		userId,
		workspaceId: workspace.id,
		role: membership.role as WorkspaceRoleDb,
		jobTitle: membership.job_title,
		workspace,
		profile
	};
}

export async function requireWorkspaceContext(
	locals: App.Locals
): Promise<ActiveWorkspaceContext> {
	const ctx = await getActiveWorkspaceContext(locals);
	if (!ctx) {
		if (locals.claims) {
			await locals.supabase.auth.signOut();
		}
		redirect(303, '/auth/login');
	}
	return ctx;
}

export function isWorkspaceAdmin(role: WorkspaceRoleDb): boolean {
	return role === 'owner' || role === 'admin';
}

export function isWorkspaceManager(role: WorkspaceRoleDb): boolean {
	return role === 'owner' || role === 'admin' || role === 'supervisor';
}

// ---------------------------------------------------------------------------
// Domain mappers (Postgres <-> UI)
// ---------------------------------------------------------------------------

export function dbChannelToUi(channel: string): ChatChannel {
	if (channel === 'whatsapp') return 'WhatsApp';
	if (channel === 'instagram') return 'Instagram';
	if (channel === 'email') return 'Email';
	if (channel === 'facebook') return 'Facebook';
	return 'Web Chat';
}

export function uiChannelToDb(
	channel: string
): 'whatsapp' | 'instagram' | 'email' | 'facebook' | 'web_chat' {
	if (channel === 'WhatsApp') return 'whatsapp';
	if (channel === 'Instagram') return 'instagram';
	if (channel === 'Email') return 'email';
	if (channel === 'Facebook') return 'facebook';
	return 'web_chat';
}

export function dbStatusToUi(status: string): ChatStatus {
	if (status === 'resolved') return 'selesai';
	if (status === 'pending') return 'menunggu';
	return 'aktif';
}

export function uiStatusToDb(status: string): 'active' | 'pending' | 'resolved' {
	if (status === 'selesai') return 'resolved';
	if (status === 'menunggu') return 'pending';
	return 'active';
}

export function dbSegmentToUi(segment: string): ContactSegment {
	if (segment === 'vip') return 'VIP';
	if (segment === 'prospek') return 'Prospek';
	return 'Pelanggan';
}

export function uiSegmentToDb(segment: string): 'vip' | 'pelanggan' | 'prospek' {
	if (segment === 'VIP') return 'vip';
	if (segment === 'Prospek') return 'prospek';
	return 'pelanggan';
}

export function dbCategoryToUi(category: string): TemplateCategory {
	if (category === 'pengiriman') return 'Pengiriman';
	if (category === 'pembayaran') return 'Pembayaran';
	return 'Umum';
}

export function uiCategoryToDb(category: string): 'umum' | 'pengiriman' | 'pembayaran' {
	if (category === 'Pengiriman') return 'pengiriman';
	if (category === 'Pembayaran') return 'pembayaran';
	return 'umum';
}

export function dbRoleToUi(role: string): UserRole {
	if (role === 'owner' || role === 'admin') return 'Admin';
	if (role === 'supervisor') return 'Supervisor';
	return 'Agen';
}

export function uiRoleToDb(role: string): 'admin' | 'supervisor' | 'agent' {
	if (role === 'Admin') return 'admin';
	if (role === 'Supervisor') return 'supervisor';
	return 'agent';
}

export function dbPresenceToUi(status: string): UserStatus {
	if (status === 'busy') return 'Sibuk';
	if (status === 'offline') return 'Offline';
	return 'Online';
}

export function uiPresenceToDb(status: string): 'online' | 'busy' | 'offline' {
	if (status === 'Sibuk') return 'busy';
	if (status === 'Offline') return 'offline';
	return 'online';
}

export function dbRoutingToUi(routing: string): RoutingMode {
	return routing === 'manual' ? 'Manual' : 'Round-Robin';
}

export function uiRoutingToDb(routing: string): 'round_robin' | 'manual' {
	return routing === 'Manual' ? 'manual' : 'round_robin';
}

// ---------------------------------------------------------------------------
// Date/Time formatting (WIB / Workspace timezone)
// ---------------------------------------------------------------------------

function getDayKey(date: Date, timeZone: string): string {
	return new Intl.DateTimeFormat('en-CA', {
		timeZone,
		year: 'numeric',
		month: '2-digit',
		day: '2-digit'
	}).format(date);
}

export function formatTimeHm(iso: string | null | undefined, timeZone = 'Asia/Jakarta'): string {
	if (!iso) return '--:--';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return '--:--';
	return new Intl.DateTimeFormat('id-ID', {
		timeZone,
		hour: '2-digit',
		minute: '2-digit',
		hour12: false
	})
		.format(date)
		.replace('.', ':');
}

export function formatDateLabel(
	iso: string | null | undefined,
	timeZone = 'Asia/Jakarta'
): string {
	if (!iso) return 'Hari Ini';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return 'Hari Ini';

	const now = new Date();
	const targetKey = getDayKey(date, timeZone);
	const todayKey = getDayKey(now, timeZone);
	const yesterdayKey = getDayKey(new Date(now.getTime() - 86_400_000), timeZone);

	if (targetKey === todayKey) return 'Hari Ini';
	if (targetKey === yesterdayKey) return 'Kemarin';

	return new Intl.DateTimeFormat('id-ID', {
		timeZone,
		day: 'numeric',
		month: 'short'
	}).format(date);
}

export function formatInboxTime(
	iso: string | null | undefined,
	timeZone = 'Asia/Jakarta'
): string {
	const label = formatDateLabel(iso, timeZone);
	if (label === 'Hari Ini') return formatTimeHm(iso, timeZone);
	return label;
}

export function formatLastInteraction(
	iso: string | null | undefined,
	timeZone = 'Asia/Jakarta'
): string {
	if (!iso) return 'Belum ada interaksi';
	const date = new Date(iso);
	if (Number.isNaN(date.getTime())) return 'Belum ada interaksi';

	const label = formatDateLabel(iso, timeZone);
	const hm = formatTimeHm(iso, timeZone);
	if (label === 'Hari Ini') return `Hari ini, ${hm}`;
	if (label === 'Kemarin') return `Kemarin, ${hm}`;
	return `${label}, ${hm}`;
}
