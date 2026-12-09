import type { ChatChannel } from './inbox.js';

export type ContactSegment = 'VIP' | 'Pelanggan' | 'Prospek';

export interface ContactItem {
	id: string;
	name: string;
	initials: string;
	city: string;
	phone: string;
	email: string;
	channel: ChatChannel;
	segment: ContactSegment;
	lastInteraction: string;
}

export const DUMMY_CONTACTS: ContactItem[] = [
	{
		id: 'contact-nadia',
		name: 'Nadia Putri',
		initials: 'NP',
		city: 'Jakarta Selatan',
		phone: '+62 812-8840-2190',
		email: 'nadia.putri@gmail.com',
		channel: 'WhatsApp',
		segment: 'VIP',
		lastInteraction: 'Hari ini, 10:42'
	},
	{
		id: 'contact-budi',
		name: 'Budi Santoso',
		initials: 'BS',
		city: 'Bandung',
		phone: '+62 813-4421-9088',
		email: 'budi.santoso@yahoo.com',
		channel: 'Instagram',
		segment: 'Pelanggan',
		lastInteraction: 'Hari ini, 10:18'
	},
	{
		id: 'contact-sinta',
		name: 'Sinta Maharani',
		initials: 'SM',
		city: 'Surabaya',
		phone: '+62 857-1190-3345',
		email: 'sinta@maharanicraft.id',
		channel: 'Web Chat',
		segment: 'Prospek',
		lastInteraction: 'Hari ini, 09:54'
	},
	{
		id: 'contact-dimas',
		name: 'Dimas Kurniawan',
		initials: 'DK',
		city: 'Yogyakarta',
		phone: '+62 821-7760-5412',
		email: 'dimas.k@outlook.com',
		channel: 'WhatsApp',
		segment: 'Pelanggan',
		lastInteraction: 'Hari ini, 09:15'
	},
	{
		id: 'contact-maju',
		name: 'PT Maju Bersama',
		initials: 'MB',
		city: 'Tangerang',
		phone: '+62 21-5590-8100',
		email: 'finance@majubersama.co.id',
		channel: 'Web Chat',
		segment: 'VIP',
		lastInteraction: 'Kemarin, 16:40'
	}
];

export function segmentBadgeVariant(segment: ContactSegment): 'brand' | 'warning' | 'muted' {
	if (segment === 'VIP') return 'brand';
	if (segment === 'Prospek') return 'warning';
	return 'muted';
}
