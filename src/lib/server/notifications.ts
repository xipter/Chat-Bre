import { PUBLIC_VAPID_PUBLIC_KEY } from '$app/env/public';
import { VAPID_PRIVATE_KEY, VAPID_SUBJECT } from '$app/env/private';
import { WebPushError, sendNotification, setVapidDetails, type PushSubscription } from 'web-push';
import type { SupabaseClient } from '@supabase/supabase-js';
import { isAllowedPushEndpoint, toInternalNotificationUrl } from '#lib/utils/notifications.js';
import { isWithinSchedule } from '#lib/utils/work-hours.js';
import type { Database, Json } from '#lib/types/database.types.js';

type AdminClient = SupabaseClient<Database>;
type NotificationKind =
	| 'new_message'
	| 'assigned_individual'
	| 'assigned_team'
	| 'sla_warning';

export class VapidConfigurationError extends Error {}
export class NoPushSubscriptionError extends Error {}
export class PushTestDeliveryError extends Error {}

interface NotificationRecipient {
	userId: string;
	workspaceId: number;
}

interface DispatchNotificationInput {
	recipients: NotificationRecipient[];
	kind: NotificationKind;
	title: string;
	body: string;
	url: string;
	conversationId: number;
	messageId?: number;
	payload?: Json;
}

interface NotificationPreferences {
	user_id: string;
	workspace_id: number;
	in_app_enabled: boolean;
	desktop_enabled: boolean;
	notify_on_assigned_individual: boolean;
	notify_on_assigned_team: boolean;
	sla_warning_enabled: boolean;
	schedule_enabled: boolean;
	schedule_days: number[];
	schedule_start: string;
	schedule_end: string;
	timezone: string;
}

function getVapidConfiguration() {
	if (!PUBLIC_VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) {
		throw new VapidConfigurationError(
			'Web Push is not configured: set the public and private VAPID keys.'
		);
	}

	const subject = VAPID_SUBJECT || 'mailto:admin@chatbre.id';
	if (!subject.startsWith('mailto:')) {
		try {
			if (new URL(subject).protocol !== 'https:') {
				throw new Error('VAPID subject must use HTTPS or mailto.');
			}
		} catch {
			throw new VapidConfigurationError('VAPID subject must use HTTPS or mailto.');
		}
	}
	setVapidDetails(subject, PUBLIC_VAPID_PUBLIC_KEY, VAPID_PRIVATE_KEY);
	return { publicKey: PUBLIC_VAPID_PUBLIC_KEY };
}

export function getVapidPublicKey(): string | null {
	return PUBLIC_VAPID_PUBLIC_KEY ?? null;
}

async function getPreferences(
	admin: AdminClient,
	recipients: NotificationRecipient[]
): Promise<Map<string, NotificationPreferences>> {
	const byWorkspaceUser = new Map(
		recipients.map((recipient) => [`${recipient.workspaceId}:${recipient.userId}`, recipient])
	);
	const uniqueRecipients = [...byWorkspaceUser.values()];
	if (uniqueRecipients.length === 0) return new Map();

	const userIds = [...new Set(uniqueRecipients.map((recipient) => recipient.userId))];
	const workspaceIds = [...new Set(uniqueRecipients.map((recipient) => recipient.workspaceId))];
	const { data, error } = await admin
		.from('user_notification_preferences')
		.select(
			'user_id, workspace_id, in_app_enabled, desktop_enabled, sla_warning_enabled, notify_on_assigned_individual, notify_on_assigned_team, schedule_enabled, schedule_days, schedule_start, schedule_end, timezone'
		)
		.in('user_id', userIds)
		.in('workspace_id', workspaceIds);

	if (error) throw new Error(`Failed to load notification preferences: ${error.message}`);

	const preferencesByKey = new Map<string, NotificationPreferences>();
	for (const preference of data ?? []) {
		preferencesByKey.set(
			`${preference.workspace_id}:${preference.user_id}`,
			preference
		);
	}
	const missing = uniqueRecipients.filter(
		(recipient) => !preferencesByKey.has(`${recipient.workspaceId}:${recipient.userId}`)
	);

	if (missing.length > 0) {
		const { error: insertError } = await admin.from('user_notification_preferences').upsert(
			missing.map((recipient) => ({
				user_id: recipient.userId,
				workspace_id: recipient.workspaceId
			})),
			{ onConflict: 'user_id,workspace_id', ignoreDuplicates: true }
		);
		if (insertError) {
			throw new Error(`Failed to create default notification preferences: ${insertError.message}`);
		}

		const { data: defaults, error: defaultsError } = await admin
			.from('user_notification_preferences')
			.select(
				'user_id, workspace_id, in_app_enabled, desktop_enabled, sla_warning_enabled, notify_on_assigned_individual, notify_on_assigned_team, schedule_enabled, schedule_days, schedule_start, schedule_end, timezone'
			)
			.in(
				'user_id',
				missing.map((recipient) => recipient.userId)
			)
			.in(
				'workspace_id',
				[...new Set(missing.map((recipient) => recipient.workspaceId))]
			);
		if (defaultsError) {
			throw new Error(`Failed to reload default notification preferences: ${defaultsError.message}`);
		}

		for (const preference of defaults ?? []) {
			preferencesByKey.set(
				`${preference.workspace_id}:${preference.user_id}`,
				preference
			);
		}
	}

	const unresolved = uniqueRecipients.filter(
		(recipient) => !preferencesByKey.has(`${recipient.workspaceId}:${recipient.userId}`)
	);
	if (unresolved.length > 0) {
		throw new Error(`Notification preferences were not available for ${unresolved.length} recipient(s).`);
	}

	return preferencesByKey;
}

