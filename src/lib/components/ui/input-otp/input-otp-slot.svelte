<script lang="ts">
	import { PinInput as InputOTPPrimitive } from "bits-ui";
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		cell,
		class: className,
		...restProps
	}: InputOTPPrimitive.CellProps = $props();
</script>

<InputOTPPrimitive.Cell
	{cell}
	bind:ref
	data-slot="input-otp-slot"
	class={cn(
		"relative flex size-12 items-center justify-center rounded-md border border-border bg-muted font-mono text-lg font-medium text-foreground tabular-nums transition-colors duration-state-change outline-none data-[active=true]:z-10 data-[active=true]:border-primary data-[active=true]:bg-card data-[active=true]:ring-2 data-[active=true]:ring-ring/25 aria-invalid:border-destructive data-[active=true]:aria-invalid:border-destructive data-[active=true]:aria-invalid:ring-destructive/20",
		className
	)}
	{...restProps}
>
	{#snippet child({ props })}
		<div {...props} data-active={cell.isActive}>
			{cell.char}
			{#if cell.hasFakeCaret}
				<div
					class="pointer-events-none absolute inset-0 flex items-center justify-center"
				>
					<div class="animate-caret-blink bg-foreground h-4 w-px duration-1000"></div>
				</div>
			{/if}
		</div>
	{/snippet}
</InputOTPPrimitive.Cell>
