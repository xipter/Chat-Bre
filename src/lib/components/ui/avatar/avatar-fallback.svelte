<script lang="ts">
	import { Avatar as AvatarPrimitive } from "bits-ui";
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: AvatarPrimitive.FallbackProps = $props();
</script>

<AvatarPrimitive.Fallback
	bind:ref
	data-slot="avatar-fallback"
	class={cn(
		"bg-brand-container text-brand-container-foreground type-label-md rounded-full flex size-full items-center justify-center group-data-[size=sm]/avatar:type-label-sm",
		className
	)}
	{...restProps}
/>
