<script lang="ts">
	import { cn, type WithElementRef, type WithoutChildren } from "#lib/utils.js";
	import type { HTMLTextareaAttributes } from "svelte/elements";

	let {
		ref = $bindable(null),
		value = $bindable(),
		class: className,
		"data-slot": dataSlot = "textarea",
		...restProps
	}: WithoutChildren<WithElementRef<HTMLTextareaAttributes>> = $props();
</script>

<textarea
	bind:this={ref}
	data-slot={dataSlot}
	class={cn(
		"border-border bg-muted text-foreground focus-visible:border-primary focus-visible:ring-primary aria-invalid:ring-destructive/20 aria-invalid:border-destructive resize-none rounded-md border px-3.5 py-2.5 type-body-md transition-colors duration-state-change focus-visible:ring-1 aria-invalid:ring-[3px] flex field-sizing-content min-h-24 w-full outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	bind:value
	{...restProps}></textarea>
