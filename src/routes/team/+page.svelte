<script lang="ts">
	import TeamManagement from '#lib/components/settings/management/TeamManagement.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<TeamManagement teams={data.teams} canManage={data.canManage} {form} />
