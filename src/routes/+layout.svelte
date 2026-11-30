<script lang="ts">
	import '#lib/styles/app.css';
	import '#lib/styles/shell.css';
	import '#lib/styles/ui.css';
	import '#lib/styles/motion.css';
	import type { LayoutProps } from './$types';

	let { children }: LayoutProps = $props();
</script>

<svelte:head>
	<link rel="icon" href="/favicon.png" type="image/png" />
	<title>MK Textile Service Portal</title>
</svelte:head>

{@render children()}
