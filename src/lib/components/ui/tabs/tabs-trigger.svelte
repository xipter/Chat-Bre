<script lang="ts">
	import { Tabs as TabsPrimitive } from "bits-ui";
	import { cn } from "#lib/utils.js";

	let {
		ref = $bindable(null),
		class: className,
		...restProps
	}: TabsPrimitive.TriggerProps = $props();
</script>

<TabsPrimitive.Trigger
	bind:ref
	data-slot="tabs-trigger"
	class={cn(
		"cursor-pointer gap-2 rounded-full border border-transparent px-3.5 py-1.5 type-label-md group-data-vertical/tabs:px-3 group-data-vertical/tabs:py-2 [&_svg:not([class*='size-'])]:size-4 relative inline-flex items-center justify-center whitespace-nowrap text-muted-foreground transition-colors duration-state-change ease-state-change group-data-vertical/tabs:w-full group-data-vertical/tabs:justify-start hover:text-foreground disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0",
		"group-data-[variant=line]/tabs-list:bg-transparent group-data-[variant=line]/tabs-list:data-[state=active]:border-transparent group-data-[variant=line]/tabs-list:data-[state=active]:bg-transparent",
		"data-[state=active]:border-transparent data-[state=active]:bg-tab-active data-[state=active]:text-foreground",
		className
	)}
	{...restProps}
/>
