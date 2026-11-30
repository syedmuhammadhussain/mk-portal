<script lang="ts">
	import Client from './Client.svelte';
	import Staff from './Staff.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

{#if data.view === 'staff'}<Staff {data} {form} />{:else}<Client {data} {form} />{/if}
