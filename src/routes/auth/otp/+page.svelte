<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as InputOTP from '#lib/components/ui/input-otp/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let otp = $state('');
	let emailInput = $state('');
	let requestedEmail = $state('');
	let isVerifying = $state(false);
	let isSending = $state(false);
	let clientError = $state('');
	let dismissServerError = $state(false);
	let resentNotice = $state(false);
	let cooldown = $state(0);
	let verifyForm: HTMLFormElement | undefined = $state();

	let queryEmail = $derived(page.url.searchParams.get('email')?.trim() || '');
	let targetEmail = $derived(requestedEmail || queryEmail);
	let hasTargetEmail = $derived(targetEmail.length > 0);
	let flow = $derived(page.url.searchParams.get('flow') === 'reset' ? 'reset' : 'login');
	let backHref = $derived(flow === 'reset' ? '/auth/forgot-password' : '/auth/login');
	let backLabel = $derived(flow === 'reset' ? 'Kembali ke lupa sandi' : 'Kembali ke halaman masuk');

	let activeError = $derived(
		clientError || (!dismissServerError ? (form?.errorMessage ?? '') : '')
	);

	let formattedCooldown = $derived.by(() => {
		const minutes = String(Math.floor(cooldown / 60)).padStart(2, '0');
		const seconds = String(cooldown % 60).padStart(2, '0');
		return `${minutes}:${seconds}`;
	});

	$effect(() => {
		if (queryEmail && cooldown === 0 && !requestedEmail) {
			cooldown = 45;
		}
	});

	$effect(() => {
		if (cooldown <= 0) return;
		const timer = setInterval(() => {
			cooldown = Math.max(0, cooldown - 1);
		}, 1000);
		return () => clearInterval(timer);
	});

	function clearErrors() {
		clientError = '';
		dismissServerError = true;
	}

	function handleOtpChange(value: string) {
		clearErrors();
		if (value.length === 6 && !isVerifying) {
			verifyForm?.requestSubmit();
		}
	}
</script>

