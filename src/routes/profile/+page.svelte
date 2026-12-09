<script lang="ts">
	import Icon from '@iconify/svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { DUMMY_PROFILE_DATA, type ProfileData } from '#lib/data/settings.js';
	import { statusBadgeVariant } from '#lib/data/users.js';

	let profile = $state<ProfileData>(structuredClone(DUMMY_PROFILE_DATA));
	let savedNotice = $state(false);

	const statusOptions: { value: ProfileData['status']; label: string }[] = [
		{ value: 'Online', label: 'Online' },
		{ value: 'Sibuk', label: 'Sibuk' },
		{ value: 'Offline', label: 'Offline' }
	];

	function handleSaveProfile(event: SubmitEvent) {
		event.preventDefault();
		const parts = profile.fullName.trim().split(/\s+/).slice(0, 2);
		profile.initials = parts.map((p) => p[0]?.toUpperCase() ?? '').join('') || 'RP';
		savedNotice = true;
		setTimeout(() => {
			savedNotice = false;
		}, 2500);
	}
</script>

<div class="flex flex-col gap-gutter-lg">
	<div class="flex flex-wrap items-center justify-between gap-gutter-md border-b border-border pb-gutter-md">
		<h1 class="type-headline-md text-foreground">Profile</h1>
		{#if savedNotice}
			<Badge variant="success" class="h-8 px-3">
				<Icon icon="material-symbols:check-circle-outline" class="size-3.5" aria-hidden="true" />
				Profil berhasil diperbarui
			</Badge>
		{/if}
	</div>

	<div class="grid grid-cols-1 items-start gap-gutter-lg lg:grid-cols-12">
		<!-- Left Column: Identity & Performance Summary -->
		<div class="min-w-0 lg:col-span-4">
			<Card.Root class="items-center gap-gutter-lg p-gutter-xl text-center">
				<div class="relative">
					<Avatar.Root class="size-24 border border-border">
						<Avatar.Fallback class="type-headline-lg">{profile.initials}</Avatar.Fallback>
					</Avatar.Root>
					<button
						type="button"
						aria-label="Ubah foto profil"
						title="Ubah foto profil"
						class="absolute right-0 bottom-0 inline-flex size-8 cursor-pointer items-center justify-center rounded-full border border-border bg-card text-foreground transition-colors duration-state-change hover:bg-secondary"
					>
						<Icon icon="material-symbols:photo-camera-outline" class="size-4" aria-hidden="true" />
					</button>
				</div>

				<div class="flex flex-col items-center gap-1">
					<h2 class="type-headline-md text-foreground">{profile.fullName}</h2>
					<span class="type-body-sm text-muted-foreground">
						{profile.role} • {profile.team}
					</span>
					<Badge variant={statusBadgeVariant(profile.status)} class="mt-1 px-3 py-1">
						{profile.status}
					</Badge>
				</div>

				<div class="grid w-full grid-cols-3 gap-gutter-sm border-t border-border pt-gutter-md">
					<div class="flex flex-col items-center rounded-md bg-muted p-2.5">
						<span class="type-title-lg text-foreground tabular-nums">{profile.stats.resolved}</span>
						<span class="type-label-sm text-muted-foreground">Selesai</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2.5">
						<span class="type-title-lg text-foreground tabular-nums">{profile.stats.rating}</span>
						<span class="type-label-sm text-muted-foreground">Rating</span>
					</div>
					<div class="flex flex-col items-center rounded-md bg-muted p-2.5">
						<span class="type-title-lg text-foreground tabular-nums">{profile.stats.responseTime}</span>
						<span class="type-label-sm text-muted-foreground">Respon</span>
					</div>
				</div>
			</Card.Root>
		</div>

		<!-- Right Column: Personal Info & Security -->
		<div class="flex flex-col gap-gutter-lg lg:col-span-8">
			<Card.Root class="gap-gutter-lg p-gutter-xl">
				<form onsubmit={handleSaveProfile} class="flex flex-col gap-gutter-lg">
					<div class="flex flex-wrap items-center justify-between gap-4">
						<div class="flex flex-col gap-1">
							<h2 class="type-title-lg text-foreground">Informasi Pribadi</h2>
							<p class="type-body-sm text-muted-foreground">
								Detail profil Anda yang terlihat oleh anggota tim lain.
							</p>
						</div>

						<Button type="submit" class="type-label-lg">
							<Icon icon="material-symbols:save-outline" data-icon="inline-start" aria-hidden="true" />
							Simpan Profil
						</Button>
					</div>

					<div class="grid grid-cols-1 gap-gutter-lg md:grid-cols-2">
						<div class="flex flex-col gap-1.5">
							<Label for="profile-name" class="type-label-md">Nama Lengkap</Label>
							<Input id="profile-name" bind:value={profile.fullName} required />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-email" class="type-label-md">Email Kerja</Label>
							<Input id="profile-email" type="email" bind:value={profile.email} required />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label for="profile-phone" class="type-label-md">Nomor Telepon</Label>
							<Input id="profile-phone" type="tel" bind:value={profile.phone} class="tabular-nums" />
						</div>

						<div class="flex flex-col gap-1.5">
							<Label class="type-label-md">Status Ketersediaan</Label>
							<Select.Root type="single" items={statusOptions} bind:value={profile.status}>
								<Select.Trigger>
									<span>{profile.status}</span>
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
							<Input id="profile-role" value={profile.role} readonly />
						</div>
					</div>
				</form>
			</Card.Root>

			<Card.Root class="gap-gutter-md p-gutter-xl">
				<h2 class="type-title-lg text-foreground">Keamanan Akun</h2>

				<div class="flex flex-wrap items-center justify-between gap-4 rounded-md border border-border bg-muted p-3.5">
					<div class="flex flex-col">
						<span class="type-label-lg text-foreground">Autentikasi Dua Faktor (2FA)</span>
						<span class="type-body-sm text-muted-foreground">
							Lindungi akun dengan kode verifikasi tambahan saat login.
						</span>
					</div>

					<div class="flex items-center gap-3">
						<Badge variant={profile.twoFactorEnabled ? 'success' : 'muted'} class="px-2.5 py-1">
							{profile.twoFactorEnabled ? 'Aktif' : 'Nonaktif'}
						</Badge>
						<Switch
							bind:checked={profile.twoFactorEnabled}
							aria-label="Autentikasi Dua Faktor 2FA"
						/>
					</div>
				</div>
			</Card.Root>
		</div>
	</div>
</div>
