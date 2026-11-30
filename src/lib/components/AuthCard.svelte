<script lang="ts">
	import type { Snippet } from 'svelte';
	let { children }: { children: Snippet } = $props();
</script>

<main class="auth">
	<div class="auth-card">
		<div class="auth-brand">
			<img src="/logo-landscape.png" alt="MK Textile Service" width="1130" height="180" />
		</div>
		{@render children()}
	</div>
</main>
