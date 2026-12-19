<script lang="ts">
	import TemplateManagement from '#lib/components/settings/management/TemplateManagement.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<TemplateManagement templates={data.templates} {form} />
