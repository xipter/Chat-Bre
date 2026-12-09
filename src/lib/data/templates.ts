export type TemplateCategory = 'Umum' | 'Pengiriman' | 'Pembayaran';

export interface MessageTemplateItem {
	id: string;
	shortcut: string;
	title: string;
	body: string;
	category: TemplateCategory;
	usageCount: number;
	tone: 'success' | 'brand' | 'warning';
}

export const DUMMY_MESSAGE_TEMPLATES: MessageTemplateItem[] = [
	{
		id: 'tpl-salam',
		shortcut: '/salam',
		title: 'Salam Pembuka Pelanggan',
		body: 'Halo Kak {nama}, terima kasih sudah menghubungi Chat Bre. Ada yang bisa kami bantu hari ini?',
		category: 'Umum',
		usageCount: 142,
		tone: 'success'
	},
	{
		id: 'tpl-resi',
		shortcut: '/resi',
		title: 'Info Resi Pengiriman',
		body: 'Pesanan {no_order} sudah dikirim via {kurir} dengan nomor resi {no_resi}. Silakan pantau berkala ya Kak.',
		category: 'Pengiriman',
		usageCount: 98,
		tone: 'brand'
	},
	{
		id: 'tpl-bayar',
		shortcut: '/bayar',
		title: 'Konfirmasi Pembayaran',
		body: 'Pembayaran sebesar {nominal} untuk {no_order} telah kami terima. Tim kami segera memproses pesanan.',
		category: 'Pembayaran',
		usageCount: 76,
		tone: 'success'
	},
	{
		id: 'tpl-jadwal',
		shortcut: '/jadwal',
		title: 'Luar Jam Operasional',
		body: 'Terima kasih telah menghubungi kami. Pesan Kakak akan kami balas mulai pukul 08:00 WIB besok pagi.',
		category: 'Umum',
		usageCount: 54,
		tone: 'warning'
	},
	{
		id: 'tpl-penawaran',
		shortcut: '/penawaran',
		title: 'Penawaran Paket Tim',
		body: 'Berikut rincian harga khusus untuk {jumlah_lisensi} kursi tim. Beritahu kami jika ingin menjadwalkan demo.',
		category: 'Pembayaran',
		usageCount: 39,
		tone: 'brand'
	},
	{
		id: 'tpl-selesai',
		shortcut: '/selesai',
		title: 'Penutup Percakapan',
		body: 'Senang bisa membantu, Kak {nama}. Jangan ragu menghubungi kami kembali jika ada kendala lain ya.',
		category: 'Pengiriman',
		usageCount: 115,
		tone: 'success'
	}
];
