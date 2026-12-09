<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import Icon from "@iconify/svelte";
	import { cn, type WithoutChild } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = "default",
		...restProps
	}: WithoutChild<SelectPrimitive.TriggerProps> & {
		size?: "sm" | "default";
	} = $props();
</script>

<SelectPrimitive.Trigger
	bind:ref
	data-slot="select-trigger"
	data-size={size}
	class={cn(
		"border-border data-placeholder:text-muted-foreground bg-muted text-foreground focus-visible:border-primary focus-visible:ring-primary aria-invalid:ring-destructive/20 aria-invalid:border-destructive gap-1.5 rounded-md border px-3.5 py-2 type-body-md transition-colors duration-state-change focus-visible:ring-1 aria-invalid:ring-[3px] data-[size=default]:h-10.5 data-[size=sm]:h-9 *:data-[slot=select-value]:flex *:data-[slot=select-value]:gap-1.5 [&_svg:not([class*='size-'])]:size-4 flex w-full cursor-pointer items-center justify-between whitespace-nowrap outline-none disabled:cursor-not-allowed disabled:opacity-50 *:data-[slot=select-value]:line-clamp-1 *:data-[slot=select-value]:items-center [&_svg]:pointer-events-none [&_svg]:shrink-0",
		className
	)}
	{...restProps}
>
	{@render children?.()}
	<Icon icon="material-symbols:unfold-more" class="text-muted-foreground size-4 pointer-events-none" aria-hidden="true" />
</SelectPrimitive.Trigger>
