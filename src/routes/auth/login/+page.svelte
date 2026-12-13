<script lang="ts">
	import Icon from '@iconify/svelte';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import type { PageProps } from './$types';

	let { form }: PageProps = $props();

	let email = $state('');
	let password = $state('');
	let rememberMe = $state(true);
	let showPassword = $state(false);
	let isSubmittingLogin = $state(false);
	let isSendingOtp = $state(false);
	let clientError = $state('');
	let clientEmailError = $state(false);
	let clientPasswordError = $state(false);
	let dismissServerError = $state(false);

	let nextPath = $derived(page.url.searchParams.get('next') ?? '');

	let statusNotice = $derived.by(() => {
		const status = page.url.searchParams.get('status');
		if (status === 'reset-success') {
			return 'Kata sandi Anda berhasil diatur ulang. Silakan masuk kembali.';
		}
		if (status === 'logged-out') {
			return 'Anda telah keluar dari sesi Chat Bre.';
		}
		if (status === 'otp-verified') {
			return 'Verifikasi OTP berhasil. Silakan lanjutkan masuk.';
		}
		return '';
	});

	let urlError = $derived.by(() => {
		const err = page.url.searchParams.get('error');
		if (err === 'invalid-link') {
			return 'Tautan verifikasi tidak valid atau sudah kedaluwarsa. Silakan coba lagi.';
		}
		return '';
	});

	let activeError = $derived(
		clientError || (!dismissServerError ? (form?.errorMessage ?? '') : '') || urlError
	);
	let emailError = $derived(
		clientEmailError ||
			(!dismissServerError && (form?.field === 'email' || form?.field === 'credentials'))
	);
	let passwordError = $derived(
		clientPasswordError ||
			(!dismissServerError && (form?.field === 'password' || form?.field === 'credentials'))
	);

	function clearErrors() {
		clientError = '';
		clientEmailError = false;
		clientPasswordError = false;
		dismissServerError = true;
	}
</script>

<div class="flex flex-col gap-gutter-xl">
	<!-- Page Header -->
	<div class="flex flex-col gap-1.5">
		<h1 class="type-headline-md text-foreground">Masuk ke Chat Bre</h1>
		<p class="type-body-sm text-muted-foreground">
			Gunakan email kerja Anda untuk mengakses kotak masuk dan kolaborasi tim.
		</p>
	</div>

	{#if statusNotice}
		<div
			role="status"
			class="flex items-start gap-2.5 rounded-md bg-success-container px-3.5 py-2.5 text-success-container-foreground"
		>
			<Icon
				icon="material-symbols:check-circle-outline"
				class="mt-0.5 size-4 shrink-0"
				aria-hidden="true"
			/>
			<span class="type-body-sm">{statusNotice}</span>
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

	<!-- Login Form -->
	<form
		method="POST"
		action="?/login"
		novalidate
		use:enhance={({ cancel }) => {
			clearErrors();
			dismissServerError = false;

			const trimmedEmail = email.trim();
			if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
				clientEmailError = true;
				clientError = 'Masukkan alamat email kerja yang valid.';
				cancel();
				return;
			}

			if (password.length < 6) {
				clientPasswordError = true;
				clientError = 'Kata sandi minimal terdiri dari 6 karakter.';
				cancel();
				return;
			}

			isSubmittingLogin = true;
			return async ({ update }) => {
				isSubmittingLogin = false;
				await update();
			};
		}}
		class="flex flex-col gap-gutter-lg"
	>
		{#if nextPath}
			<input type="hidden" name="next" value={nextPath} />
		{/if}

		<div class="flex flex-col gap-gutter-md">
			<div class="flex flex-col gap-1.5">
				<Label for="login-email" class="type-label-md">Email Kerja</Label>
				<Input
					id="login-email"
					name="email"
					type="email"
					autocomplete="email"
					placeholder="raka@chatbre.id"
					bind:value={email}
					aria-invalid={emailError || undefined}
					oninput={clearErrors}
					disabled={isSubmittingLogin || isSendingOtp}
					required
				/>
			</div>

			<div class="flex flex-col gap-1.5">
				<div class="flex items-center justify-between gap-2">
					<Label for="login-password" class="type-label-md">Kata Sandi</Label>
					<a
						href="/auth/forgot-password"
						class="type-label-md text-brand transition-opacity duration-state-change hover:underline"
					>
						Lupa kata sandi?
					</a>
				</div>
				<div class="relative flex items-center">
					<Input
						id="login-password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete="current-password"
						placeholder="Masukkan kata sandi"
						bind:value={password}
						aria-invalid={passwordError || undefined}
						oninput={clearErrors}
						disabled={isSubmittingLogin || isSendingOtp}
						class="pr-11"
						required
					/>
					<button
						type="button"
						onclick={() => (showPassword = !showPassword)}
						aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
						class="absolute right-2 inline-flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors duration-state-change hover:bg-secondary hover:text-foreground"
					>
						<Icon
							icon={showPassword
								? 'material-symbols:visibility-off-outline'
								: 'material-symbols:visibility-outline'}
							class="size-4"
							aria-hidden="true"
						/>
					</button>
				</div>
			</div>

			<div class="flex items-center justify-between gap-2 pt-0.5">
				<label class="inline-flex cursor-pointer items-center gap-2.5 select-none">
					<Checkbox id="remember-me" bind:checked={rememberMe} />
					<span class="type-body-sm text-muted-foreground">Ingat sesi di perangkat ini</span>
				</label>

				<Badge variant="muted">SSR Aman</Badge>
			</div>
		</div>

		<Button
			type="submit"
			disabled={isSubmittingLogin || isSendingOtp}
			class="type-label-lg h-11 w-full"
		>
			{#if isSubmittingLogin}
				<Icon
					icon="material-symbols:progress-activity"
					class="animate-spin"
					data-icon="inline-start"
					aria-hidden="true"
				/>
				Memproses...
			{:else}
				Masuk
				<Icon icon="material-symbols:arrow-forward" data-icon="inline-end" aria-hidden="true" />
			{/if}
		</Button>
	</form>

	<!-- Alternative OTP Entry -->
	<div class="flex items-center gap-gutter-md">
		<Separator class="flex-1" />
		<span class="type-label-sm shrink-0 text-muted-foreground">atau lanjut cepat</span>
		<Separator class="flex-1" />
	</div>

	<form
		method="POST"
		action="?/sendOtp"
		use:enhance={() => {
			clearErrors();
			dismissServerError = false;
			isSendingOtp = true;
			return async ({ update }) => {
				isSendingOtp = false;
				await update();
			};
		}}
	>
		<input type="hidden" name="email" value={email.trim()} />
		<Button
			type="submit"
			variant="secondary"
			disabled={isSubmittingLogin || isSendingOtp}
			class="type-label-md h-10 w-full"
		>
			{#if isSendingOtp}
				<Icon
					icon="material-symbols:progress-activity"
					class="animate-spin"
					data-icon="inline-start"
					aria-hidden="true"
				/>
				Mengirim Kode OTP...
			{:else}
				<Icon icon="material-symbols:pin-outline" data-icon="inline-start" aria-hidden="true" />
				Masuk dengan Kode OTP
			{/if}
		</Button>
	</form>

	<!-- Footer Note -->
	<p class="type-body-sm text-center text-muted-foreground">
		Belum punya akun workspace? Hubungi administrator tim Anda untuk mendapatkan undangan.
	</p>
</div>
