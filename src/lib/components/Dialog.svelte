<!--
	Modal dialog on the native <dialog> element: focus is trapped and restored
	by the browser, Escape closes it, and so does a click on the backdrop.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Icon from './Icon.svelte';

	let {
		open = $bindable(false),
		title,
		description,
		icon,
		children
	}: { open?: boolean; title: string; description?: string; icon?: string; children: Snippet } = $props();

	const uid = $props.id();
	let el = $state<HTMLDialogElement>();

	$effect(() => {
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
			// Start in the first field rather than on the close button.
			el.querySelector<HTMLElement>('.dlg-body input:not([type=hidden]), .dlg-body select, .dlg-body textarea')?.focus();
		} else if (!open && el.open) el.close();
	});
</script>

<dialog bind:this={el} class="dlg" aria-labelledby="{uid}-t" aria-describedby={description ? `${uid}-d` : undefined}
	onclose={() => (open = false)} onclick={(e) => { if (e.target === el) open = false; }}>
	<div class="dlg-box">
		<header class="dlg-head">
			{#if icon}<span class="dlg-icon"><Icon name={icon} size={20} /></span>{/if}
			<div class="dlg-title">
				<h2 id="{uid}-t">{title}</h2>
				{#if description}<p id="{uid}-d">{description}</p>{/if}
			</div>
			<button class="dlg-x" type="button" aria-label="Close" onclick={() => (open = false)}><Icon name="close" size={18} /></button>
		</header>
		<div class="dlg-body">{#if open}{@render children()}{/if}</div>
	</div>
</dialog>
