<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { cn } from '#lib/utils.js';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let newPassword = $state('');
	let confirmPassword = $state('');
	let showNewPassword = $state(false);
	let showConfirmPassword = $state(false);
	let isSubmitting = $state(false);
	let clientError = $state('');
	let clientNewPasswordError = $state(false);
	let clientConfirmPasswordError = $state(false);
	let dismissServerError = $state(false);

	let activeError = $derived(
		clientError || (!dismissServerError ? (form?.errorMessage ?? '') : '')
	);
	let newPasswordError = $derived(
		clientNewPasswordError || (!dismissServerError && form?.field === 'newPassword')
	);
	let confirmPasswordError = $derived(
		clientConfirmPasswordError || (!dismissServerError && form?.field === 'confirmPassword')
	);

	let checks = $derived({
		minLength: newPassword.length >= 8,
		mixedCase: /[a-z]/.test(newPassword) && /[A-Z]/.test(newPassword),
		hasNumber: /\d/.test(newPassword),
		hasSymbol: /[^A-Za-z0-9]/.test(newPassword)
	});

	let strengthScore = $derived(
		Number(checks.minLength) +
			Number(checks.mixedCase) +
			Number(checks.hasNumber) +
			Number(checks.hasSymbol)
	);

	let strengthMeta = $derived.by(() => {
		if (!newPassword) {
			return { label: 'Belum diisi', barClass: 'bg-border', badgeVariant: 'muted' as const };
		}
		if (strengthScore <= 1) {
			return { label: 'Lemah', barClass: 'bg-destructive', badgeVariant: 'destructive' as const };
		}
		if (strengthScore === 2) {
			return { label: 'Cukup', barClass: 'bg-warning', badgeVariant: 'warning' as const };
		}
		if (strengthScore === 3) {
			return { label: 'Baik', barClass: 'bg-brand', badgeVariant: 'brand' as const };
		}
		return { label: 'Kuat', barClass: 'bg-success', badgeVariant: 'success' as const };
	});

	let passwordsMatch = $derived(confirmPassword.length > 0 && newPassword === confirmPassword);
	let passwordsMismatch = $derived(confirmPassword.length > 0 && newPassword !== confirmPassword);

	const requirements: { key: keyof typeof checks; label: string }[] = [
		{ key: 'minLength', label: 'Minimal 8 karakter' },
		{ key: 'mixedCase', label: 'Kombinasi huruf besar & kecil' },
		{ key: 'hasNumber', label: 'Mengandung minimal 1 angka' },
		{ key: 'hasSymbol', label: 'Mengandung simbol (!@#$%)' }
	];

	function clearErrors() {
		clientError = '';
		clientNewPasswordError = false;
		clientConfirmPasswordError = false;
		dismissServerError = true;
	}
</script>

