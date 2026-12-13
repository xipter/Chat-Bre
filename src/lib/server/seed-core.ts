import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '../types/database.types.js';

export interface BootstrapOptions {
	adminEmail: string;
	adminPassword: string;
	adminName?: string;
	workspaceName?: string;
	workspaceSlug?: string;
	seedInitialData?: boolean;
}

export interface BootstrapResult {
	adminUserId: string;
	adminCreated: boolean;
	workspaceId: number;
	workspaceCreated: boolean;
	starterDataSeeded: boolean;
}

function buildInitials(name: string): string {
	const parts = name
		.trim()
		.split(/\s+/)
		.filter(Boolean)
		.slice(0, 2);
	return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || 'CB';
}

async function findAuthUserIdByEmail(
	admin: SupabaseClient<Database>,
	email: string
): Promise<string | null> {
	const normalized = email.trim().toLowerCase();

	// Fast path: check profiles table first
	const { data: profile } = await admin
		.from('profiles')
		.select('id')
		.ilike('email', normalized)
		.limit(1)
		.maybeSingle();

	if (profile?.id) {
		return profile.id;
	}

	// Fallback: check auth.users directly in case profile trigger wasn't present when user was created
	const { data, error } = await admin.auth.admin.listUsers({ page: 1, perPage: 200 });
	if (error) {
		throw new Error(`Failed to list auth users: ${error.message}`);
	}

	const match = data.users.find((u) => u.email?.toLowerCase() === normalized);
	return match?.id ?? null;
}

/**
 * Idempotently bootstraps the initial admin user, default workspace, owner membership,
 * and (optionally) starter Chat Bre data on first run.
 */
export async function bootstrapChatBre(
	admin: SupabaseClient<Database>,
	options: BootstrapOptions
): Promise<BootstrapResult> {
	const adminEmail = options.adminEmail.trim().toLowerCase();
	const adminPassword = options.adminPassword;
	const adminName = options.adminName?.trim() || 'Admin Chat Bre';
	const workspaceName = options.workspaceName?.trim() || 'Chat Bre Indonesia';
	const workspaceSlug = options.workspaceSlug?.trim() || 'chat-bre';
	const seedInitialData = options.seedInitialData ?? false;

	if (!adminEmail || !adminPassword) {
		throw new Error('adminEmail and adminPassword are required for bootstrap.');
	}

	// 1. Ensure initial admin Auth user exists (never overwrite password if already exists)
	let adminUserId = await findAuthUserIdByEmail(admin, adminEmail);
	let adminCreated = false;

	if (!adminUserId) {
		const { data, error } = await admin.auth.admin.createUser({
			email: adminEmail,
			password: adminPassword,
			email_confirm: true,
			user_metadata: {
				full_name: adminName
			}
		});

		if (error) {
			// Handle concurrent startup race cleanly
			adminUserId = await findAuthUserIdByEmail(admin, adminEmail);
			if (!adminUserId) {
				throw new Error(`Failed to create initial admin user: ${error.message}`);
			}
		} else {
			adminUserId = data.user.id;
			adminCreated = true;
		}
	}

	// Ensure profile row exists and has clean initials/phone
	await admin.from('profiles').upsert(
		{
			id: adminUserId,
			email: adminEmail,
			full_name: adminName,
			initials: buildInitials(adminName),
			phone: '+62 811-2233-4455',
			presence_status: 'online'
		},
		{ onConflict: 'id', ignoreDuplicates: true }
	);

	// 2. Ensure default workspace exists
	let workspaceCreated = false;
	let { data: workspace } = await admin
		.from('workspaces')
		.select('id')
		.eq('slug', workspaceSlug)
		.maybeSingle();

	if (!workspace) {
		const { data: insertedWs, error: wsError } = await admin
			.from('workspaces')
			.insert({
				name: workspaceName,
				slug: workspaceSlug,
				timezone: 'Asia/Jakarta',
				round_robin_enabled: true,
				after_hours_auto_reply: true,
				after_hours_schedule: 'Aktif Senin–Jumat pukul 17:00 – 08:00 WIB.',
				webhook_url: 'https://api.chatbre.id/v1/webhooks/incoming',
				created_by: adminUserId
			})
			.select('id')
			.single();

		if (wsError) {
			const retry = await admin
				.from('workspaces')
				.select('id')
				.eq('slug', workspaceSlug)
				.single();
			if (retry.error || !retry.data) {
				throw new Error(`Failed to create workspace: ${wsError.message}`);
			}
			workspace = retry.data;
		} else {
			workspace = insertedWs;
			workspaceCreated = true;
		}
	}

	const workspaceId = workspace.id;

	// 3. Ensure admin is workspace owner + has notification preferences
	await admin.from('workspace_members').upsert(
		{
			workspace_id: workspaceId,
			user_id: adminUserId,
			role: 'owner',
			job_title: 'Lead Customer Support'
		},
		{ onConflict: 'workspace_id,user_id', ignoreDuplicates: true }
	);

	await admin.from('user_notification_preferences').upsert(
		{
			user_id: adminUserId,
			workspace_id: workspaceId,
			sound_enabled: true,
			desktop_enabled: true,
			sla_warning_enabled: true,
			daily_digest_enabled: false
		},
		{ onConflict: 'user_id,workspace_id', ignoreDuplicates: true }
	);

	// 4. Optional starter Chat Bre data (only once when workspace is empty)
	let starterDataSeeded = false;
	if (seedInitialData) {
		const [{ count: teamCount }, { count: contactCount }] = await Promise.all([
			admin
				.from('teams')
				.select('id', { count: 'exact', head: true })
				.eq('workspace_id', workspaceId),
			admin
				.from('contacts')
				.select('id', { count: 'exact', head: true })
				.eq('workspace_id', workspaceId)
		]);

		if ((teamCount ?? 0) === 0 && (contactCount ?? 0) === 0) {
			await seedWorkspaceStarterData(admin, workspaceId, adminUserId);
			starterDataSeeded = true;
		}
	}

	return {
		adminUserId,
		adminCreated,
		workspaceId,
		workspaceCreated,
		starterDataSeeded
	};
}