<div class="flex flex-col gap-gutter-xl">
	<!-- Back Navigation -->
	<div class="flex items-center justify-between gap-2">
		<a
			href={backHref}
			class="type-label-md inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors duration-state-change hover:text-foreground"
		>
			<Icon icon="material-symbols:arrow-back" class="size-4" aria-hidden="true" />
			<span>{backLabel}</span>
		</a>

		<Badge variant="brand">{flow === 'reset' ? 'Reset Sandi' : 'Verifikasi OTP'}</Badge>
	</div>

	<!-- Header -->
	<div class="flex flex-col gap-2">
		<span
			class="flex size-11 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
		>
			<Icon icon="material-symbols:mark-email-unread-outline" class="size-5" aria-hidden="true" />
		</span>

		<div class="flex flex-col gap-1">
			<h1 class="type-headline-md text-foreground">
				{hasTargetEmail ? 'Masukkan Kode OTP' : 'Masuk dengan Kode OTP'}
			</h1>
			{#if hasTargetEmail}
				<p class="type-body-sm text-pretty text-muted-foreground">
					Kami telah mengirimkan 6 digit kode verifikasi ke
					<span class="type-mono-sm font-medium text-foreground">{targetEmail}</span>.
				</p>
			{:else}
				<p class="type-body-sm text-pretty text-muted-foreground">
					Masukkan email kerja terdaftar Anda untuk menerima kode verifikasi 6 digit.
				</p>
			{/if}
		</div>
	</div>

	{#if resentNotice}
		<div
			role="status"
			class="flex items-start gap-2.5 rounded-md bg-success-container px-3.5 py-2.5 text-success-container-foreground"
		>
			<Icon
				icon="material-symbols:check-circle-outline"
				class="mt-0.5 size-4 shrink-0"
				aria-hidden="true"
			/>
			<span class="type-body-sm">Kode OTP baru telah dikirim ke email Anda.</span>
		</div>
	{/if}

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

	{#if !hasTargetEmail}
		<!-- Step 0: Request OTP Email if opened directly without ?email= -->
		<form
			method="POST"
			action="?/resend"
			novalidate
			use:enhance={({ cancel }) => {
				clearErrors();
				dismissServerError = false;
				const trimmed = emailInput.trim();
				if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) {
					clientError = 'Masukkan alamat email kerja yang valid.';
					cancel();
					return;
				}
				isSending = true;
				return async ({ result, update }) => {
					isSending = false;
					if (result.type === 'success') {
						requestedEmail = trimmed;
						cooldown = 60;
						resentNotice = true;
						setTimeout(() => {
							resentNotice = false;
						}, 3000);
					}
					await update({ reset: false });
				};
			}}
			class="flex flex-col gap-gutter-lg"
		>
			<input type="hidden" name="flow" value={flow} />
			<div class="flex flex-col gap-1.5">
				<Label for="otp-email" class="type-label-md">Email Kerja Terdaftar</Label>
				<Input
					id="otp-email"
					name="email"
					type="email"
					autocomplete="email"
					placeholder="raka@chatbre.id"
					bind:value={emailInput}
					aria-invalid={activeError ? true : undefined}
					oninput={clearErrors}
					disabled={isSending}
					required
				/>
			</div>

			<Button type="submit" disabled={isSending} class="type-label-lg h-11 w-full">
				{#if isSending}
					<Icon
						icon="material-symbols:progress-activity"
						class="animate-spin"
						data-icon="inline-start"
						aria-hidden="true"
					/>
					Mengirim Kode...
				{:else}
					Kirim Kode OTP
					<Icon icon="material-symbols:mail-outline" data-icon="inline-end" aria-hidden="true" />
				{/if}
			</Button>
		</form>
	{:else}
		<!-- OTP Verification Form -->
		<form
			bind:this={verifyForm}
			method="POST"
			action="?/verify"
			use:enhance={({ cancel }) => {
				clearErrors();
				dismissServerError = false;

				if (otp.length < 6) {
					clientError = 'Masukkan lengkap 6 digit kode verifikasi OTP.';
					cancel();
					return;
				}

				isVerifying = true;
				return async ({ update }) => {
					isVerifying = false;
					await update({ reset: false });
				};
			}}
			class="flex flex-col gap-gutter-lg"
		>
			<input type="hidden" name="email" value={targetEmail} />
			<input type="hidden" name="flow" value={flow} />
			<input type="hidden" name="token" value={otp} />

			<div class="flex flex-col gap-2">
				<Label for="otp-code" class="type-label-md">Kode Verifikasi 6 Digit</Label>

				<div class="flex justify-center py-1">
					<InputOTP.Root
						inputId="otp-code"
						maxlength={6}
						pattern="^[0-9]+$"
						inputmode="numeric"
						autocomplete="one-time-code"
						pasteTransformer={(text) => text.replace(/\D/g, '')}
						bind:value={otp}
						onValueChange={handleOtpChange}
						disabled={isVerifying}
						class="gap-gutter-sm"
					>
						{#snippet children({ cells })}
							<InputOTP.Group>
								{#each cells.slice(0, 3) as cell, index (index)}
									<InputOTP.Slot {cell} aria-invalid={activeError ? true : undefined} />
								{/each}
							</InputOTP.Group>
							<InputOTP.Separator />
							<InputOTP.Group>
								{#each cells.slice(3, 6) as cell, index (index)}
									<InputOTP.Slot {cell} aria-invalid={activeError ? true : undefined} />
								{/each}
							</InputOTP.Group>
						{/snippet}
					</InputOTP.Root>
				</div>

				<p class="type-label-sm text-center text-muted-foreground">
					Tips: Anda dapat langsung menempel (paste) 6 digit kode dari email.
				</p>
			</div>

			<Button
				type="submit"
				disabled={otp.length < 6 || isVerifying}
				class="type-label-lg h-11 w-full"
			>
				{#if isVerifying}
					<Icon
						icon="material-symbols:progress-activity"
						class="animate-spin"
						data-icon="inline-start"
						aria-hidden="true"
					/>
					Memverifikasi...
				{:else}
					Verifikasi & Lanjutkan
					<Icon
						icon="material-symbols:check-circle-outline"
						data-icon="inline-end"
						aria-hidden="true"
					/>
				{/if}
			</Button>
		</form>

		<!-- Resend Footer -->
		<div
			class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted px-3.5 py-2.5"
		>
			<span class="type-body-sm text-muted-foreground">Belum menerima kode?</span>

			{#if cooldown > 0}
				<span class="type-mono-sm text-muted-foreground tabular-nums">
					Kirim ulang dalam {formattedCooldown}
				</span>
			{:else}
				<form
					method="POST"
					action="?/resend"
					use:enhance={() => {
						clearErrors();
						dismissServerError = false;
						isSending = true;
						return async ({ result, update }) => {
							isSending = false;
							if (result.type === 'success') {
								otp = '';
								cooldown = 60;
								resentNotice = true;
								setTimeout(() => {
									resentNotice = false;
								}, 3000);
							}
							await update({ reset: false });
						};
					}}
				>
					<input type="hidden" name="email" value={targetEmail} />
					<input type="hidden" name="flow" value={flow} />
					<Button
						type="submit"
						variant="ghost"
						size="sm"
						disabled={isSending}
						class="h-8 px-3 text-brand hover:text-brand"
					>
						<Icon icon="material-symbols:refresh" data-icon="inline-start" aria-hidden="true" />
						{isSending ? 'Mengirim...' : 'Kirim Ulang Kode'}
					</Button>
				</form>
			{/if}
		</div>
	{/if}
</div>
