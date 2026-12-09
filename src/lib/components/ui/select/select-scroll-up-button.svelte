<script lang="ts">
	import { Select as SelectPrimitive } from "bits-ui";
	import Icon from "@iconify/svelte";
	import { cn, type WithoutChildrenOrChild } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: WithoutChildrenOrChild<SelectPrimitive.ScrollUpButtonProps> = $props();
</script>

<SelectPrimitive.ScrollUpButton
	bind:ref
	data-slot="select-scroll-up-button"
	class={cn("bg-popover z-10 flex cursor-default items-center justify-center py-1 [&_svg:not([class*='size-'])]:size-4", className)}
	{...restProps}
>
	<Icon icon="material-symbols:keyboard-arrow-up" class="size-4" aria-hidden="true" />
</SelectPrimitive.ScrollUpButton>
