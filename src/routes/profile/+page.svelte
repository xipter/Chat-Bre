<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import type { ProfileData } from '#lib/data/settings.js';
	import { statusBadgeVariant } from '#lib/data/users.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let fullName = $state('');
	let phone = $state('');
	let status = $state<ProfileData['status']>('Online');
	let isSaving = $state(false);
	let savedNotice = $state(false);

	$effect(() => {
		fullName = data.profile.fullName;
		phone = data.profile.phone;
		status = data.profile.status;
	});

	let initials = $derived.by(() => {
		const parts = fullName.trim().split(/\s+/).filter(Boolean).slice(0, 2);
		return parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || data.profile.initials;
	});

	const statusOptions: { value: ProfileData['status']; label: string }[] = [
		{ value: 'Online', label: 'Online' },
		{ value: 'Sibuk', label: 'Sibuk' },
		{ value: 'Offline', label: 'Offline' }
	];
</script>

<div class="flex flex-col gap-gutter-md">
	<div class="flex flex-wrap items-center justify-between gap-gutter-sm border-b border-border pb-gutter-sm">
		<h1 class="type-title-lg text-foreground">Profile</h1>
		{#if savedNotice}
			<Badge variant="success" class="h-8 px-3">
				<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
				Profil berhasil diperbarui
			</Badge>
		{/if}
	</div>

	{#if form?.errorMessage}
		<div role="alert" class="flex items-center gap-2 rounded-md bg-destructive-container px-gutter-lg py-2.5 text-destructive-container-foreground">
			<Icon icon="material-symbols:error-outline" class="size-4" aria-hidden="true" />
			<span class="type-body-sm">{form.errorMessage}</span>
		</div>
	{/if}

	<div class="grid grid-cols-1 items-start gap-gutter-md lg:grid-cols-12">
		<!-- Left Column: Identity & Performance Summary -->
		<div class="min-w-0 lg:col-span-4">
			<Card.Root class="items-center gap-gutter-md p-gutter-lg text-center">
				<div class="relative">
					<Avatar.Root class="size-24 border border-border">
						<Avatar.Fallback class="type-headline-lg">{initials}</Avatar.Fallback>
					</Avatar.Root>
				</div>

				<div class="flex flex-col items-center gap-1">
					<h2 class="type-headline-md text-foreground">{fullName}</h2>
					<span class="type-body-sm text-muted-foreground">
						{data.profile.role} • {data.profile.team}
					</span>
					<Badge variant={statusBadgeVariant(status)} class="mt-1 px-3 py-1">
						{status}
					</Badge>
				</div>

				<div class="grid w-full grid-cols-3 gap-gutter-sm border-t border-border pt-gutter-md">
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.resolved}</span>
						<span class="type-label-sm text-muted-foreground">Selesai</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.rating}</span>
						<span class="type-label-sm text-muted-foreground">Rating</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2">
						<span class="type-title-lg text-foreground tabular-nums">{data.profile.stats.responseTime}</span>
						<span class="type-label-sm text-muted-foreground">Respon</span>
					</div>
				</div>
			</Card.Root>
		</div>

		<!-- Right Column: Personal Info & Security -->
		<div class="flex flex-col gap-gutter-md lg:col-span-8">
			<Card.Root class="gap-gutter-md p-gutter-lg">
				<form
					method="POST"
					action="?/save"
					use:enhance={() => {
						isSaving = true;
						return async ({ result, update }) => {
							isSaving = false;
							if (result.type === 'success') {
								savedNotice = true;
								setTimeout(() => {
									savedNotice = false;
								}, 2500);
							}
							await update({ reset: false });
						};
					}}
					class="flex flex-col gap-gutter-md"
				>
					<input type="hidden" name="status" value={status} />

					<div class="flex flex-wrap items-center justify-between gap-4">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Informasi Pribadi</h2>
							<p class="type-body-sm text-muted-foreground">
								Detail profil Anda yang terlihat oleh anggota tim lain.
							</p>
						</div>

						<Tooltip.Root>
							<Tooltip.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										type="submit"
										size="icon"
										disabled={isSaving}
										aria-label={isSaving ? 'Menyimpan profil' : 'Simpan Profil'}
										title={isSaving ? 'Menyimpan profil' : 'Simpan Profil'}
									>
										<Icon icon="material-symbols:save-outline" class="size-[18px]" aria-hidden="true" />
									</Button>
								{/snippet}
							</Tooltip.Trigger>
							<Tooltip.Content side="bottom" sideOffset={6}>
								<span>{isSaving ? 'Menyimpan...' : 'Simpan Profil'}</span>
							</Tooltip.Content>
						</Tooltip.Root>
					</div>

					<div class="grid grid-cols-1 gap-gutter-md md:grid-cols-2">
						<div class="flex flex-col gap-1.5">
							<Label for="profile-name" class="type-label-md">Nama Lengkap</Label>
							<Input id="profile-name" name="fullName" bind:value={fullName} required />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-email" class="type-label-md">Email Kerja</Label>
							<Input id="profile-email" type="email" value={data.profile.email} readonly />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-phone" class="type-label-md">Nomor Telepon</Label>
							<Input id="profile-phone" name="phone" type="tel" bind:value={phone} class="tabular-nums" />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Status Ketersediaan</Label>
							<Select.Root type="single" items={statusOptions} bind:value={status}>
								<Select.Trigger>
									<span>{status}</span>
								</Select.Trigger>
								<Select.Content>
									<Select.Group>
										{#each statusOptions as opt (opt.value)}
											<Select.Item value={opt.value} label={opt.label} />
										{/each}
									</Select.Group>
								</Select.Content>
							</Select.Root>
						</div>

						<div class="flex flex-col gap-1.5 md:col-span-2">
							<Label for="profile-role" class="type-label-md">Peran</Label>
							<Input id="profile-role" value={data.profile.role} readonly />
						</div>
					</div>
				</form>
			</Card.Root>

			<Card.Root class="gap-gutter-md p-gutter-lg">
				<h2 class="type-title-lg text-foreground">Keamanan Akun</h2>

				<div class="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-muted p-3">
					<div class="flex flex-col">
						<span class="type-label-lg text-foreground">Kata Sandi Akun</span>
						<span class="type-body-sm text-muted-foreground">
							Perbarui kata sandi Anda secara berkala untuk menjaga keamanan workspace.
						</span>
					</div>

					<Button variant="secondary" size="sm" href="/auth/new-password">
						<Icon icon="material-symbols:password" data-icon="inline-start" aria-hidden="true" />
						Ubah Kata Sandi
					</Button>
				</div>
			</Card.Root>
		</div>
	</div>
</div>
