<script lang="ts">
	import UserManagement from '#lib/components/settings/management/UserManagement.svelte';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<UserManagement
	users={data.users}
	teams={data.teams}
	canManageUsers={data.canManageUsers}
	currentUserId={data.currentUserId}
	{form}
/>
