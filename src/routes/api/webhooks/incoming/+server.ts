import { timingSafeEqual } from 'node:crypto';
import { Buffer } from 'node:buffer';
import { WEBHOOK_INGEST_SECRET } from '$app/env/private';
import { json, type RequestHandler } from '@sveltejs/kit';
import { readJsonObject } from '#lib/server/http.js';
import {
	processInboundCustomerMessage,
	type IncomingCustomerMessage
} from '#lib/server/inbound-messages.js';

const MAX_BODY_BYTES = 65_536;

function isAuthorized(request: Request, secret: string): boolean {
	const authorization = request.headers.get('authorization') ?? '';
	const match = /^Bearer\s+(.+)$/i.exec(authorization);
	if (!match) return false;

	const expected = Buffer.from(secret);
	const actual = Buffer.from(match[1]);
	return expected.length === actual.length && timingSafeEqual(expected, actual);
}

function parseInboundMessage(body: Record<string, unknown>): IncomingCustomerMessage | null {
	const channelId = body.channelId;
	const contact = body.contact;
	const message = body.message;
	if (
		typeof channelId !== 'number' ||
		!Number.isInteger(channelId) ||
		channelId <= 0 ||
		!contact ||
		typeof contact !== 'object' ||
		Array.isArray(contact) ||
		typeof message !== 'string'
	) {
		return null;
	}

	const contactData = contact as Record<string, unknown>;
	if (
		('externalId' in contactData && typeof contactData.externalId !== 'string') ||
		('email' in contactData && typeof contactData.email !== 'string') ||
		('phone' in contactData && typeof contactData.phone !== 'string') ||
		('externalMessageId' in body && typeof body.externalMessageId !== 'string')
	) {
		return null;
	}

	const name = typeof contactData.name === 'string' ? contactData.name.trim() : '';
	const externalId =
		typeof contactData.externalId === 'string' ? contactData.externalId.trim() : undefined;
	const email = typeof contactData.email === 'string' ? contactData.email.trim() : undefined;
	const phone = typeof contactData.phone === 'string' ? contactData.phone.trim() : undefined;
	const cleanMessage = message.trim();
	const externalMessageId =
		typeof body.externalMessageId === 'string' ? body.externalMessageId.trim() : undefined;

	if (
		!name ||
		name.length > 200 ||
		!cleanMessage ||
		cleanMessage.length > 10_000 ||
		(externalId !== undefined && externalId.length > 256) ||
		(email !== undefined && email.length > 320) ||
		(phone !== undefined && phone.length > 64) ||
		(externalMessageId !== undefined && externalMessageId.length > 256) ||
		(!externalId && !email && !phone)
	) {
		return null;
	}

	return {
		channelId,
		contact: { name, externalId, email, phone },
		message: cleanMessage,
		externalMessageId
	};
}

export const POST: RequestHandler = async ({ request }) => {
	if (!WEBHOOK_INGEST_SECRET || WEBHOOK_INGEST_SECRET.length < 32) {
		console.error('[chat-bre:webhook] Inbound endpoint is disabled because its secret is missing or too short.');
		return json({ error: 'Inbound webhook is not configured.' }, { status: 503 });
	}
	if (!isAuthorized(request, WEBHOOK_INGEST_SECRET)) {
		return json({ error: 'Unauthorized.' }, { status: 401 });
	}

	const parsedBody = await readJsonObject(request, MAX_BODY_BYTES);
	if (!parsedBody.ok) {
		return json(
			{ error: parsedBody.reason === 'too_large' ? 'Request body is too large.' : 'Invalid JSON body.' },
			{ status: parsedBody.reason === 'too_large' ? 413 : 400 }
		);
	}

	const input = parseInboundMessage(parsedBody.body);
	if (!input) {
		return json({ error: 'Invalid inbound message payload.' }, { status: 400 });
	}

	try {
		const result = await processInboundCustomerMessage(input);
		return json({
			success: true,
			...result,
			warnings: result.warnings.length
				? ['The message was saved, but an automatic reply or notification could not be delivered.']
				: []
		});
	} catch (error) {
		console.error('[chat-bre:webhook] Failed to process inbound customer message.', {
			channelId: input.channelId,
			error: error instanceof Error ? error.message : String(error)
		});
		return json({ error: 'Failed to process inbound message.' }, { status: 500 });
	}
};
