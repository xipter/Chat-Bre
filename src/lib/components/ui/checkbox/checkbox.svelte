<script lang="ts">
	import { Checkbox as CheckboxPrimitive } from "bits-ui";
	import Icon from "@iconify/svelte";
	import { cn, type WithoutChildrenOrChild } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		checked = $bindable(false),
		indeterminate = $bindable(false),
		class: className,
		...restProps
	}: WithoutChildrenOrChild<CheckboxPrimitive.RootProps> = $props();
</script>

<CheckboxPrimitive.Root
	bind:ref
	data-slot="checkbox"
	class={cn(
		"border-border bg-muted data-checked:bg-primary data-checked:text-primary-foreground data-checked:border-primary aria-invalid:border-destructive focus-visible:border-ring focus-visible:ring-ring/40 aria-invalid:ring-destructive/20 cursor-pointer flex size-4.5 items-center justify-center rounded-[6px] border transition-colors duration-state-change focus-visible:ring-2 aria-invalid:ring-2 peer relative shrink-0 outline-none after:absolute after:-inset-x-3 after:-inset-y-2 disabled:cursor-not-allowed disabled:opacity-50",
		className
	)}
	bind:checked
	bind:indeterminate
	{...restProps}
>
	{#snippet children({ checked, indeterminate })}
		<div
			data-slot="checkbox-indicator"
			class="grid place-content-center text-current transition-none"
		>
			{#if checked}
				<Icon icon="material-symbols:check" class="size-3.5" aria-hidden="true" />
			{:else if indeterminate}
				<Icon icon="material-symbols:remove" class="size-3.5" aria-hidden="true" />
			{/if}
		</div>
	{/snippet}
</CheckboxPrimitive.Root>
