<script lang="ts">
	import type { Snippet } from 'svelte';
	let { admin = false, children }: { admin?: boolean; children: Snippet } = $props();
</script>

<main class="auth">
	<div class="auth-card">
		<div class="auth-brand">
			<img src="/logo-landscape.png" alt="MK Textile Service" width="1130" height="180" />
		</div>
		{#if admin}<span class="tag-admin">Admin</span>{/if}
		{@render children()}
	</div>
</main>
