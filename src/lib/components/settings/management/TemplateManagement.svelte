<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { invalidateAll } from '$app/navigation';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import type { MessageTemplateItem, TemplateCategory } from '#lib/data/templates.js';
	let {
		templates: providedTemplates,
		form = null,
		actionBase = ''
	}: {
		templates: MessageTemplateItem[];
		form?: { errorMessage?: string } | null;
		actionBase?: string;
	} = $props();

	let activeTab = $state<'semua' | 'Umum' | 'Pengiriman' | 'Pembayaran'>('semua');
	let copiedId = $state<string | null>(null);
	let isSubmitting = $state(false);
	let actionError = $state('');
	let actionNotice = $state('');

	let dialogOpen = $state(false);
	let editingId = $state<string | null>(null);
	let formShortcut = $state('');
	let formTitle = $state('');
	let formCategory = $state<TemplateCategory>('Umum');
	let formBody = $state('');

	const categoryOptions: { value: TemplateCategory; label: string }[] = [
		{ value: 'Umum', label: 'Umum' },
		{ value: 'Pengiriman', label: 'Pengiriman' },
		{ value: 'Pembayaran', label: 'Pembayaran' }
	];

	let templates = $derived(providedTemplates);
	let generalCount = $derived(templates.filter((t) => t.category === 'Umum').length);
	let shippingCount = $derived(templates.filter((t) => t.category === 'Pengiriman').length);
	let paymentCount = $derived(templates.filter((t) => t.category === 'Pembayaran').length);

	let filteredTemplates = $derived(
		activeTab === 'semua'
			? templates
			: templates.filter((item) => item.category === activeTab)
	);

	function actionFor(action: string) {
		return actionBase ? `${actionBase}?/${action}` : `?/${action}`;
	}

	function resultError(
		result: { type: string; data?: unknown; error?: { message?: string } },
		fallback: string
	) {
		if (
			result.type === 'failure' &&
			result.data &&
			typeof result.data === 'object' &&
			'errorMessage' in result.data &&
			typeof result.data.errorMessage === 'string'
		) {
			return result.data.errorMessage;
		}
		return result.type === 'error' ? (result.error?.message ?? fallback) : fallback;
	}

	function openCreateDialog() {
		editingId = null;
		formShortcut = '/';
		formTitle = '';
		formCategory = 'Umum';
		formBody = '';
		dialogOpen = true;
	}

	function openEditDialog(item: MessageTemplateItem) {
		editingId = item.id;
		formShortcut = item.shortcut;
		formTitle = item.title;
		formCategory = item.category;
		formBody = item.body;
		dialogOpen = true;
	}

	async function handleCopy(item: MessageTemplateItem) {
		try {
			await navigator.clipboard.writeText(item.body);
		} catch {
			// Fallback silent if clipboard API is unavailable
		}
		copiedId = item.id;
		setTimeout(() => {
			if (copiedId === item.id) copiedId = null;
		}, 1800);

	}
</script>

