<script lang="ts">
	import Icon from '@iconify/svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';

	let email = $state('');
	let submittedEmail = $state('');
	let isSubmitting = $state(false);
	let errorMessage = $state('');
	let emailSent = $state(false);
	let cooldown = $state(0);
	let resentNotice = $state(false);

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

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		errorMessage = '';

		const trimmedEmail = email.trim();
		if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
			errorMessage = 'Masukkan alamat email kerja terdaftar yang valid.';
			return;
		}

		isSubmitting = true;
		await new Promise((resolve) => setTimeout(resolve, 450));
		isSubmitting = false;

		submittedEmail = trimmedEmail;
		emailSent = true;
		cooldown = 60;
	}

	function handleResend() {
		if (cooldown > 0) return;
		cooldown = 60;
		resentNotice = true;
		setTimeout(() => {
			resentNotice = false;
		}, 3000);
	}

	function handleUseAnotherEmail() {
		emailSent = false;
		resentNotice = false;
		errorMessage = '';
	}
</script>

<div class="flex flex-col gap-gutter-xl">
	<!-- Back Link -->
	<a
		href="/auth/login"
		class="type-label-md inline-flex w-fit items-center gap-1.5 text-muted-foreground transition-colors duration-state-change hover:text-foreground"
	>
		<Icon icon="material-symbols:arrow-back" class="size-4" aria-hidden="true" />
		<span>Kembali ke halaman masuk</span>
	</a>

	{#if !emailSent}
		<!-- Step 1: Request Reset -->
		<div class="flex flex-col gap-2">
			<span
				class="flex size-11 items-center justify-center rounded-full bg-brand-container text-brand-container-foreground"
			>
				<Icon icon="material-symbols:lock-reset" class="size-5" aria-hidden="true" />
			</span>

			<div class="flex flex-col gap-1">
				<h1 class="type-headline-md text-foreground">Lupa Kata Sandi?</h1>
				<p class="type-body-sm text-pretty text-muted-foreground">
					Masukkan email kerja terdaftar Anda. Kami akan mengirimkan kode OTP dan tautan pemulihan
					untuk mengatur ulang kata sandi.
				</p>
			</div>
		</div>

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

		<form onsubmit={handleSubmit} novalidate class="flex flex-col gap-gutter-lg">
			<div class="flex flex-col gap-1.5">
				<Label for="forgot-email" class="type-label-md">Email Kerja Terdaftar</Label>
				<Input
					id="forgot-email"
					type="email"
					autocomplete="email"
					placeholder="raka@chatbre.id"
					bind:value={email}
					aria-invalid={errorMessage ? true : undefined}
					oninput={() => (errorMessage = '')}
					required
				/>
			</div>

			<Button type="submit" disabled={isSubmitting} class="type-label-lg h-11 w-full">
				{#if isSubmitting}
					<Icon
						icon="material-symbols:progress-activity"
						class="animate-spin"
						data-icon="inline-start"
						aria-hidden="true"
					/>
					Mengirim Instruksi...
				{:else}
					Kirim Instruksi Reset
					<Icon icon="material-symbols:mail-outline" data-icon="inline-end" aria-hidden="true" />
				{/if}
			</Button>
		</form>

		<div class="rounded-md border border-border bg-muted px-3.5 py-3">
			<div class="flex items-start gap-2.5">
				<Icon
					icon="material-symbols:info-outline"
					class="mt-0.5 size-4 shrink-0 text-brand"
					aria-hidden="true"
				/>
				<p class="type-body-sm text-muted-foreground">
					Demi keamanan workspace, tautan dan kode OTP pemulihan hanya berlaku selama
					<span class="font-medium text-foreground">15 menit</span>.
				</p>
			</div>
		</div>
	{:else}
		<!-- Step 2: Confirmation Sent -->
		<div class="flex flex-col gap-2">
			<div class="flex items-center justify-between gap-2">
				<span
					class="flex size-11 items-center justify-center rounded-full bg-success-container text-success-container-foreground"
				>
					<Icon icon="material-symbols:mark-email-read-outline" class="size-5" aria-hidden="true" />
				</span>
				<Badge variant="success">Terkirim</Badge>
			</div>

			<div class="flex flex-col gap-1">
				<h1 class="type-headline-md text-foreground">Periksa Email Anda</h1>
				<p class="type-body-sm text-pretty text-muted-foreground">
					Instruksi pemulihan dan kode OTP 6 digit telah dikirim ke
					<span class="type-mono-sm font-medium text-foreground">{submittedEmail}</span>.
				</p>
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
				<span class="type-body-sm">Email pemulihan telah dikirim ulang.</span>
			</div>
		{/if}

		<div class="flex flex-col gap-gutter-sm">
			<Button
				href={`/auth/otp?email=${encodeURIComponent(submittedEmail)}&flow=reset`}
				class="type-label-lg h-11 w-full"
			>
				Masukkan Kode OTP
				<Icon icon="material-symbols:arrow-forward" data-icon="inline-end" aria-hidden="true" />
			</Button>

			<Button
				variant="secondary"
				onclick={handleResend}
				disabled={cooldown > 0}
				class="type-label-md h-10 w-full"
			>
				<Icon icon="material-symbols:refresh" data-icon="inline-start" aria-hidden="true" />
				{#if cooldown > 0}
					<span class="tabular-nums">Kirim Ulang dalam {formattedCooldown}</span>
				{:else}
					Kirim Ulang Email
				{/if}
			</Button>
		</div>

		<div class="flex items-center justify-between gap-2 rounded-md border border-border bg-muted px-3.5 py-2.5">
			<span class="type-body-sm text-muted-foreground">Salah alamat email?</span>
			<button
				type="button"
				onclick={handleUseAnotherEmail}
				class="type-label-md cursor-pointer text-brand transition-opacity duration-state-change hover:underline"
			>
				Ganti email
			</button>
		</div>
	{/if}
</div>
