<script lang="ts">
	// Errors outside the app shell (sign-in pages, or when the shell itself could not load).
	import { page } from '$app/state';
	import ErrorView from '#lib/components/ErrorView.svelte';
	const role = $derived((page.data as { admin?: { role?: string } }).admin?.role);
</script>

<ErrorView standalone canUpload={role !== 'client'} />
