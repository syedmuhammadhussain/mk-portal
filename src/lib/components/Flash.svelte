<!-- Success or error message after a form action, with an icon and a close button. -->
<script lang="ts">
	import Icon from './Icon.svelte';
	let { ok, error }: { ok?: string | null; error?: string | null } = $props();
	let hidden = $state<string | null>(null);
	const msg = $derived(error || ok || null);
</script>

{#if msg && hidden !== msg}
	<div class="flash {error ? 'flash-error' : 'flash-ok'}" role={error ? 'alert' : 'status'}>
		<Icon name={error ? 'ban' : 'check'} size={18} />
		<span>{msg}</span>
		<button type="button" aria-label="Dismiss" onclick={() => (hidden = msg)}><Icon name="close" size={16} /></button>
	</div>
{/if}
