<script lang="ts">
	import Icon from '@iconify/svelte';
	import { deserialize, enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { onDestroy, untrack } from 'svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import TemplateManagement from '#lib/components/settings/management/TemplateManagement.svelte';
	import TeamManagement from '#lib/components/settings/management/TeamManagement.svelte';
	import UserManagement from '#lib/components/settings/management/UserManagement.svelte';
	import { cn } from '#lib/utils.js';
	import {
		CHANNEL_PROVIDERS,
		TIMEZONE_OPTIONS,
		getChannelProviderMeta,
		type ChannelProvider,
		type ChannelProviderMeta,
		type WorkspaceSettings
	} from '#lib/data/settings.js';
	import type { MessageTemplateItem } from '#lib/data/templates.js';
	import type { TeamItem } from '#lib/data/teams.js';
	import type { WorkspaceUser } from '#lib/data/users.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	type ManagementData = {
		management?: {
			templates?: { templates: MessageTemplateItem[] };
			teams?: { teams: TeamItem[]; canManage: boolean };
			users?: {
				users: WorkspaceUser[];
				teams: { id: string; name: string }[];
				canManageUsers: boolean;
				currentUserId: string;
			};
		};
	};
	let managementData = $derived(data as typeof data & ManagementData);
	const weekdays = [
		{ value: 1, label: 'Sen' },
		{ value: 2, label: 'Sel' },
		{ value: 3, label: 'Rab' },
		{ value: 4, label: 'Kam' },
		{ value: 5, label: 'Jum' },
		{ value: 6, label: 'Sab' },
		{ value: 7, label: 'Min' }
	];

	function toUiSettings(source: WorkspaceSettings): WorkspaceSettings {
		return structuredClone(source);
	}

	let settings = $state<WorkspaceSettings>(untrack(() => toUiSettings(data.settings)));

	let activeTab = $state<
		'umum' | 'kanal' | 'manajemen' | 'template' | 'team' | 'pengguna'
	>('umum');
	let savedNotice = $state(false);
	let isSaving = $state(false);
	let copiedWebhook = $state(false);
	let actionError = $state('');
	let simulationMessage = $state('');
	let simulationError = $state('');
	let isSimulating = $state(false);
	let simulationContactName = $state('Pelanggan Uji Notifikasi');
	let simulationBody = $state('Ini adalah pesan simulasi untuk menguji routing dan notifikasi.');
	let selectedSimulationChannelId = $state('');

	// Add channel dialog state
	let addChannelOpen = $state(false);
	let selectedProvider = $state<ChannelProvider>('whatsapp');
	let newAccountName = $state('');
	let newIdentifier = $state('');
	let newAssignedTeamId = $state('__none__');
	let qrDialogOpen = $state(false);
	let qrChannelId = $state('');
	let qrChannelName = $state('');
	let qrConnectionStatus = $state<WorkspaceSettings['channels'][number]['connectionStatus']>('disconnected');
	let qrDataUrl = $state<string | null>(null);
	let qrExpiresAt = $state<number | null>(null);
	let qrExpired = $state(false);
	let qrStatusError = $state('');
	let qrRetryError = $state('');
	let qrCloseError = $state('');
	let qrStopInProgress = $state(false);
	let generatingQrChannelId = $state('');
	let qrPollingTimer: number | undefined;
	let qrPollingController: AbortController | null = null;
	let qrPollingGeneration = 0;
	let qrPollInFlight = false;

	// Odoo UI state
	let showOdooKey = $state(false);
	let odooTestMessage = $state('');

	const timezoneItems = TIMEZONE_OPTIONS.map((item) => ({ value: item.value, label: item.label }));
	let teamItems = $derived([
		{ value: '__none__', label: 'Tanpa tim' },
		...data.teams.map((team) => ({ value: team.id, label: team.name }))
	]);

	let selectedTimezoneLabel = $derived(
		timezoneItems.find((item) => item.value === settings.timezone)?.label ?? settings.timezone
	);
	let selectedTeamLabel = $derived(
		teamItems.find((item) => item.value === newAssignedTeamId)?.label ?? 'Tanpa tim'
	);
	let activeProviderMeta = $derived(getChannelProviderMeta(selectedProvider));
	let simulationChannelItems = $derived(
		settings.channels
			.filter((channel) => isChannelConnected(channel))
			.map((channel) => ({ value: channel.id, label: channel.accountName }))
	);

	const whatsappStatusLabels: Record<
		WorkspaceSettings['channels'][number]['connectionStatus'],
		string
	> = {
		disconnected: 'Belum terhubung',
		qr_pending: 'Menunggu pemindaian QR',
		connecting: 'Menghubungkan',
		connected: 'Terhubung',
		reconnecting: 'Menyambung ulang',
		logged_out: 'Sesi berakhir',
		error: 'Perlu perhatian'
	};

	function isWhatsappChannel(channel: WorkspaceSettings['channels'][number]): boolean {
		return channel.provider === 'whatsapp';
	}

	function isChannelConnected(channel: WorkspaceSettings['channels'][number]): boolean {
		return isWhatsappChannel(channel)
			? channel.connectionStatus === 'connected'
			: channel.connected;
	}

	function canGenerateWhatsappQr(channel: WorkspaceSettings['channels'][number]): boolean {
		return (
			isWhatsappChannel(channel) &&
			['disconnected', 'logged_out', 'error'].includes(channel.connectionStatus)
		);
	}

	function canViewWhatsappQr(channel: WorkspaceSettings['channels'][number]): boolean {
		return (
			isWhatsappChannel(channel) &&
			['qr_pending', 'connecting', 'reconnecting'].includes(channel.connectionStatus)
		);
	}

	function whatsappStatusVariant(
		status: WorkspaceSettings['channels'][number]['connectionStatus']
	): 'success' | 'warning' | 'destructive' | 'muted' {
		if (status === 'connected') return 'success';
		if (status === 'qr_pending' || status === 'connecting' || status === 'reconnecting') {
			return 'warning';
		}
		if (status === 'logged_out' || status === 'error') return 'destructive';
		return 'muted';
	}

	function formattedLastConnectedAt(channel: WorkspaceSettings['channels'][number]): string {
		if (!channel.lastConnectedAt) return '';
		const date = new Date(channel.lastConnectedAt);
		return Number.isNaN(date.getTime()) ? '' : date.toLocaleString('id-ID');
	}

	function safeWhatsappErrorMessage(errorCode: string | null): string {
		if (errorCode === 'logged_out') return 'Sesi WhatsApp berakhir. Hubungkan kembali akun ini.';
		if (errorCode === 'qr_expired') return 'QR kedaluwarsa. Buat QR baru untuk melanjutkan.';
		return errorCode ? 'WhatsApp mengalami kendala. Coba buat QR baru.' : '';
	}

	function parseWhatsappQrExpiry(value: unknown): number | null {
		if (
			typeof value !== 'string' ||
			!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/i.test(value)
		) {
			return null;
		}
		const timestamp = Date.parse(value);
		return Number.isFinite(timestamp) ? timestamp : null;
	}

	function openWhatsappQrDialog(channel: WorkspaceSettings['channels'][number]) {
		stopWhatsappStatusPolling();
		qrChannelId = channel.id;
		qrChannelName = channel.accountName;
		qrConnectionStatus = channel.connectionStatus;
		qrDataUrl = null;
		qrExpiresAt = null;
		qrExpired = false;
		qrStatusError = '';
		qrRetryError = '';
		qrCloseError = '';
		qrStopInProgress = false;
		qrDialogOpen = true;
		const generation = qrPollingGeneration;
		void pollWhatsappStatus(channel.id, generation);
		qrPollingTimer = window.setInterval(
			() => void pollWhatsappStatus(channel.id, generation),
			2000
		);
	}

	async function pollWhatsappStatus(channelId: string, generation: number) {
		if (generation !== qrPollingGeneration || qrPollInFlight || !qrDialogOpen) return;
		qrPollInFlight = true;
		const controller = new AbortController();
		qrPollingController = controller;

		try {
			const response = await fetch(
				`/api/settings/channels/${encodeURIComponent(channelId)}/whatsapp`,
				{ signal: controller.signal }
			);
			if (!response.ok) throw new Error('Status WhatsApp tidak tersedia.');
			const payload: unknown = await response.json();
			if (!payload || typeof payload !== 'object') {
				throw new Error('Status WhatsApp tidak valid.');
			}

			const statusPayload = payload as {
				connectionStatus?: unknown;
				qrDataUrl?: unknown;
				qrExpiresAt?: unknown;
				errorCode?: unknown;
			};
			const validStatuses: WorkspaceSettings['channels'][number]['connectionStatus'][] = [
				'disconnected',
				'qr_pending',
				'connecting',
				'connected',
				'reconnecting',
				'logged_out',
				'error'
			];
			if (
				typeof statusPayload.connectionStatus !== 'string' ||
				!validStatuses.includes(
					statusPayload.connectionStatus as WorkspaceSettings['channels'][number]['connectionStatus']
				)
			) {
				throw new Error('Status WhatsApp tidak valid.');
			}

			if (generation !== qrPollingGeneration || controller.signal.aborted) return;
			qrConnectionStatus =
				statusPayload.connectionStatus as WorkspaceSettings['channels'][number]['connectionStatus'];
			const errorCode =
				typeof statusPayload.errorCode === 'string' ? statusPayload.errorCode : null;
			const parsedQrExpiry = parseWhatsappQrExpiry(statusPayload.qrExpiresAt);
			const candidateQr =
				typeof statusPayload.qrDataUrl === 'string' &&
				/^data:image\/(?:png|jpeg|webp);base64,/i.test(statusPayload.qrDataUrl)
					? statusPayload.qrDataUrl
					: null;
			if (
				!('qrExpiresAt' in statusPayload) ||
				(statusPayload.qrExpiresAt !== null && parsedQrExpiry === null) ||
				(candidateQr !== null && parsedQrExpiry === null)
			) {
				throw new Error('Waktu kedaluwarsa QR tidak valid.');
			}
			qrExpiresAt =
				qrConnectionStatus === 'qr_pending'
					? parsedQrExpiry
					: null;
			qrExpired =
				qrConnectionStatus === 'qr_pending' &&
				(errorCode === 'qr_expired' ||
					(qrExpiresAt !== null && qrExpiresAt <= Date.now()) ||
					(candidateQr === null && qrExpiresAt === null));
			qrDataUrl = qrConnectionStatus === 'qr_pending' && !qrExpired ? candidateQr : null;
			qrStatusError =
				qrConnectionStatus === 'error' || qrConnectionStatus === 'logged_out'
					? safeWhatsappErrorMessage(errorCode)
					: '';
		} catch {
			if (generation === qrPollingGeneration && !controller.signal.aborted) {
				qrExpired =
					qrConnectionStatus === 'qr_pending' &&
					qrExpiresAt !== null &&
					qrExpiresAt <= Date.now();
				if (qrExpired) qrDataUrl = null;
				qrStatusError = qrExpired ? '' : 'Gagal memuat status WhatsApp. Coba lagi sebentar.';
			}
		} finally {
			if (generation === qrPollingGeneration) {
				qrPollingController = null;
				qrPollInFlight = false;
			}
		}
	}

	function stopWhatsappStatusPolling() {
		qrPollingGeneration += 1;
		if (qrPollingTimer) window.clearInterval(qrPollingTimer);
		qrPollingTimer = undefined;
		qrPollingController?.abort();
		qrPollingController = null;
		qrPollInFlight = false;
		qrDataUrl = null;
	}

	function closeQrDialog() {
		qrDialogOpen = false;
		stopWhatsappStatusPolling();
	}

	async function stopWhatsappPairingAndClose() {
		if (qrStopInProgress) return;
		if (qrConnectionStatus === 'connected') {
			window.alert('WhatsApp sudah terhubung. Menutup dialog tidak memutus koneksi.');
			closeQrDialog();
			return;
		}

		qrStopInProgress = true;
		qrCloseError = '';
		try {
			const response = await fetch(
				`/api/settings/channels/${encodeURIComponent(qrChannelId)}/whatsapp/stop`,
				{ method: 'POST' }
			);
			if (!response.ok) {
				throw new Error('Gagal menghentikan koneksi socket WhatsApp. Coba lagi.');
			}
			const payload: unknown = await response.json();
			if (
				!payload ||
				typeof payload !== 'object' ||
				!('result' in payload) ||
				!['stopping', 'stopped', 'connected', 'not_pairing'].includes(
					String(payload.result)
				)
			) {
				throw new Error('Status pembatalan WhatsApp tidak valid.');
			}
			if (payload.result === 'connected') {
				qrConnectionStatus = 'connected';
				window.alert('WhatsApp sudah terhubung. Menutup dialog tidak memutus koneksi.');
			}
			closeQrDialog();
			try {
				await invalidateAll();
				settings = toUiSettings(data.settings);
			} catch {
				actionError =
					'Pairing dibatalkan, tetapi status kanal belum berhasil diperbarui. Muat ulang halaman.';
			}
		} catch {
			qrCloseError = 'Gagal menghentikan koneksi socket WhatsApp. Coba lagi.';
		} finally {
			qrStopInProgress = false;
		}
	}

	async function requestNewWhatsappQr() {
		if (qrStopInProgress || generatingQrChannelId === qrChannelId) return;
		if (qrConnectionStatus === 'connected') {
			qrExpired = false;
			qrDataUrl = null;
			qrRetryError = 'WhatsApp sudah terhubung. Tidak perlu membuat QR baru.';
			return;
		}

		qrStopInProgress = true;
		qrRetryError = '';
		qrCloseError = '';
		try {
			const response = await fetch(
				`/api/settings/channels/${encodeURIComponent(qrChannelId)}/whatsapp/stop`,
				{ method: 'POST' }
			);
			if (!response.ok) {
				throw new Error('Gagal membatalkan pairing lama WhatsApp.');
			}
			const payload: unknown = await response.json();
			if (
				!payload ||
				typeof payload !== 'object' ||
				!('result' in payload) ||
				!['stopping', 'stopped', 'connected', 'not_pairing'].includes(
					String(payload.result)
				)
			) {
				throw new Error('Status pembatalan WhatsApp tidak valid.');
			}

			if (payload.result === 'connected') {
				qrConnectionStatus = 'connected';
				qrExpired = false;
				qrDataUrl = null;
				qrRetryError = 'WhatsApp sudah terhubung. Tidak perlu membuat QR baru.';
				return;
			}

			const qrRetryForm =
				document.querySelector<HTMLFormElement>('form[data-whatsapp-qr-retry]');
			if (!qrRetryForm) {
				throw new Error('Form pembuat QR tidak tersedia.');
			}
			qrRetryForm.requestSubmit();
		} catch (error) {
			qrRetryError =
				error instanceof Error
					? `${error.message} Coba lagi.`
					: 'Gagal membatalkan pairing lama WhatsApp. Coba lagi.';
		} finally {
			qrStopInProgress = false;
		}
	}

	function requestQrDialogClose() {
		if (qrStopInProgress) {
			window.alert(
				'Pembatalan WhatsApp sedang diproses. Dialog akan tetap terbuka sampai server mengonfirmasi.'
			);
			return;
		}

		if (qrConnectionStatus === 'connected') {
			window.alert('WhatsApp sudah terhubung. Menutup dialog tidak memutus koneksi.');
			closeQrDialog();
			return;
		}

		const confirmed = window.confirm(
			'Menutup dialog akan membatalkan pemasangan WhatsApp dan menghentikan socket kanal ini. Apakah Anda yakin?'
		);
		if (confirmed) void stopWhatsappPairingAndClose();
	}

	function requestWhatsappPairingCancel() {
		if (qrStopInProgress) return;
		if (qrConnectionStatus === 'connected') {
			window.alert('WhatsApp sudah terhubung. Menutup dialog tidak memutus koneksi.');
			closeQrDialog();
			return;
		}

		const confirmed = window.confirm(
			'Batalkan pemasangan WhatsApp dan hentikan socket kanal ini?'
		);
		if (confirmed) void stopWhatsappPairingAndClose();
	}

	function handleQrDialogOpenChange(open: boolean) {
		if (open) {
			qrDialogOpen = true;
			return;
		}
		requestQrDialogClose();
	}

	onDestroy(stopWhatsappStatusPolling);

	function providerToneClass(tone: ChannelProviderMeta['iconTone']): string {
		if (tone === 'success') return 'bg-success-container text-success-container-foreground';
		if (tone === 'brand') return 'bg-brand-container text-brand-container-foreground';
		if (tone === 'warning') return 'bg-warning-container text-warning-container-foreground';
		return 'bg-secondary text-foreground';
	}

	function triggerSavedNotice() {
		savedNotice = true;
		setTimeout(() => {
			savedNotice = false;
		}, 2500);
	}

	async function postSettingsAction(action: string, payload: Record<string, string>) {
		isSaving = true;
		actionError = '';
		try {
			const body = new URLSearchParams(payload);
			const res = await fetch(`?/${action}`, {
				method: 'POST',
				headers: { 'content-type': 'application/x-www-form-urlencoded' },
				body: body.toString()
			});
			const result = deserialize(await res.text());
			if (!res.ok || result.type === 'failure' || result.type === 'error') {
				const message =
					result.type === 'failure' && typeof result.data?.errorMessage === 'string'
						? result.data?.errorMessage
						: result.type === 'error' && typeof result.error?.message === 'string'
							? result.error?.message
							: undefined;
				throw new Error(message || `Gagal menyimpan perubahan (HTTP ${res.status}).`);
			}
			await invalidateAll();
			settings = toUiSettings(data.settings);
			triggerSavedNotice();
		} catch (error) {
			actionError = error instanceof Error ? error.message : 'Terjadi kesalahan saat menyimpan.';
		} finally {
			isSaving = false;
		}
	}

	async function handleSaveCurrentTab() {
		if (activeTab === 'umum') {
			await postSettingsAction('saveGeneral', {
				workspaceName: settings.workspaceName,
				timezone: settings.timezone,
				roundRobin: settings.roundRobin ? '1' : '0',
				afterHoursAutoReply: settings.afterHoursAutoReply ? '1' : '0',
				businessDays: [...settings.businessDays]
					.sort((a, b) => a - b)
					.join(','),
				businessStartTime: settings.businessStartTime,
				businessEndTime: settings.businessEndTime,
				afterHoursReplyMessage: settings.afterHoursReplyMessage,
				afterHoursReplyCooldownMinutes: String(settings.afterHoursReplyCooldownMinutes)
			});
		} else if (activeTab === 'kanal') {
			await handleSaveOdoo();
		}
	}

	function toggleScheduleDay(days: number[], day: number): number[] {
		return days.includes(day)
			? days.filter((selectedDay) => selectedDay !== day)
			: [...days, day].sort((a, b) => a - b);
	}

	async function readApiResponse(response: Response): Promise<Record<string, unknown>> {
		let payload: Record<string, unknown> = {};
		try {
			const value: unknown = await response.json();
			if (value && typeof value === 'object') payload = value as Record<string, unknown>;
		} catch {
			// A non-JSON response is converted into an explicit status error below.
		}
		if (!response.ok) {
			throw new Error(
				typeof payload.error === 'string'
					? payload.error
					: `Permintaan gagal (HTTP ${response.status}).`
			);
		}
		return payload;
	}

	async function simulateNotification() {
		simulationMessage = '';
		simulationError = '';
		isSimulating = true;
		const body: { channelId?: number; contactName: string; message: string } = {
			contactName: simulationContactName,
			message: simulationBody
		};
		if (selectedSimulationChannelId) body.channelId = Number(selectedSimulationChannelId);
		try {
			const result = await readApiResponse(
				await fetch('/api/notifications/simulate', {
					method: 'POST',
					headers: { 'content-type': 'application/json' },
					body: JSON.stringify(body)
				})
			);
			simulationMessage = 'Simulasi pesan berhasil dijalankan.';
			const warnings = Array.isArray(result.warnings)
				? result.warnings.filter((warning): warning is string => typeof warning === 'string')
				: [];
			if (warnings.length > 0) simulationError = warnings.join(' ');
		} catch (error) {
			simulationError =
				error instanceof Error ? error.message : 'Gagal menjalankan simulasi pesan.';
		} finally {
			isSimulating = false;
		}
	}

	async function handleSaveOdoo() {
		await postSettingsAction('saveOdoo', {
			connected: settings.odoo.connected ? '1' : '0',
			url: settings.odoo.url,
			database: settings.odoo.database,
			username: settings.odoo.username,
			syncContacts: settings.odoo.syncContacts ? '1' : '0',
			syncSalesOrders: settings.odoo.syncSalesOrders ? '1' : '0'
		});
	}

	function openAddChannelDialog() {
		selectedProvider = 'whatsapp';
		newAccountName = '';
		newIdentifier = '';
		newAssignedTeamId = '__none__';
		addChannelOpen = true;
	}

	async function handleToggleChannel(channelId: string, connected: boolean) {
		await postSettingsAction('toggleChannel', {
			channelId,
			connected: connected ? '1' : '0'
		});
	}

	async function handleRemoveChannel(channelId: string) {
		const channel = settings.channels.find((item) => item.id === channelId);
		if (!channel) {
			actionError = 'Kanal tidak ditemukan. Muat ulang halaman.';
			return;
		}
		if (
			!window.confirm(
				`Hapus akun/kanal "${channel.accountName}" dari Chat-Bre? Penghapusan ini tidak dapat dibatalkan.`
			)
		) {
			return;
		}
		await postSettingsAction('deleteChannel', { channelId });
	}

	function handleGenerateQrFailure() {
		actionError = 'Gagal memulai proses pemasangan WhatsApp. Coba lagi.';
	}

	function handleTestOdoo() {
		odooTestMessage = settings.odoo.url.trim()
			? `Konfigurasi ${settings.odoo.database || 'Odoo'} (${settings.odoo.url}) siap disimpan.`
			: 'Masukkan URL server Odoo terlebih dahulu.';
		setTimeout(() => {
			odooTestMessage = '';
		}, 3000);
	}

	async function handleCopyWebhook() {
		try {
			await navigator.clipboard.writeText(settings.webhookUrl);
		} catch (error) {
			actionError =
				error instanceof Error ? error.message : 'Tidak dapat menyalin endpoint webhook.';
			return;
		}
		copiedWebhook = true;
		setTimeout(() => {
			copiedWebhook = false;
		}, 1800);
	}
