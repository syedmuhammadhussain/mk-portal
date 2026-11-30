<script lang="ts">
	// Errors inside the signed-in app keep the sidebar, so there is always a way out.
	import { page } from '$app/state';
	import ErrorView from '#lib/components/ErrorView.svelte';
	const role = $derived((page.data as { admin?: { role?: string } }).admin?.role);
</script>

<ErrorView canUpload={role !== 'client'} />
