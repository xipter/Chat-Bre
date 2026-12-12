<script lang="ts">
	import Icon from '@iconify/svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as InputOTP from '#lib/components/ui/input-otp/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let otp = $state('');
	let isVerifying = $state(false);
	let errorMessage = $state('');
	let resentNotice = $state(false);
	let verifiedNotice = $state(false);
	let cooldown = $state(45);

	let targetEmail = $derived(page.url.searchParams.get('email')?.trim() || 'raka@chatbre.id');
	let flow = $derived(page.url.searchParams.get('flow') === 'reset' ? 'reset' : 'login');
	let backHref = $derived(flow === 'reset' ? '/auth/forgot-password' : '/auth/login');
	let backLabel = $derived(flow === 'reset' ? 'Kembali ke lupa sandi' : 'Kembali ke halaman masuk');

	let formattedCooldown = $derived.by(() => {
		const minutes = String(Math.floor(cooldown / 60)).padStart(2, '0');
		const seconds = String(cooldown % 60).padStart(2, '0');
		return `${minutes}:${seconds}`;
	});

	$effect(() => {
		if (cooldown <= 0) return;
		const timer = setInterval(() => {
			cooldown = Math.max(0, cooldown - 1);
		}, 1000);
		return () => clearInterval(timer);
	});

	function handleOtpChange(value: string) {
		if (errorMessage) {
			errorMessage = '';
		}
		if (value.length === 6) {
			void verifyCode(value);
		}
	}

	async function verifyCode(codeToVerify = otp) {
		if (isVerifying) return;
		errorMessage = '';

		if (codeToVerify.length < 6) {
			errorMessage = 'Masukkan lengkap 6 digit kode verifikasi OTP.';
			return;
		}

		isVerifying = true;
		await new Promise((resolve) => setTimeout(resolve, 450));
		isVerifying = false;

		if (codeToVerify === '000000') {
			errorMessage = 'Kode OTP tidak valid atau sudah kedaluwarsa. Coba periksa kembali.';
			return;
		}

		verifiedNotice = true;
		await new Promise((resolve) => setTimeout(resolve, 500));

		if (flow === 'reset') {
			await goto(`/auth/new-password?email=${encodeURIComponent(targetEmail)}`);
		} else {
			await goto('/');
		}
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		void verifyCode(otp);
	}

	function handleResend() {
		if (cooldown > 0) return;
		otp = '';
		errorMessage = '';
		cooldown = 60;
		resentNotice = true;
		setTimeout(() => {
			resentNotice = false;
		}, 3000);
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

		<Badge variant="brand">{flow === 'reset' ? 'Reset Sandi' : 'Verifikasi 2FA'}</Badge>
	</div>

	<!-- Header -->
	<div class="flex flex-col gap-2">
		<span
			class="flex size-11 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
		>
			<Icon icon="material-symbols:mark-email-unread-outline" class="size-5" aria-hidden="true" />
		</span>

		<div class="flex flex-col gap-1">
			<h1 class="type-headline-md text-foreground">Masukkan Kode OTP</h1>
			<p class="type-body-sm text-pretty text-muted-foreground">
				Kami telah mengirimkan 6 digit kode verifikasi ke
				<span class="type-mono-sm font-medium text-foreground">{targetEmail}</span>.
			</p>
		</div>
	</div>

	{#if verifiedNotice}
		<div
			role="status"
			class="flex items-start gap-2.5 rounded-md bg-success-container px-3.5 py-2.5 text-success-container-foreground"
		>
			<Icon
				icon="material-symbols:check-circle-outline"
				class="mt-0.5 size-4 shrink-0"
				aria-hidden="true"
			/>
			<span class="type-body-sm">
				{flow === 'reset'
					? 'Kode terverifikasi. Mengalihkan ke pengaturan kata sandi baru...'
					: 'Kode terverifikasi. Membuka kotak masuk Anda...'}
			</span>
		</div>
	{:else if resentNotice}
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

	{#if errorMessage}
		<div
			role="alert"
			class="flex items-start gap-2.5 rounded-md bg-destructive-container px-3.5 py-2.5 text-destructive-container-foreground"
		>
			<Icon
				icon="material-symbols:error-outline"
				class="mt-0.5 size-4 shrink-0"
				aria-hidden="true"
			/>
			<span class="type-body-sm">{errorMessage}</span>
		</div>
	{/if}

	<!-- OTP Form -->
	<form onsubmit={handleSubmit} class="flex flex-col gap-gutter-lg">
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
					disabled={isVerifying || verifiedNotice}
					class="gap-gutter-sm"
				>
					{#snippet children({ cells })}
						<InputOTP.Group>
							{#each cells.slice(0, 3) as cell, index (index)}
								<InputOTP.Slot {cell} aria-invalid={errorMessage ? true : undefined} />
							{/each}
						</InputOTP.Group>
						<InputOTP.Separator />
						<InputOTP.Group>
							{#each cells.slice(3, 6) as cell, index (index)}
								<InputOTP.Slot {cell} aria-invalid={errorMessage ? true : undefined} />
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
			disabled={otp.length < 6 || isVerifying || verifiedNotice}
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
				<Icon icon="material-symbols:check-circle-outline" data-icon="inline-end" aria-hidden="true" />
			{/if}
		</Button>
	</form>

	<!-- Resend Footer -->
	<div class="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-muted px-3.5 py-2.5">
		<span class="type-body-sm text-muted-foreground">Belum menerima kode?</span>

		{#if cooldown > 0}
			<span class="type-mono-sm text-muted-foreground tabular-nums">
				Kirim ulang dalam {formattedCooldown}
			</span>
		{:else}
			<Button variant="ghost" size="sm" onclick={handleResend} class="h-8 px-3 text-brand hover:text-brand">
				<Icon icon="material-symbols:refresh" data-icon="inline-start" aria-hidden="true" />
				Kirim Ulang Kode
			</Button>
		{/if}
	</div>
</div>
