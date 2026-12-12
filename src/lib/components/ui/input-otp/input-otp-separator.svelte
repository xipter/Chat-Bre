<script lang="ts">
	import Icon from "@iconify/svelte";
	import type { WithElementRef } from "#lib/utils.js";
	import { cn } from "#lib/utils.js";
	import type { HTMLAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		class: className,
		children,
		...restProps
	}: WithElementRef<HTMLAttributes<HTMLDivElement>> = $props();
</script>

<div
	bind:this={ref}
	data-slot="input-otp-separator"
	role="separator"
	class={cn("flex items-center text-muted-foreground", className)}
	{...restProps}
>
	{#if children}
		{@render children?.()}
	{:else}
		<Icon icon="material-symbols:remove" class="size-4" aria-hidden="true" />
	{/if}
</div>