function shouldNotifyForKind(preferences: NotificationPreferences, kind: NotificationKind): boolean {
	if (kind === 'assigned_individual') return preferences.notify_on_assigned_individual;
	if (kind === 'assigned_team') return preferences.notify_on_assigned_team;
	if (kind === 'sla_warning') return preferences.sla_warning_enabled;
	return true;
}

function isWithinPersonalSchedule(preferences: NotificationPreferences, now: Date): boolean {
	return (
		!preferences.schedule_enabled ||
		isWithinSchedule(
			now,
			preferences.schedule_days,
			preferences.schedule_start.slice(0, 5),
			preferences.schedule_end.slice(0, 5),
			preferences.timezone
		)
	);
}

export async function dispatchUserNotifications(
	admin: AdminClient,
	input: DispatchNotificationInput
): Promise<{ inAppCount: number; pushSent: number; pushFailed: number }> {
	const recipients = [
		...new Map(
			input.recipients.map((recipient) => [
				`${recipient.workspaceId}:${recipient.userId}`,
				recipient
			])
		).values()
	];
	const preferences = await getPreferences(admin, recipients);
	const eligible = recipients.filter((recipient) => {
		const preference = preferences.get(`${recipient.workspaceId}:${recipient.userId}`);
		return preference && shouldNotifyForKind(preference, input.kind);
	});

	const inAppRecipients = eligible.filter((recipient) => {
		const preference = preferences.get(`${recipient.workspaceId}:${recipient.userId}`);
		return preference?.in_app_enabled;
	});
	const now = new Date();
	if (inAppRecipients.length > 0) {
		const { error } = await admin.from('user_notifications').insert(
			inAppRecipients.map((recipient) => ({
				user_id: recipient.userId,
				workspace_id: recipient.workspaceId,
				conversation_id: input.conversationId,
				message_id: input.messageId ?? null,
				kind: input.kind,
				title: input.title,
				body: input.body,
				url: toInternalNotificationUrl(input.url),
				payload: input.payload ?? {}
			}))
		);
		if (error) throw new Error(`Failed to store in-app notifications: ${error.message}`);
	}

	const pushRecipients = eligible.filter((recipient) => {
		const preference = preferences.get(`${recipient.workspaceId}:${recipient.userId}`);
		return (
			preference?.desktop_enabled &&
			isWithinPersonalSchedule(preference, now)
		);
	});
	if (pushRecipients.length === 0) {
		return { inAppCount: inAppRecipients.length, pushSent: 0, pushFailed: 0 };
	}

	let publicKey: string;
	try {
		publicKey = getVapidConfiguration().publicKey;
	} catch (error) {
		console.error('[chat-bre:notifications] Push delivery skipped because VAPID is not configured.', {
			error: error instanceof Error ? error.message : String(error)
		});
		return { inAppCount: inAppRecipients.length, pushSent: 0, pushFailed: pushRecipients.length };
	}

	const { data: subscriptions, error: subscriptionsError } = await admin
		.from('push_subscriptions')
		.select('id, user_id, workspace_id, endpoint, p256dh, auth, last_used_at')
		.in(
			'user_id',
			[...new Set(pushRecipients.map((recipient) => recipient.userId))]
		)
		.in(
			'workspace_id',
			[...new Set(pushRecipients.map((recipient) => recipient.workspaceId))]
		);
	if (subscriptionsError) {
		throw new Error(`Failed to load push subscriptions: ${subscriptionsError.message}`);
	}

	const eligibleRecipientKeys = new Set(
		pushRecipients.map((recipient) => `${recipient.workspaceId}:${recipient.userId}`)
	);
	const recipientsWithSubscriptions = new Set(
		(subscriptions ?? [])
			.filter((subscription) =>
				eligibleRecipientKeys.has(`${subscription.workspace_id}:${subscription.user_id}`)
			)
			.map((subscription) => `${subscription.workspace_id}:${subscription.user_id}`)
	);
	const pushFailed = pushRecipients.filter(
		(recipient) =>
			!recipientsWithSubscriptions.has(`${recipient.workspaceId}:${recipient.userId}`)
	).length;
	let pushSent = 0;
	let failed = pushFailed;

	await Promise.all(
		(subscriptions ?? [])
			.filter((subscription) =>
				eligibleRecipientKeys.has(`${subscription.workspace_id}:${subscription.user_id}`)
			)
			.map(async (subscription) => {
				try {
					if (!isAllowedPushEndpoint(subscription.endpoint)) {
						throw new Error('Push subscription endpoint is not an allowed push-service URL.');
					}
					await sendNotification(
						{
							endpoint: subscription.endpoint,
							keys: { p256dh: subscription.p256dh, auth: subscription.auth }
						} satisfies PushSubscription,
						JSON.stringify({
							title: input.title,
							body: input.body.slice(0, 180),
							url: toInternalNotificationUrl(input.url)
						})
					);
					pushSent += 1;
					const { error: lastUsedError } = await admin
						.from('push_subscriptions')
						.update({ last_used_at: new Date().toISOString() })
						.eq('id', subscription.id);
					if (lastUsedError) {
						console.error('[chat-bre:notifications] Failed to update push subscription usage time.', {
							subscriptionId: subscription.id,
							error: lastUsedError.message
						});
					}
				} catch (error) {
					failed += 1;
					if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
						const { error: deleteError } = await admin
							.from('push_subscriptions')
							.delete()
							.eq('id', subscription.id);
						if (deleteError) {
							console.error('[chat-bre:notifications] Failed to remove expired push subscription.', {
								subscriptionId: subscription.id,
								error: deleteError.message
							});
						}
					}

					console.error('[chat-bre:notifications] Push delivery failed.', {
						subscriptionId: subscription.id,
						statusCode: error instanceof WebPushError ? error.statusCode : undefined,
						error: error instanceof Error ? error.message : String(error)
					});
				}
			})
	);

	return { inAppCount: inAppRecipients.length, pushSent, pushFailed: failed };
}