</script>

<div class="flex flex-col gap-gutter-md">
	<!-- Page Header + Tabs & Save Action -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<div class="flex flex-wrap items-center gap-gutter-sm">
			<h1 class="type-title-lg text-foreground">Pengaturan</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Bagian pengaturan">
					<Tabs.Trigger value="umum">Umum</Tabs.Trigger>
					<Tabs.Trigger value="kanal">Kanal &amp; Integrasi</Tabs.Trigger>
					<Tabs.Trigger value="manajemen">Manajemen</Tabs.Trigger>
					<Tabs.Trigger value="template">Template Pesan</Tabs.Trigger>
					<Tabs.Trigger value="team">Team</Tabs.Trigger>
					<Tabs.Trigger value="pengguna">Pengguna</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		<div class="flex items-center gap-gutter-sm">
			{#if savedNotice}
				<Badge variant="success" class="h-8 px-3">
					<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
					Perubahan tersimpan
				</Badge>
			{/if}

			{#if data.canEditWorkspace && (activeTab === 'umum' || activeTab === 'kanal')}
				<Tooltip.Root>
					<Tooltip.Trigger>
						{#snippet child({ props })}
							<Button
								{...props}
								size="icon"
								onclick={handleSaveCurrentTab}
								disabled={isSaving}
								aria-label={isSaving ? 'Menyimpan perubahan' : 'Simpan Perubahan'}
								title={isSaving ? 'Menyimpan perubahan' : 'Simpan Perubahan'}
							>
								<Icon icon="material-symbols:save-outline" class="size-[18px]" aria-hidden="true" />
							</Button>
						{/snippet}
					</Tooltip.Trigger>
					<Tooltip.Content side="bottom" sideOffset={6}>
						<span>{isSaving ? 'Menyimpan...' : 'Simpan Perubahan'}</span>
					</Tooltip.Content>
				</Tooltip.Root>
			{/if}
		</div>
	</div>

	{#if form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{form.errorMessage}</span>
		</div>
	{/if}
	{#if actionError}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{actionError}</span>
		</div>
	{/if}

	{#if activeTab === 'umum'}
		<!-- 2-Column Settings Grid -->
		<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
			<!-- Left Column: Workspace & Jam Operasional -->
			<div class="flex min-w-0 flex-col gap-gutter-md lg:col-span-6">
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Identitas Workspace</h2>
						<p class="type-body-sm text-muted-foreground">
							Informasi dasar yang tampil di widget obrolan pelanggan.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex flex-col gap-1.5">
							<Label for="workspace-name" class="type-label-md">Nama Workspace</Label>
							<Input
								id="workspace-name"
								bind:value={settings.workspaceName}
								disabled={!data.canEditWorkspace}
							/>
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Zona Waktu</Label>
							<Select.Root
								type="single"
								items={timezoneItems}
								bind:value={settings.timezone}
								disabled={!data.canEditWorkspace}
							>
								<Select.Trigger>
									<span>{selectedTimezoneLabel}</span>
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										{#each timezoneItems as tz (tz.value)}
											<Select.Item value={tz.value} label={tz.label} />
										{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</div>
					</div>
				</Card.Root>

				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Otomatisasi &amp; Jam Kerja</h2>
						<p class="type-body-sm text-muted-foreground">
							Atur distribusi percakapan dan balasan otomatis tim.
						</p>
					</div>

					<div class="flex flex-col gap-gutter-md">
						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Distribusi Otomatis (Round-Robin)</span>
								<span class="type-body-sm text-muted-foreground">
									Bagikan pesan masuk ke agen yang sedang online.
								</span>
							</div>
							<Switch
								bind:checked={settings.roundRobin}
								disabled={!data.canEditWorkspace}
								aria-label="Distribusi otomatis Round-Robin"
							/>
						</div>

						<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
							<div class="flex flex-col">
								<span class="type-label-lg text-foreground">Balas otomatis di luar jam kerja</span>
								<span class="type-body-sm text-muted-foreground">
									Aktifkan balasan otomatis di luar jam kerja bisnis workspace.
								</span>
							</div>
							<Switch
								bind:checked={settings.afterHoursAutoReply}
								disabled={!data.canEditWorkspace}
								aria-label="Balas otomatis di luar jam kerja"
							/>
						</div>
						<p class="type-body-sm text-muted-foreground">
							<span class="type-label-sm text-foreground">Jam kerja bisnis workspace:</span>
							{settings.afterHoursSchedule}
						</p>

						<fieldset class="flex flex-col gap-3 rounded-md border border-border p-3">
							<legend class="px-1 type-label-md text-foreground">Hari &amp; jam kerja</legend>
							<div class="flex flex-wrap gap-1.5" aria-label="Hari operasional workspace">
								{#each weekdays as day (day.value)}
									<button
										type="button"
										disabled={!data.canEditWorkspace}
										aria-pressed={settings.businessDays.includes(day.value)}
										aria-label={`${day.label}${settings.businessDays.includes(day.value) ? ', aktif' : ', nonaktif'}`}
										onclick={() =>
											(settings.businessDays = toggleScheduleDay(settings.businessDays, day.value))}
										class={cn(
											'min-w-9 rounded-md border px-2 py-1 type-label-sm transition-colors',
											settings.businessDays.includes(day.value)
												? 'border-primary bg-primary text-primary-foreground'
												: 'border-border bg-muted text-muted-foreground hover:text-foreground',
											!data.canEditWorkspace && 'cursor-not-allowed opacity-60'
										)}
									>
										{day.label}
									</button>
								{/each}
							</div>
							<div class="grid grid-cols-2 gap-3">
								<div class="flex flex-col gap-1.5">
									<Label for="business-start-time" class="type-label-sm">Mulai</Label>
									<Input
										id="business-start-time"
										type="time"
										bind:value={settings.businessStartTime}
										disabled={!data.canEditWorkspace}
									/>
								</div>
								<div class="flex flex-col gap-1.5">
									<Label for="business-end-time" class="type-label-sm">Selesai</Label>
									<Input
										id="business-end-time"
										type="time"
										bind:value={settings.businessEndTime}
										disabled={!data.canEditWorkspace}
									/>
								</div>
							</div>
						</fieldset>

						<div class="flex flex-col gap-3 rounded-md border border-border p-3">
							<div class="flex flex-col gap-1">
								<Label for="after-hours-reply" class="type-label-md">Pesan di luar jam kerja</Label>
								<textarea
									id="after-hours-reply"
									bind:value={settings.afterHoursReplyMessage}
									disabled={!data.canEditWorkspace}
									maxlength="1000"
									rows="3"
									class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 type-body-sm text-foreground placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-60"
									placeholder="Tulis balasan otomatis untuk pelanggan..."
								></textarea>
							</div>
							<div class="flex max-w-xs flex-col gap-1.5">
								<Label for="after-hours-cooldown" class="type-label-sm">
									Jeda balasan ulang (menit)
								</Label>
								<Input
									id="after-hours-cooldown"
									type="number"
									min="0"
									max="10080"
									step="1"
									bind:value={settings.afterHoursReplyCooldownMinutes}
									disabled={!data.canEditWorkspace}
								/>
							</div>
						</div>
					</div>
				</Card.Root>
			</div>

			<!-- Right Column: Ringkasan Kanal Terhubung -->
			<div class="flex min-w-0 flex-col gap-gutter-md lg:col-span-6">
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-wrap items-center justify-between gap-3">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Kanal Terhubung</h2>
							<p class="type-body-sm text-muted-foreground">
								Ringkasan saluran pesan aktif ({settings.channels.filter((channel) => isChannelConnected(channel)).length} dari {settings.channels.length} akun).
							</p>
						</div>
						<Button variant="secondary" size="sm" onclick={() => (activeTab = 'kanal')}>
							Kelola Kanal
						</Button>
					</div>

					<div class="flex flex-col gap-gutter-md">
						{#each settings.channels as channel (channel.id)}
							{@const meta = getChannelProviderMeta(channel.provider)}
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
								<div class="flex min-w-0 items-center gap-gutter-md">
									<span
										class={cn(
											'flex size-10 shrink-0 items-center justify-center rounded-full',
											providerToneClass(meta.iconTone)
										)}
									>
										<Icon icon={meta.icon} class="size-5" aria-hidden="true" />
									</span>
									<div class="flex min-w-0 flex-col">
										<span class="type-title-md truncate text-foreground">{channel.accountName}</span>
										<span
											class={cn(
												'truncate text-muted-foreground',
												meta.isMono ? 'type-mono-sm' : 'type-body-sm'
											)}
										>
											{channel.identifier}
										</span>
									</div>
								</div>

								{#if isWhatsappChannel(channel)}
									<Badge
										variant={whatsappStatusVariant(channel.connectionStatus)}
										class="shrink-0 px-2.5 py-1"
									>
										{whatsappStatusLabels[channel.connectionStatus]}
									</Badge>
								{:else}
									<Badge variant={channel.connected ? 'success' : 'muted'} class="shrink-0 px-2.5 py-1">
										{channel.connected ? 'Terhubung' : 'Dijeda'}
									</Badge>
								{/if}
							</div>
						{/each}
					</div>
				</Card.Root>
			</div>
		</div>
	{:else if activeTab === 'kanal'}
		<!-- Kanal & Integrasi Tab -->
		<div class="flex flex-col gap-gutter-md">
			<!-- Card 1: Status Koneksi Kanal (Tabel Multi-Akun) -->
			<Card.Root class="gap-gutter-md p-gutter-lg">
				<div class="flex flex-wrap items-center justify-between gap-4">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Status Koneksi Kanal</h2>
						<p class="type-body-sm text-muted-foreground">
							Kelola multi-akun kanal pesan (WhatsApp, Email, Instagram, Facebook). Tiap jenis kanal dapat memiliki lebih dari satu akun.
						</p>
					</div>

					{#if data.canEditWorkspace}
						<Button onclick={openAddChannelDialog} class="type-label-md">
							<Icon icon="material-symbols:add-circle-outline" data-icon="inline-start" aria-hidden="true" />
							Tambah Kanal
						</Button>
					{/if}
				</div>

				<div class="overflow-hidden rounded-md border border-border">
					<Table.Root>
						<Table.Header>
							<Table.Row class="border-b border-border bg-muted hover:bg-muted">
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Jenis Kanal</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Nama Akun &amp; Identitas</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Team Tujuan</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-muted-foreground">Status</Table.Head>
								<Table.Head class="type-label-md px-gutter-lg py-2.5 text-right text-muted-foreground">Aksi</Table.Head>
							</Table.Row>
						</Table.Header>

						<Table.Body>
							{#if settings.channels.length === 0}
								<Table.Row>
									<Table.Cell colspan={5} class="py-10 text-center">
										<p class="type-body-md text-muted-foreground">
											Belum ada kanal terhubung. Klik "Tambah Kanal" untuk mulai menghubungkan akun.
										</p>
									</Table.Cell>
								</Table.Row>
							{:else}
								{#each settings.channels as channel (channel.id)}
									{@const meta = getChannelProviderMeta(channel.provider)}
									<Table.Row class="border-b border-border transition-colors duration-state-change hover:bg-muted">
										<Table.Cell class="px-gutter-lg py-2.5">
											<div class="flex items-center gap-2.5">
												<span
													class={cn(
														'flex size-9 shrink-0 items-center justify-center rounded-full',
														providerToneClass(meta.iconTone)
													)}
												>
													<Icon icon={meta.icon} class="size-[18px]" aria-hidden="true" />
												</span>
												<span class="type-label-lg text-foreground">{meta.label}</span>
											</div>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<div class="flex flex-col">
												<span class="type-title-md text-foreground">{channel.accountName}</span>
												<span
													class={cn(
														'text-muted-foreground',
														meta.isMono ? 'type-mono-sm' : 'type-body-sm'
													)}
												>
													{channel.identifier || (isWhatsappChannel(channel) ? 'Nomor akan muncul setelah dipasangkan' : '')}
												</span>
											</div>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<span class="type-body-md text-foreground">{channel.assignedTeam}</span>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5">
											<div class="flex flex-col items-start gap-1">
												{#if isWhatsappChannel(channel)}
													<Badge
														variant={whatsappStatusVariant(channel.connectionStatus)}
														class="px-2.5 py-1"
													>
														{whatsappStatusLabels[channel.connectionStatus]}
													</Badge>
													{#if channel.connectionStatus === 'connected' && formattedLastConnectedAt(channel)}
														<span class="type-label-sm text-muted-foreground">
															Terhubung {formattedLastConnectedAt(channel)}
														</span>
													{:else if channel.lastErrorCode}
														<span class="type-label-sm text-destructive">
															{safeWhatsappErrorMessage(channel.lastErrorCode)}
														</span>
													{/if}
												{:else}
													<Badge variant={channel.connected ? 'success' : 'muted'} class="px-2.5 py-1">
														{channel.connected ? 'Terhubung' : 'Dijeda'}
													</Badge>
												{/if}
											</div>
										</Table.Cell>

										<Table.Cell class="px-gutter-lg py-2.5 text-right">
											{#if data.canEditWorkspace}
												<div class="inline-flex items-center justify-end gap-2.5">
													{#if isWhatsappChannel(channel)}
														{#if canGenerateWhatsappQr(channel)}
															<form
																method="POST"
																action="?/generateWhatsappQr"
																use:enhance={() => {
																	generatingQrChannelId = channel.id;
																	actionError = '';
																	return async ({ result, update }) => {
																		generatingQrChannelId = '';
																		if (result.type === 'success') {
																			openWhatsappQrDialog(channel);
																		} else {
																			handleGenerateQrFailure();
																		}
																		await update();
																	};
																}}
															>
																<input type="hidden" name="channelId" value={channel.id} />
																<Button
																	type="submit"
																	variant="secondary"
																	size="sm"
																	disabled={generatingQrChannelId === channel.id}
																>
																	{generatingQrChannelId === channel.id
																		? 'Menyiapkan...'
																		: 'Generate QR'}
																</Button>
															</form>
														{:else if canViewWhatsappQr(channel)}
															<Button
																type="button"
																variant="secondary"
																size="sm"
																onclick={() => openWhatsappQrDialog(channel)}
															>
																{channel.connectionStatus === 'qr_pending'
																	? 'Tampilkan QR'
																	: 'Lihat status'}
															</Button>
														{/if}
													{:else}
														<Switch
															checked={channel.connected}
															onCheckedChange={(checked) => {
																channel.connected = checked;
																void handleToggleChannel(channel.id, checked);
															}}
															aria-label={`Aktifkan ${channel.accountName}`}
														/>
													{/if}
													<Button
														variant="ghost"
														size="icon-sm"
														aria-label={`Hapus ${channel.accountName}`}
														title={`Hapus ${channel.accountName}`}
														onclick={() => handleRemoveChannel(channel.id)}
													>
														<Icon icon="material-symbols:delete-outline" class="size-4" aria-hidden="true" />
													</Button>
												</div>
											{/if}
										</Table.Cell>
									</Table.Row>
								{/each}
							{/if}
						</Table.Body>
					</Table.Root>
				</div>
			</Card.Root>

			<!-- Row 2: Integrasi Odoo (Single Connection) & Webhook API -->
			<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
				<!-- Card 2: Integrasi Odoo (1 Koneksi Tunggal) -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-md p-gutter-lg">
						<div class="flex flex-wrap items-start justify-between gap-3">
							<div class="flex items-center gap-gutter-md">
								<span
									class="flex size-10 shrink-0 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
								>
									<Icon icon="material-symbols:hub-outline" class="size-5" aria-hidden="true" />
								</span>
								<div class="flex flex-col">
									<div class="flex items-center gap-2">
										<h2 class="type-title-lg text-foreground">Integrasi Odoo</h2>
										<Badge variant="outline" class="px-2">1 Koneksi</Badge>
									</div>
									<p class="type-body-sm text-muted-foreground">
										Sinkronisasi kontak pelanggan &amp; status pesanan dari satu instance Odoo ERP.
									</p>
								</div>
							</div>

							<div class="flex items-center gap-2.5">
								<Badge variant={settings.odoo.connected ? 'success' : 'muted'} class="px-2.5 py-1">
									{settings.odoo.connected ? 'Terhubung' : 'Terputus'}
								</Badge>
								<Switch
									bind:checked={settings.odoo.connected}
									disabled={!data.canEditWorkspace}
									aria-label="Aktifkan integrasi Odoo"
								/>
							</div>
						</div>

						<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
							<div class="flex flex-col gap-1.5">
								<Label for="odoo-url" class="type-label-md">URL Server Odoo</Label>
								<Input
									id="odoo-url"
									type="url"
									bind:value={settings.odoo.url}
									disabled={!data.canEditWorkspace}
									placeholder="https://erp.perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-db" class="type-label-md">Nama Database</Label>
								<Input
									id="odoo-db"
									bind:value={settings.odoo.database}
									disabled={!data.canEditWorkspace}
									placeholder="odoo_prod"
									class="type-mono-sm"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-user" class="type-label-md">Username / Email</Label>
								<Input
									id="odoo-user"
									type="email"
									bind:value={settings.odoo.username}
									disabled={!data.canEditWorkspace}
									placeholder="integration@perusahaan.id"
								/>
							</div>

							<div class="flex flex-col gap-1.5">
								<Label for="odoo-key" class="type-label-md">API Key (Server Env)</Label>
								<div class="relative flex items-center">
									<Input
										id="odoo-key"
										type={showOdooKey ? 'text' : 'password'}
										bind:value={settings.odoo.apiKey}
										disabled={!data.canEditWorkspace}
										placeholder="Dikelola via server env/vault"
										class="type-mono-sm pr-10"
									/>
									<button
										type="button"
										onclick={() => (showOdooKey = !showOdooKey)}
										aria-label={showOdooKey ? 'Sembunyikan API Key' : 'Tampilkan API Key'}
										class="absolute right-2.5 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
									>
										<Icon
											icon={showOdooKey
												? 'material-symbols:visibility-off-outline'
												: 'material-symbols:visibility-outline'}
											class="size-4"
											aria-hidden="true"
										/>
									</button>
								</div>
							</div>
						</div>

						<div class="flex flex-col gap-2">
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted px-3.5 py-2.5">
								<span class="type-body-sm text-foreground">Sinkronisasi data kontak pelanggan Odoo</span>
								<Switch
									bind:checked={settings.odoo.syncContacts}
									disabled={!data.canEditWorkspace}
									aria-label="Sinkronisasi kontak Odoo"
								/>
							</div>
							<div class="flex items-center justify-between gap-4 rounded-md border border-border bg-muted px-3.5 py-2.5">
								<span class="type-body-sm text-foreground">Tampilkan kartu pesanan Sales Order di ruang chat</span>
								<Switch
									bind:checked={settings.odoo.syncSalesOrders}
									disabled={!data.canEditWorkspace}
									aria-label="Sinkronisasi pesanan Odoo"
								/>
							</div>
						</div>

						{#if odooTestMessage}
							<div class="flex items-center gap-2 rounded-md border border-border bg-muted px-3 py-2">
								<Icon icon="material-symbols:check-circle-outline" class="size-4 text-success" aria-hidden="true" />
								<span class="type-body-sm text-foreground">{odooTestMessage}</span>
							</div>
						{/if}

						<div class="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-gutter-md">
							<span class="type-mono-sm text-muted-foreground">
								Sinkronisasi: {settings.odoo.lastSync}
							</span>
							{#if data.canEditWorkspace}
								<div class="flex items-center gap-2">
									<Button variant="secondary" size="sm" onclick={handleTestOdoo}>
										Uji Koneksi
									</Button>
									<Button size="sm" onclick={handleSaveOdoo} disabled={isSaving}>
										Simpan Odoo
									</Button>
								</div>
							{/if}
						</div>
					</Card.Root>
				</div>

				<!-- Card 3: Webhook & API -->
				<div class="min-w-0 lg:col-span-6">
					<Card.Root class="gap-gutter-md p-gutter-lg">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Webhook &amp; API</h2>
							<p class="type-body-sm text-muted-foreground">
								Gunakan endpoint ini untuk menerima event pesan masuk dan status pengiriman dari semua kanal terhubung.
							</p>
						</div>

						<div class="flex flex-col gap-gutter-md">
							<div class="flex flex-col gap-1.5">
								<Label for="webhook-url" class="type-label-md">Endpoint Webhook</Label>
								<div class="flex flex-wrap items-center gap-2 sm:flex-nowrap">
									<Input id="webhook-url" value={settings.webhookUrl} readonly class="type-mono-sm min-w-0 flex-1" />
									<Button variant="secondary" size="sm" onclick={handleCopyWebhook} class="shrink-0">
										<Icon
											icon={copiedWebhook
												? 'material-symbols:check'
												: 'material-symbols:content-copy-outline'}
											data-icon="inline-start"
											aria-hidden="true"
										/>
										{copiedWebhook ? 'Tersalin' : 'Salin'}
									</Button>
								</div>
							</div>

							<div class="rounded-md border border-border bg-muted p-3">
								<p class="type-label-md text-foreground">Event Aktif</p>
								<div class="mt-2 flex flex-wrap gap-1.5">
									<Badge variant="outline" class="type-mono-sm">message.received</Badge>
									<Badge variant="outline" class="type-mono-sm">message.sent</Badge>
									<Badge variant="outline" class="type-mono-sm">conversation.resolved</Badge>
									<Badge variant="outline" class="type-mono-sm">odoo.order.synced</Badge>
								</div>
							</div>
						</div>
					</Card.Root>
				</div>
			</div>
		</div>
	{:else if activeTab === 'manajemen'}
		<!-- Manajemen Tab -->
		<div class="flex flex-col gap-gutter-md">
			<div class="flex flex-col gap-gutter-md">
				<div class="flex flex-col gap-1">
					<h2 class="type-title-lg text-foreground">Manajemen Workspace</h2>
					<p class="type-body-sm text-muted-foreground">
						Akses alat pengelolaan workspace dan konfigurasi yang relevan untuk tim Anda.
					</p>
				</div>
			</div>

			{#if data.canEditWorkspace}
				<Card.Root class="gap-gutter-md p-gutter-lg">
					<div class="flex flex-col gap-1">
						<h2 class="type-title-lg text-foreground">Simulasi notifikasi</h2>
						<p class="type-body-sm text-muted-foreground">
							Kirim pesan uji melalui kanal aktif untuk memeriksa alur notifikasi.
						</p>
					</div>
					<div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
						<div class="flex flex-col gap-1.5">
							<Label for="simulation-contact" class="type-label-sm">Nama kontak uji</Label>
							<Input id="simulation-contact" bind:value={simulationContactName} maxlength={200} />
						</div>
						<div class="flex flex-col gap-1.5">
							<Label for="simulation-channel" class="type-label-sm">Kanal (opsional)</Label>
							<select
								id="simulation-channel"
								bind:value={selectedSimulationChannelId}
								class="h-10 rounded-md border border-input bg-background px-3 type-body-sm text-foreground"
							>
								<option value="">Kanal aktif pertama</option>
								{#each simulationChannelItems as channel (channel.value)}
									<option value={channel.value}>{channel.label}</option>
								{/each}
							</select>
						</div>
						<div class="flex flex-col gap-1.5 sm:col-span-2">
							<Label for="simulation-message" class="type-label-sm">Pesan simulasi</Label>
							<textarea
								id="simulation-message"
								bind:value={simulationBody}
								maxlength="1000"
								rows="3"
								class="min-h-20 resize-y rounded-md border border-input bg-background px-3 py-2 type-body-sm text-foreground"
							></textarea>
						</div>
					</div>
					<div class="flex flex-wrap items-center gap-3">
						<Button onclick={simulateNotification} disabled={isSimulating}>
							{isSimulating ? 'Menjalankan...' : 'Jalankan simulasi'}
						</Button>
						{#if simulationMessage}
							<span class="type-body-sm text-success" role="status" aria-live="polite">
								{simulationMessage}
							</span>
						{/if}
						{#if simulationError}
							<span class="type-body-sm text-destructive" role="alert">{simulationError}</span>
						{/if}
					</div>
				</Card.Root>
			{/if}
		</div>
	{:else if activeTab === 'template'}
		<TemplateManagement
			templates={managementData.management?.templates?.templates ?? []}
			actionBase="/template"
		/>
	{:else if activeTab === 'team'}
		<TeamManagement
			teams={managementData.management?.teams?.teams ?? []}
			canManage={managementData.management?.teams?.canManage ?? false}
			actionBase="/team"
		/>
	{:else if activeTab === 'pengguna'}
		<UserManagement
			users={managementData.management?.users?.users ?? []}
			teams={managementData.management?.users?.teams ?? []}
			canManageUsers={managementData.management?.users?.canManageUsers ?? false}
			currentUserId={managementData.management?.users?.currentUserId ?? ''}
			actionBase="/pengguna"
		/>
	{/if}
</div>

<!-- Dialog Tambah Kanal Multi-Akun -->
<Dialog.Root bind:open={addChannelOpen}>
	<Dialog.Content class="sm:max-w-lg">
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Tambah Akun Kanal Baru</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				{selectedProvider === 'whatsapp'
					? 'WhatsApp akan ditambahkan dalam keadaan belum terhubung. Buat QR dari daftar kanal setelah akun dibuat.'
					: 'Pilih jenis kanal yang ingin dihubungkan. Anda dapat menambahkan lebih dari satu akun untuk tiap jenis kanal.'}
			</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action="?/addChannel"
			use:enhance={() => {
				isSaving = true;
				return async ({ result, update }) => {
					isSaving = false;
					if (result.type === 'success') {
						addChannelOpen = false;
						triggerSavedNotice();
					}
					await update();
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			<input type="hidden" name="provider" value={selectedProvider} />
			<input
				type="hidden"
				name="assignedTeamId"
				value={newAssignedTeamId === '__none__' ? '' : newAssignedTeamId}
			/>

			<!-- Provider Selector Grid (WhatsApp, Email, Instagram, Facebook) -->
			<div class="flex flex-col gap-2">
				<span class="type-label-md text-foreground">Pilih Jenis Kanal</span>
				<div class="grid grid-cols-2 gap-gutter-sm">
					{#each CHANNEL_PROVIDERS as provider (provider.id)}
						{@const isSelected = selectedProvider === provider.id}
						<button
							type="button"
							onclick={() => (selectedProvider = provider.id)}
							disabled={!data.canEditWorkspace}
							aria-pressed={isSelected}
							class={cn(
								'flex cursor-pointer items-start gap-2.5 rounded-md border p-3 text-left transition-colors duration-state-change',
								isSelected
									? 'border-transparent bg-conversation-active'
									: 'border-border/60 bg-muted hover:bg-card'
							)}
						>
							<span
								class={cn(
									'flex size-9 shrink-0 items-center justify-center rounded-full',
									providerToneClass(provider.iconTone)
								)}
							>
								<Icon icon={provider.icon} class="size-[18px]" aria-hidden="true" />
							</span>
							<div class="flex min-w-0 flex-col">
								<span class="type-label-lg text-foreground">{provider.label}</span>
								<span class="type-label-sm line-clamp-2 text-muted-foreground">
									{provider.description}
								</span>
							</div>
						</button>
					{/each}
				</div>
			</div>

			<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
				<div class="flex flex-col gap-1.5">
					<Label for="channel-account-name" class="type-label-md">Nama Akun</Label>
					<Input
						id="channel-account-name"
						name="accountName"
						bind:value={newAccountName}
						placeholder={`Contoh: ${activeProviderMeta.label} Cabang Bandung`}
						disabled={!data.canEditWorkspace}
						required
					/>
				</div>

				<div class="flex flex-col gap-1.5">
					<Label for="channel-identifier" class="type-label-md">
						{activeProviderMeta.identifierLabel}
						{#if selectedProvider === 'whatsapp'}
							<span class="type-label-sm text-muted-foreground">(opsional)</span>
						{/if}
					</Label>
					<Input
						id="channel-identifier"
						name="identifier"
						bind:value={newIdentifier}
						placeholder={selectedProvider === 'whatsapp'
							? 'Diisi otomatis setelah WhatsApp dipasangkan'
							: activeProviderMeta.identifierPlaceholder}
						class={activeProviderMeta.isMono ? 'type-mono-sm' : ''}
						disabled={!data.canEditWorkspace}
						required={selectedProvider !== 'whatsapp'}
					/>
				</div>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label class="type-label-md">Team Tujuan (opsional)</Label>
				<Select.Root
					type="single"
					items={teamItems}
					bind:value={newAssignedTeamId}
					disabled={!data.canEditWorkspace}
				>
					<Select.Trigger disabled={!data.canEditWorkspace}>
						<span>{selectedTeamLabel}</span>
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each teamItems as item (item.value)}
								<Select.Item value={item.value} label={item.label} />
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="secondary" onclick={() => (addChannelOpen = false)}>
					Batal
				</Button>
				<Button type="submit" disabled={isSaving || !data.canEditWorkspace}>
					{isSaving
						? 'Menyimpan...'
						: selectedProvider === 'whatsapp'
							? 'Tambah Kanal WhatsApp'
							: `Hubungkan ${activeProviderMeta.label}`}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>

<Dialog.Root open={qrDialogOpen} onOpenChange={handleQrDialogOpenChange}>
	<Dialog.Content class="sm:max-w-md">
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">Hubungkan WhatsApp</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				{qrChannelName} · Pindai QR menggunakan WhatsApp pada ponsel Anda.
			</Dialog.Description>
		</Dialog.Header>

		<div class="flex min-h-64 flex-col items-center justify-center gap-4 rounded-md border border-border bg-muted p-5">
			{#if qrConnectionStatus === 'connected'}
				<Icon
					icon="material-symbols:check-circle-outline"
					class="size-12 text-success"
					aria-hidden="true"
				/>
				<p role="status" class="type-title-md text-center text-foreground">
					WhatsApp berhasil terhubung.
				</p>
			{:else if qrExpired}
				<Icon
					icon="material-symbols:error-outline"
					class="size-10 text-destructive"
					aria-hidden="true"
				/>
				<p role="alert" class="type-body-md text-center text-foreground">
					QR kedaluwarsa. Buat QR baru atau batalkan pairing.
				</p>
				{#if qrExpiresAt !== null}
					<p class="type-body-sm text-center text-muted-foreground">
						Kedaluwarsa {new Date(qrExpiresAt).toLocaleString('id-ID')}
					</p>
				{/if}
			{:else if qrConnectionStatus === 'qr_pending' && qrDataUrl}
				<img
					src={qrDataUrl}
					alt="QR untuk memasangkan WhatsApp"
					class="size-56 max-w-full rounded-md bg-white object-contain p-2"
				/>
				<p class="type-body-sm text-center text-muted-foreground">
					Buka WhatsApp di ponsel, pilih Perangkat tertaut, lalu pindai QR ini.
				</p>
			{:else}
				<Icon
					icon={qrStatusError ? 'material-symbols:error-outline' : 'material-symbols:progress-activity'}
					class={cn('size-10', qrStatusError ? 'text-destructive' : 'animate-spin text-muted-foreground')}
					aria-hidden="true"
				/>
				<p role={qrStatusError ? 'alert' : 'status'} class="type-body-md text-center text-foreground">
					{qrStatusError || whatsappStatusLabels[qrConnectionStatus]}
				</p>
				{#if qrConnectionStatus === 'qr_pending' && !qrDataUrl}
					<p class="type-body-sm text-center text-muted-foreground">Menyiapkan QR...</p>
				{/if}
			{/if}
		</div>

		{#if qrRetryError}
			<p role="alert" class="type-body-sm text-destructive">{qrRetryError}</p>
		{/if}

		{#if qrCloseError}
			<p role="alert" class="type-body-sm text-destructive">{qrCloseError}</p>
		{/if}

		<Dialog.Footer>
			{#if qrConnectionStatus !== 'connected'}
				<Button
					type="button"
					variant="destructive"
					disabled={qrStopInProgress}
					onclick={requestWhatsappPairingCancel}
				>
					{qrStopInProgress ? 'Menghentikan...' : 'Batalkan pairing'}
				</Button>
			{/if}
			{#if qrExpired && qrConnectionStatus !== 'connected' && data.canEditWorkspace}
				{@const retryChannel = settings.channels.find((channel) => channel.id === qrChannelId)}
				{#if retryChannel}
					<form
						data-whatsapp-qr-retry
						method="POST"
						action="?/generateWhatsappQr"
						use:enhance={() => {
							generatingQrChannelId = qrChannelId;
							qrRetryError = '';
							return async ({ result, update }) => {
								generatingQrChannelId = '';
								if (result.type === 'success') {
									openWhatsappQrDialog(retryChannel);
								} else {
									const serverMessage =
										result.type === 'failure' &&
										typeof result.data?.errorMessage === 'string'
											? result.data.errorMessage
											: result.type === 'error' &&
													typeof result.error?.message === 'string'
												? result.error.message
												: '';
									qrRetryError =
										`${serverMessage || 'Gagal memulai proses pemasangan WhatsApp.'} Coba lagi.`;
								}
								await update();
							};
						}}
					>
						<input type="hidden" name="channelId" value={qrChannelId} />
						<Button
							type="button"
							variant="secondary"
							disabled={qrStopInProgress || generatingQrChannelId === qrChannelId}
							onclick={requestNewWhatsappQr}
						>
							{generatingQrChannelId === qrChannelId ? 'Menyiapkan...' : 'Buat QR baru'}
						</Button>
					</form>
				{/if}
			{/if}
			<Button type="button" variant="secondary" onclick={requestQrDialogClose}>
				{qrStopInProgress ? 'Menghentikan...' : 'Tutup'}
			</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