<div class="flex flex-col gap-gutter-xl">
	<!-- Top Navigation -->
	<div class="flex items-center justify-between gap-2">
		<a
			href="/auth/login"
			class="type-label-md inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors duration-state-change hover:text-foreground"
		>
			<Icon icon="material-symbols:arrow-back" class="size-4" aria-hidden="true" />
			<span>Kembali ke halaman masuk</span>
		</a>

		<Badge variant="brand">Kata Sandi Baru</Badge>
	</div>

	<!-- Header -->
	<div class="flex flex-col gap-2">
		<span
			class="flex size-11 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
		>
			<Icon icon="material-symbols:password" class="size-5" aria-hidden="true" />
		</span>

		<div class="flex flex-col gap-1">
			<h1 class="type-headline-md text-foreground">Buat Kata Sandi Baru</h1>
			{#if data.hasSession && data.email}
				<p class="type-body-sm text-pretty text-muted-foreground">
					Atur kata sandi baru yang kuat untuk akun
					<span class="type-mono-sm font-medium text-foreground">{data.email}</span>.
				</p>
			{:else}
				<p class="type-body-sm text-pretty text-muted-foreground">
					Buka halaman ini melalui tautan atau kode OTP pemulihan dari email Anda.
				</p>
			{/if}
		</div>
	</div>

	{#if !data.hasSession}
		<div
			role="alert"
			class="flex items-start gap-2.5 rounded-md bg-warning-container px-3.5 py-3 text-warning-container-foreground"
		>
			<Icon
				icon="material-symbols:warning-outline"
				class="mt-0.5 size-4 shrink-0"
				aria-hidden="true"
			/>
			<div class="flex flex-col gap-1">
				<span class="type-label-md">Sesi pemulihan belum aktif</span>
				<span class="type-body-sm">
					Tautan atau sesi reset kata sandi tidak ditemukan atau sudah kedaluwarsa. Minta ulang
					instruksi reset melalui email Anda.
				</span>
			</div>
		</div>

		<Button href="/auth/forgot-password" class="type-label-lg h-11 w-full">
			Minta Tautan Reset Baru
			<Icon icon="material-symbols:arrow-forward" data-icon="inline-end" aria-hidden="true" />
		</Button>
	{:else}
		{#if activeError}
			<div
				role="alert"
				class="flex items-start gap-2.5 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
			>
				<Icon
					icon="material-symbols:error-outline"
					class="mt-0.5 size-4 shrink-0"
					aria-hidden="true"
				/>
				<span class="type-body-sm">{activeError}</span>
			</div>
		{/if}

		<!-- Form -->
		<form
			method="POST"
			novalidate
			use:enhance={({ cancel }) => {
				clearErrors();
				dismissServerError = false;

				if (!checks.minLength || !checks.mixedCase || !checks.hasNumber) {
					clientNewPasswordError = true;
					clientError =
						'Kata sandi baru harus minimal 8 karakter dengan kombinasi huruf besar, huruf kecil, dan angka.';
					cancel();
					return;
				}

				if (newPassword !== confirmPassword) {
					clientConfirmPasswordError = true;
					clientError = 'Konfirmasi kata sandi tidak cocok dengan kata sandi baru.';
					cancel();
					return;
				}

				isSubmitting = true;
				return async ({ update }) => {
					isSubmitting = false;
					await update({ reset: false });
				};
			}}
			class="flex flex-col gap-gutter-lg"
		>
			<div class="flex flex-col gap-gutter-md">
				<!-- New Password -->
				<div class="flex flex-col gap-1.5">
					<Label for="new-password" class="type-label-md">Kata Sandi Baru</Label>
					<div class="relative flex items-center">
						<Input
							id="new-password"
							name="newPassword"
							type={showNewPassword ? 'text' : 'password'}
							autocomplete="new-password"
							placeholder="Minimal 8 karakter"
							bind:value={newPassword}
							aria-invalid={newPasswordError || undefined}
							oninput={clearErrors}
							disabled={isSubmitting}
							class="pr-11"
							required
						/>
						<button
							type="button"
							onclick={() => (showNewPassword = !showNewPassword)}
							aria-label={showNewPassword
								? 'Sembunyikan kata sandi baru'
								: 'Tampilkan kata sandi baru'}
							class="absolute right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
						>
							<Icon
								icon={showNewPassword
									? 'material-symbols:visibility-off-outline'
									: 'material-symbols:visibility-outline'}
								class="size-4"
								aria-hidden="true"
							/>
						</button>
					</div>
				</div>

				<!-- Strength Meter & Checklist -->
				<div class="flex flex-col gap-2.5 rounded-md border border-border bg-muted p-3.5">
					<div class="flex items-center justify-between gap-2">
						<span class="type-label-sm text-muted-foreground">Kekuatan Kata Sandi</span>
						<Badge variant={strengthMeta.badgeVariant}>{strengthMeta.label}</Badge>
					</div>

					<div class="grid grid-cols-4 gap-1.5" aria-hidden="true">
						{#each [1, 2, 3, 4] as segment (segment)}
							<span
								class={cn(
									'h-1.5 rounded-full transition-colors duration-state-change',
									segment <= strengthScore ? strengthMeta.barClass : 'bg-border'
								)}
							></span>
						{/each}
					</div>

					<ul class="grid grid-cols-1 gap-1.5 pt-0.5 sm:grid-cols-2">
						{#each requirements as req (req.key)}
							{@const met = checks[req.key]}
							<li
								class={cn(
									'type-label-sm flex items-center gap-1.5 transition-colors duration-state-change',
									met ? 'text-foreground' : 'text-muted-foreground'
								)}
							>
								<Icon
									icon={met
										? 'material-symbols:check-circle'
										: 'material-symbols:radio-button-unchecked'}
									class={cn('size-3.5 shrink-0', met ? 'text-success' : 'text-muted-foreground')}
									aria-hidden="true"
								/>
								<span>{req.label}</span>
							</li>
						{/each}
					</ul>
				</div>

				<!-- Confirm Password -->
				<div class="flex flex-col gap-1.5">
					<div class="flex items-center justify-between gap-2">
						<Label for="confirm-password" class="type-label-md">Konfirmasi Kata Sandi</Label>
						{#if passwordsMatch}
							<span class="type-label-sm inline-flex items-center gap-1 text-success">
								<Icon
									icon="material-symbols:check-circle-outline"
									class="size-3.5"
									aria-hidden="true"
								/>
								Cocok
							</span>
						{:else if passwordsMismatch}
							<span class="type-label-sm inline-flex items-center gap-1 text-destructive">
								<Icon icon="material-symbols:error-outline" class="size-3.5" aria-hidden="true" />
								Belum cocok
							</span>
						{/if}
					</div>

					<div class="relative flex items-center">
						<Input
							id="confirm-password"
							name="confirmPassword"
							type={showConfirmPassword ? 'text' : 'password'}
							autocomplete="new-password"
							placeholder="Ulangi kata sandi baru"
							bind:value={confirmPassword}
							aria-invalid={confirmPasswordError || passwordsMismatch || undefined}
							oninput={clearErrors}
							disabled={isSubmitting}
							class="pr-11"
							required
						/>
						<button
							type="button"
							onclick={() => (showConfirmPassword = !showConfirmPassword)}
							aria-label={showConfirmPassword
								? 'Sembunyikan konfirmasi kata sandi'
								: 'Tampilkan konfirmasi kata sandi'}
							class="absolute right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
						>
							<Icon
								icon={showConfirmPassword
									? 'material-symbols:visibility-off-outline'
									: 'material-symbols:visibility-outline'}
								class="size-4"
								aria-hidden="true"
							/>
						</button>
					</div>
				</div>
			</div>

			<Button type="submit" disabled={isSubmitting} class="type-label-lg h-11 w-full">
				{#if isSubmitting}
					<Icon
						icon="material-symbols:progress-activity"
						class="animate-spin"
						data-icon="inline-start"
						aria-hidden="true"
					/>
					Menyimpan...
				{:else}
					Simpan Kata Sandi Baru
					<Icon
						icon="material-symbols:check-circle-outline"
						data-icon="inline-end"
						aria-hidden="true"
					/>
				{/if}
			</Button>
		</form>
	{/if}
</div>