export async function sendTestPush(
	admin: AdminClient,
	userId: string,
	workspaceId: number
): Promise<number> {
	getVapidConfiguration();

	const { data: subscriptions, error } = await admin
		.from('push_subscriptions')
		.select('id, endpoint, p256dh, auth')
		.eq('user_id', userId)
		.eq('workspace_id', workspaceId);
	if (error) throw new Error(`Failed to load push subscriptions: ${error.message}`);
	if (!subscriptions?.length) {
		throw new NoPushSubscriptionError('No push subscription is registered for this user.');
	}

	let sent = 0;
	const failures: string[] = [];

	await Promise.all(
		subscriptions.map(async (subscription) => {
			try {
				if (!isAllowedPushEndpoint(subscription.endpoint)) {
					throw new Error('Push subscription endpoint is not an allowed push-service URL.');
				}
				await sendNotification(
					{
						endpoint: subscription.endpoint,
						keys: { p256dh: subscription.p256dh, auth: subscription.auth }
					} satisfies PushSubscription,
					JSON.stringify({
						title: 'Notifikasi Chat Bre',
						body: 'Notifikasi push berhasil dikirim ke perangkat ini.',
						url: '/pengaturan'
					})
				);
				sent += 1;
				const { error: lastUsedError } = await admin
					.from('push_subscriptions')
					.update({ last_used_at: new Date().toISOString() })
					.eq('id', subscription.id);
				if (lastUsedError) {
					console.error('[chat-bre:notifications] Failed to update test subscription usage time.', {
						subscriptionId: subscription.id,
						error: lastUsedError.message
					});
				}
			} catch (error) {
				failures.push(
					error instanceof Error ? error.message : String(error)
				);
				if (error instanceof WebPushError && (error.statusCode === 404 || error.statusCode === 410)) {
					const { error: deleteError } = await admin
						.from('push_subscriptions')
						.delete()
						.eq('id', subscription.id);
					if (deleteError) {
						console.error('[chat-bre:notifications] Failed to remove expired test subscription.', {
							subscriptionId: subscription.id,
							error: deleteError.message
						});
					}
				}
				console.error('[chat-bre:notifications] Test push delivery failed.', {
					subscriptionId: subscription.id,
					statusCode: error instanceof WebPushError ? error.statusCode : undefined,
					error: error instanceof Error ? error.message : String(error)
				});
			}
		})
	);

	if (sent === 0) {
		throw new PushTestDeliveryError(
			`Push test failed for all registered devices. ${failures.join('; ')}`
		);
	}

	return sent;
}
