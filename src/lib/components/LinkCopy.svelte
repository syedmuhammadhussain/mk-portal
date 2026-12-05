<!-- A set-password link the admin can copy when the email did not go out. -->
<script lang="ts">
	import Icon from './Icon.svelte';
	let { link }: { link: string } = $props();
	let copied = $state(false);
	let input: HTMLInputElement | undefined = $state();

	async function copy() {
		try {
			await navigator.clipboard.writeText(link);
		} catch {
			input?.select();
			document.execCommand('copy');
		}
		copied = true;
		setTimeout(() => (copied = false), 2000);
	}
</script>

<div class="linkcopy">
	<label for="linkcopy-input">Set-password link (send it only to this user)</label>
	<div class="linkcopy-row">
		<input id="linkcopy-input" bind:this={input} type="text" readonly value={link} onfocus={(e) => e.currentTarget.select()} />
		<button class="btn btn-outline btn-sm" type="button" onclick={copy}><Icon name={copied ? 'check' : 'copy'} size={15} /> {copied ? 'Copied' : 'Copy Link'}</button>
	</div>
</div>

<style>
	.linkcopy { margin: -6px 0 18px; padding: 12px 14px; border: 1px dashed var(--line, #d0d5dd); border-radius: 12px; }
	.linkcopy label { display: block; margin-bottom: 6px; font-size: 0.8rem; font-weight: 600; }
	.linkcopy-row { display: flex; gap: 8px; }
	.linkcopy-row input { flex: 1; min-width: 0; font-family: ui-monospace, monospace; font-size: 0.8rem; }
</style>