<div class="flex flex-col gap-gutter-md">
	<!-- Page Header + Filter Tabs & Action Bar -->
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<div class="flex flex-wrap items-center gap-gutter-sm">
			<h1 class="type-title-lg text-foreground">Template Pesan</h1>

			<Tabs.Root bind:value={activeTab}>
				<Tabs.List aria-label="Kategori template">
					<Tabs.Trigger value="semua">
						<span>Semua</span>
						<Badge variant={activeTab === 'semua' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{templates.length}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Umum">
						<span>Umum</span>
						<Badge variant={activeTab === 'Umum' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{generalCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Pengiriman">
						<span>Pengiriman</span>
						<Badge variant={activeTab === 'Pengiriman' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{shippingCount}
						</Badge>
					</Tabs.Trigger>
					<Tabs.Trigger value="Pembayaran">
						<span>Pembayaran</span>
						<Badge variant={activeTab === 'Pembayaran' ? 'brand' : 'outline'} class="px-1.5 tabular-nums">
							{paymentCount}
						</Badge>
					</Tabs.Trigger>
				</Tabs.List>
			</Tabs.Root>
		</div>

		<Tooltip.Root>
			<Tooltip.Trigger>
				{#snippet child({ props })}
					<Button
						{...props}
						size="icon"
						onclick={openCreateDialog}
						aria-label="Buat Template"
						title="Buat Template"
					>
						<Icon icon="material-symbols:add-circle-outline" class="size-[18px]" aria-hidden="true" />
					</Button>
				{/snippet}
			</Tooltip.Trigger>
			<Tooltip.Content side="bottom" sideOffset={6}>
				<span>Buat Template</span>
			</Tooltip.Content>
		</Tooltip.Root>
	</div>

	{#if actionNotice}
		<div role="status" class="rounded-md bg-success-container px-gutter-lg py-2.5 text-success-container-foreground">
			<span class="type-body-sm">{actionNotice}</span>
		</div>
	{/if}

	{#if actionError || form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{actionError || form?.errorMessage}</span>
		</div>
	{/if}

	<!-- 3-Column Template Cards Grid -->
	<div class="grid grid-cols-1 items-stretch gap-gutter-md md:grid-cols-2 lg:grid-cols-3">
		{#if filteredTemplates.length === 0}
			<div class="col-span-full rounded-lg border border-dashed border-border px-gutter-lg py-10 text-center">
				<p class="type-title-md text-foreground">Belum ada template pesan.</p>
				<p class="type-body-sm text-muted-foreground">Buat template untuk mempercepat balasan kepada pelanggan.</p>
			</div>
		{:else}
			{#each filteredTemplates as item (item.id)}
			<Card.Root class="h-full justify-between gap-gutter-md p-gutter-lg">
				<div class="flex flex-col gap-gutter-md">
					<div class="flex items-center justify-between gap-2">
						<span class="type-mono-sm rounded-full bg-secondary px-2.5 py-1 text-foreground">
							{item.shortcut}
						</span>
						<Badge variant={item.tone} class="px-2.5 py-1 tabular-nums">
							{item.usageCount}x dipakai
						</Badge>
					</div>

					<div class="flex flex-col gap-1">
						<h2 class="type-title-md text-foreground">{item.title}</h2>
						<p class="type-body-sm text-pretty text-muted-foreground">{item.body}</p>
					</div>
				</div>

				<div class="grid grid-cols-2 gap-gutter-sm pt-gutter-sm">
					<form
						method="POST"
						action={actionFor('incrementUsage')}
						use:enhance={() => {
							actionError = '';
							return async ({ result, update }) => {
								if (result.type === 'success') {
									actionNotice = 'Penggunaan template diperbarui.';
									await update({ navigate: false });
									await invalidateAll();
								} else {
									actionError = resultError(result, 'Gagal memperbarui penggunaan template.');
									await update({ reset: false, navigate: false });
								}
							};
						}}
					>
						<input type="hidden" name="id" value={item.id} />
						<Button type="submit" variant="secondary" size="sm" onclick={() => handleCopy(item)}>
							<Icon
								icon={copiedId === item.id
									? 'material-symbols:check'
									: 'material-symbols:content-copy-outline'}
								data-icon="inline-start"
								aria-hidden="true"
							/>
							{copiedId === item.id ? 'Tersalin' : 'Salin'}
						</Button>
					</form>
					<Button size="sm" onclick={() => openEditDialog(item)}>
						<Icon icon="material-symbols:edit-outline" data-icon="inline-start" aria-hidden="true" />
						Ubah
					</Button>
				</div>
			</Card.Root>
			{/each}
		{/if}
	</div>
</div>

<!-- Create / Edit Template Dialog -->
<Dialog.Root bind:open={dialogOpen}>
	<Dialog.Content>
		<Dialog.Header>
			<Dialog.Title class="type-title-lg">
				{editingId ? 'Ubah Template Pesan' : 'Buat Template Pesan Baru'}
			</Dialog.Title>
			<Dialog.Description class="type-body-sm text-muted-foreground">
				Gunakan placeholder seperti <code>{'{nama}'}</code> atau <code>{'{no_order}'}</code> untuk balasan cepat.
			</Dialog.Description>
		</Dialog.Header>

		<form
			method="POST"
			action={actionFor('save')}
			use:enhance={() => {
				isSubmitting = true;
				return async ({ result, update }) => {
					isSubmitting = false;
					if (result.type === 'success') {
						dialogOpen = false;
						actionNotice = 'Template berhasil disimpan.';
						await update({ reset: true, navigate: false });
						await invalidateAll();
					} else {
						actionError = resultError(result, 'Gagal menyimpan template.');
						await update({ reset: false, navigate: false });
					}
				};
			}}
			class="flex flex-col gap-gutter-md"
		>
			{#if editingId}
				<input type="hidden" name="id" value={editingId} />
			{/if}
			<input type="hidden" name="category" value={formCategory} />

			<div class="grid grid-cols-1 gap-gutter-md sm:grid-cols-2">
				<div class="flex flex-col gap-1.5">
					<Label for="tpl-shortcut" class="type-label-md">Shortcut</Label>
					<Input
						id="tpl-shortcut"
						name="shortcut"
						bind:value={formShortcut}
						placeholder="/salam"
						required
					/>
				</div>
				<div class="flex flex-col gap-1.5">
					<Label class="type-label-md">Kategori</Label>
					<Select.Root type="single" items={categoryOptions} bind:value={formCategory}>
						<Select.Trigger>
							<span>{formCategory}</span>
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each categoryOptions as opt (opt.value)}
									<Select.Item value={opt.value} label={opt.label} />
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="tpl-title" class="type-label-md">Judul Template</Label>
				<Input
					id="tpl-title"
					name="title"
					bind:value={formTitle}
					placeholder="Contoh: Salam Pembuka Pelanggan"
					required
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<Label for="tpl-body" class="type-label-md">Isi Pesan</Label>
				<Textarea
					id="tpl-body"
					name="body"
					bind:value={formBody}
					placeholder="Tulis isi pesan template..."
					required
				/>
			</div>

			<Dialog.Footer class="pt-2">
				<Button type="button" variant="secondary" onclick={() => (dialogOpen = false)}>Batal</Button>
				<Button type="submit" disabled={isSubmitting}>
					{isSubmitting ? 'Menyimpan...' : 'Simpan Template'}
				</Button>
			</Dialog.Footer>
		</form>
	</Dialog.Content>
</Dialog.Root>
