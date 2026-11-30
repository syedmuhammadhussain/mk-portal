<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let { title, description, icon, actions }: { title: string; description?: string; icon: string; actions?: Snippet } = $props();
</script>

<header class="ph">
	<span class="ph-icon" aria-hidden="true"><Icon name={icon} size={24} /></span>
	<div class="ph-txt">
		<h1>{title}</h1>
		{#if description}<p>{description}</p>{/if}
	</div>
	{#if actions}<div class="ph-actions">{@render actions()}</div>{/if}
</header>