async function seedWorkspaceStarterData(
	admin: SupabaseClient<Database>,
	workspaceId: number,
	adminUserId: string
): Promise<void> {
	// 4.1 Teams
	const { data: teams, error: teamsError } = await admin
		.from('teams')
		.insert([
			{
				workspace_id: workspaceId,
				name: 'Customer Support',
				description: 'Penanganan pertanyaan umum & status pesanan',
				icon: 'material-symbols:support-agent',
				icon_tone: 'success',
				routing_mode: 'round_robin'
			},
			{
				workspace_id: workspaceId,
				name: 'Sales & Penawaran',
				description: 'Konsultasi paket korporat & demo produk',
				icon: 'material-symbols:storefront-outline',
				icon_tone: 'brand',
				routing_mode: 'round_robin'
			},
			{
				workspace_id: workspaceId,
				name: 'Billing & Finance',
				description: 'Verifikasi pembayaran, faktur, dan pengembalian dana',
				icon: 'material-symbols:receipt-long-outline',
				icon_tone: 'warning',
				routing_mode: 'manual'
			},
			{
				workspace_id: workspaceId,
				name: 'Teknis & Eskalasi',
				description: 'Penanganan kendala API dan integrasi webhook',
				icon: 'material-symbols:engineering-outline',
				icon_tone: 'muted',
				routing_mode: 'round_robin'
			}
		])
		.select('id, name');

	if (teamsError || !teams) {
		throw new Error(`Failed to seed teams: ${teamsError?.message}`);
	}

	const teamByName = new Map(teams.map((t) => [t.name, t.id]));
	const csTeamId = teamByName.get('Customer Support') ?? null;
	const salesTeamId = teamByName.get('Sales & Penawaran') ?? null;
	const billingTeamId = teamByName.get('Billing & Finance') ?? null;

	// Link initial admin to Customer Support & Sales
	const teamMemberships = [csTeamId, salesTeamId]
		.filter((id): id is number => id !== null)
		.map((teamId) => ({
			team_id: teamId,
			user_id: adminUserId,
			workspace_id: workspaceId
		}));

	if (teamMemberships.length > 0) {
		await admin.from('team_members').insert(teamMemberships);
	}

	// 4.2 Channels
	const { data: channels, error: channelsError } = await admin
		.from('channels')
		.insert([
			{
				workspace_id: workspaceId,
				provider: 'whatsapp',
				account_name: 'WhatsApp CS Utama',
				identifier: '+62 811-9000-4421',
				assigned_team_id: csTeamId,
				is_connected: true
			},
			{
				workspace_id: workspaceId,
				provider: 'whatsapp',
				account_name: 'WhatsApp Sales Korporat',
				identifier: '+62 811-9000-8872',
				assigned_team_id: salesTeamId,
				is_connected: true
			},
			{
				workspace_id: workspaceId,
				provider: 'email',
				account_name: 'Email Support Resmi',
				identifier: 'support@chatbre.id',
				assigned_team_id: csTeamId,
				is_connected: true
			},
			{
				workspace_id: workspaceId,
				provider: 'instagram',
				account_name: 'Instagram Official',
				identifier: '@chatbre.id',
				assigned_team_id: salesTeamId,
				is_connected: true
			},
			{
				workspace_id: workspaceId,
				provider: 'facebook',
				account_name: 'Facebook Page Indonesia',
				identifier: 'fb.com/chatbre.indonesia',
				assigned_team_id: csTeamId,
				is_connected: false
			}
		])
		.select('id, provider, account_name');

	if (channelsError || !channels) {
		throw new Error(`Failed to seed channels: ${channelsError?.message}`);
	}

	const waCsChannelId =
		channels.find((c) => c.account_name === 'WhatsApp CS Utama')?.id ?? null;
	const igChannelId = channels.find((c) => c.provider === 'instagram')?.id ?? null;

	// 4.3 Contacts
	const { data: contacts, error: contactsError } = await admin
		.from('contacts')
		.insert([
			{
				workspace_id: workspaceId,
				name: 'Nadia Putri',
				initials: 'NP',
				city: 'Jakarta Selatan',
				phone: '+62 812-8840-2190',
				email: 'nadia.putri@gmail.com',
				primary_channel: 'whatsapp',
				segment: 'vip',
				is_online: true
			},
			{
				workspace_id: workspaceId,
				name: 'Budi Santoso',
				initials: 'BS',
				city: 'Bandung',
				phone: '+62 813-4421-9088',
				email: 'budi.santoso@yahoo.com',
				primary_channel: 'instagram',
				segment: 'pelanggan',
				is_online: false
			},
			{
				workspace_id: workspaceId,
				name: 'Sinta Maharani',
				initials: 'SM',
				city: 'Surabaya',
				phone: '+62 857-1190-3345',
				email: 'sinta@maharanicraft.id',
				primary_channel: 'web_chat',
				segment: 'prospek',
				is_online: true
			},
			{
				workspace_id: workspaceId,
				name: 'Dimas Kurniawan',
				initials: 'DK',
				city: 'Yogyakarta',
				phone: '+62 821-7760-5412',
				email: 'dimas.k@outlook.com',
				primary_channel: 'whatsapp',
				segment: 'pelanggan',
				is_online: false
			},
			{
				workspace_id: workspaceId,
				name: 'PT Maju Bersama',
				initials: 'MB',
				city: 'Tangerang',
				phone: '+62 21-5590-8100',
				email: 'finance@majubersama.co.id',
				primary_channel: 'web_chat',
				segment: 'vip',
				is_online: false
			}
		])
		.select('id, name');

	if (contactsError || !contacts) {
		throw new Error(`Failed to seed contacts: ${contactsError?.message}`);
	}

	const contactByName = new Map(contacts.map((c) => [c.name, c.id]));

	// 4.4 Conversations & Messages
	const now = Date.now();
	const minsAgo = (m: number) => new Date(now - m * 60_000).toISOString();

	const conversationDefs: Array<{
		contactName: string;
		channelId: number | null;
		channelType: 'whatsapp' | 'instagram' | 'web_chat';
		teamId: number | null;
		status: 'active' | 'pending' | 'resolved';
		finalUnreadCount: number;
		messages: Array<{
			senderType: 'customer' | 'agent';
			body: string;
			createdAt: string;
			isRead: boolean;
			orderContext?: { title: string; subtitle: string; status: string };
		}>;
	}> = [
		{
			contactName: 'Nadia Putri',
			channelId: waCsChannelId,
			channelType: 'whatsapp',
			teamId: csTeamId,
			status: 'active',
			finalUnreadCount: 2,
			messages: [
				{
					senderType: 'customer',
					body: 'Halo tim Chat Bre, saya mau menanyakan status pesanan saya kemarin sore. Berikut detail transaksinya ya.',
					createdAt: minsAgo(24),
					isRead: true,
					orderContext: {
						title: 'Pesanan #INV-2048',
						subtitle: 'Paket Bundling Pro • Rp 450.000',
						status: 'Dikemas'
					}
				},
				{
					senderType: 'agent',
					body: 'Halo Kak Nadia, terima kasih sudah menghubungi kami. Pesanan #INV-2048 sudah selesai dikemas dan sedang menunggu kurir penjemputan pukul 11:00 WIB.',
					createdAt: minsAgo(20),
					isRead: true
				},
				{
					senderType: 'customer',
					body: 'Apakah nomor resi pengiriman #INV-2048 sudah keluar? Nanti bisa langsung diinfokan di sini ya kak.',
					createdAt: minsAgo(15),
					isRead: false
				}
			]
		},
		{
			contactName: 'Budi Santoso',
			channelId: igChannelId,
			channelType: 'instagram',
			teamId: csTeamId,
			status: 'active',
			finalUnreadCount: 1,
			messages: [
				{
					senderType: 'customer',
					body: 'Halo min, saya sudah transfer untuk orderan #INV-2051 via BCA ya.',
					createdAt: minsAgo(45),
					isRead: true,
					orderContext: {
						title: 'Pesanan #INV-2051',
						subtitle: 'Starter Kit Omnichannel • Rp 299.000',
						status: 'Verifikasi'
					}
				},
				{
					senderType: 'customer',
					body: 'Bukti transfer sudah saya kirim.',
					createdAt: minsAgo(40),
					isRead: false
				}
			]
		},
		{
			contactName: 'Sinta Maharani',
			channelId: null,
			channelType: 'web_chat',
			teamId: salesTeamId,
			status: 'active',
			finalUnreadCount: 1,
			messages: [
				{
					senderType: 'customer',
					body: 'Selamat pagi, kami dari Maharani Craft sedang mencari solusi kotak masuk omnichannel untuk tim CS.',
					createdAt: minsAgo(75),
					isRead: true
				},
				{
					senderType: 'agent',
					body: 'Selamat pagi Kak Sinta! Senang sekali mendengar kabar dari Maharani Craft. Boleh dibantu infokan perkiraan jumlah agen yang akan aktif?',
					createdAt: minsAgo(70),
					isRead: true
				},
				{
					senderType: 'customer',
					body: 'Minta penawaran untuk 25 lisensi tim.',
					createdAt: minsAgo(65),
					isRead: false
				}
			]
		},
		{
			contactName: 'Dimas Kurniawan',
			channelId: waCsChannelId,
			channelType: 'whatsapp',
			teamId: csTeamId,
			status: 'resolved',
			finalUnreadCount: 0,
			messages: [
				{
					senderType: 'customer',
					body: 'Halo kak, saya belum menerima email reset password untuk akun admin.',
					createdAt: minsAgo(120),
					isRead: true
				},
				{
					senderType: 'agent',
					body: 'Halo Kak Dimas, tautan reset password baru sudah kami kirimkan ulang ke dimas.k@outlook.com ya. Mohon cek folder inbox atau spam.',
					createdAt: minsAgo(115),
					isRead: true
				},
				{
					senderType: 'customer',
					body: 'Terima kasih, akun sudah bisa login.',
					createdAt: minsAgo(105),
					isRead: true
				}
			]
		},
		{
			contactName: 'PT Maju Bersama',
			channelId: null,
			channelType: 'web_chat',
			teamId: billingTeamId,
			status: 'pending',
			finalUnreadCount: 0,
			messages: [
				{
					senderType: 'customer',
					body: 'Halo tim billing, mohon bantu kirimkan ulang faktur pajak dan invoice langganan bulan Desember ya.',
					createdAt: minsAgo(60 * 22),
					isRead: true
				},
				{
					senderType: 'customer',
					body: 'Invoice Desember dikirim ke email finance.',
					createdAt: minsAgo(60 * 21),
					isRead: true
				}
			]
		}
	];

	for (const def of conversationDefs) {
		const contactId = contactByName.get(def.contactName);
		if (!contactId) continue;

		const { data: conv, error: convError } = await admin
			.from('conversations')
			.insert({
				workspace_id: workspaceId,
				contact_id: contactId,
				channel_id: def.channelId,
				channel_type: def.channelType,
				assigned_team_id: def.teamId,
				assigned_agent_id: adminUserId,
				status: def.status,
				resolved_at: def.status === 'resolved' ? minsAgo(100) : null
			})
			.select('id')
			.single();

		if (convError || !conv) {
			throw new Error(`Failed to seed conversation (${def.contactName}): ${convError?.message}`);
		}

		for (const msg of def.messages) {
			const { error: msgError } = await admin.from('messages').insert({
				workspace_id: workspaceId,
				conversation_id: conv.id,
				sender_type: msg.senderType,
				sender_agent_id: msg.senderType === 'agent' ? adminUserId : null,
				body: msg.body,
				order_context: msg.orderContext ?? null,
				is_read: msg.isRead,
				created_at: msg.createdAt
			});

			if (msgError) {
				throw new Error(`Failed to seed message (${def.contactName}): ${msgError.message}`);
			}
		}

		// Sync final expected unread count after trigger runs
		await admin
			.from('conversations')
			.update({ unread_count: def.finalUnreadCount })
			.eq('id', conv.id);
	}

	// 4.5 Message Templates
	const { error: tplError } = await admin.from('message_templates').insert([
		{
			workspace_id: workspaceId,
			shortcut: '/salam',
			title: 'Salam Pembuka Pelanggan',
			body: 'Halo Kak {nama}, terima kasih sudah menghubungi Chat Bre. Ada yang bisa kami bantu hari ini?',
			category: 'umum',
			tone: 'success',
			is_featured: true,
			usage_count: 142,
			created_by: adminUserId
		},
		{
			workspace_id: workspaceId,
			shortcut: '/resi',
			title: 'Info Resi Pengiriman',
			body: 'Pesanan {no_order} sudah dikirim via {kurir} dengan nomor resi {no_resi}. Silakan pantau berkala ya Kak.',
			category: 'pengiriman',
			tone: 'brand',
			is_featured: true,
			usage_count: 98,
			created_by: adminUserId
		},
		{
			workspace_id: workspaceId,
			shortcut: '/bayar',
			title: 'Konfirmasi Pembayaran',
			body: 'Pembayaran sebesar {nominal} untuk {no_order} telah kami terima. Tim kami segera memproses pesanan.',
			category: 'pembayaran',
			tone: 'success',
			is_featured: false,
			usage_count: 76,
			created_by: adminUserId
		},
		{
			workspace_id: workspaceId,
			shortcut: '/jadwal',
			title: 'Luar Jam Operasional',
			body: 'Terima kasih telah menghubungi kami. Pesan Kakak akan kami balas mulai pukul 08:00 WIB besok pagi.',
			category: 'umum',
			tone: 'warning',
			is_featured: false,
			usage_count: 54,
			created_by: adminUserId
		},
		{
			workspace_id: workspaceId,
			shortcut: '/penawaran',
			title: 'Penawaran Paket Tim',
			body: 'Berikut rincian harga khusus untuk {jumlah_lisensi} kursi tim. Beritahu kami jika ingin menjadwalkan demo.',
			category: 'pembayaran',
			tone: 'brand',
			is_featured: false,
			usage_count: 39,
			created_by: adminUserId
		},
		{
			workspace_id: workspaceId,
			shortcut: '/selesai',
			title: 'Penutup Percakapan',
			body: 'Senang bisa membantu, Kak {nama}. Jangan ragu menghubungi kami kembali jika ada kendala lain ya.',
			category: 'pengiriman',
			tone: 'success',
			is_featured: false,
			usage_count: 115,
			created_by: adminUserId
		}
	]);

	if (tplError) {
		throw new Error(`Failed to seed templates: ${tplError.message}`);
	}

	// 4.6 Workspace Integration (Odoo starter config, non-secret metadata only)
	const { error: intError } = await admin.from('workspace_integrations').insert({
		workspace_id: workspaceId,
		provider: 'odoo',
		is_connected: false,
		base_url: 'https://erp.chatbre.id',
		database_name: 'chatbre_prod',
		username: 'integration@chatbre.id',
		sync_contacts: true,
		sync_sales_orders: true
	});

	if (intError) {
		throw new Error(`Failed to seed workspace integrations: ${intError.message}`);
	}
}
