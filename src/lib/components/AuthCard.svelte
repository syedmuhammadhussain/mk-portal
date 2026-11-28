<script lang="ts">
	import type { Snippet } from 'svelte';
	let { admin = false, children }: { admin?: boolean; children: Snippet } = $props();
</script>

<main class="auth">
	<div class="auth-card">
		<div class="auth-brand">
			<img src="/logo-mark.png" alt="" width="439" height="192" />
			<div><strong>MK TEXTILE SERVICE</strong><small>{admin ? 'Admin Portal' : 'Client Portal'}</small></div>
		</div>
		{#if admin}<span class="tag-admin">Admin</span>{/if}
		{@render children()}
	</div>
</main>
