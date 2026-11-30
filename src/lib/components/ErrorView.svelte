<script lang="ts">
	// Shown when a page cannot open: not found, not allowed, a server problem,
	// or (most often in the installed app) no connection. Always gives a way back,
	// because the installed app has no browser Back button.
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Icon from '#lib/components/Icon.svelte';

	let { standalone = false, canUpload = true }: { standalone?: boolean; canUpload?: boolean } = $props();

	let online = $state(true);
	onMount(() => {
		online = navigator.onLine;
		const up = () => location.reload(); // connection is back: open the page again
		const down = () => (online = false);
		addEventListener('online', up);
		addEventListener('offline', down);
		return () => { removeEventListener('online', up); removeEventListener('offline', down); };
	});

	const status = $derived(page.status);
	const offline = $derived(!online);
	const view = $derived(
		offline
			? { icon: 'wifiOff', title: 'You are offline', text: 'This page needs a connection. It opens again by itself when you are back online.' }
			: status === 404
				? { icon: 'search', title: 'Page not found', text: 'This page does not exist or has moved.' }
				: status === 403
					? { icon: 'ban', title: 'Not available for your account', text: 'Ask an admin if you need access to this page.' }
					: { icon: 'ban', title: 'Something went wrong', text: 'The page could not be opened. Please try again in a moment.' }
	);

	function back() {
		if (history.length > 1) history.back();
		else goto('/dashboard');
	}
</script>

<svelte:head><title>{view.title} | MK Textile Service</title></svelte:head>

<div class="err" class:err-standalone={standalone}>
	<div class="card err-card">
		{#if standalone}<img class="err-logo" src="/logo-landscape.png" alt="MK Textile Service" width="1130" height="180" />{/if}
		<span class="err-icon" class:err-icon-off={offline}><Icon name={view.icon} size={28} /></span>
		{#if !offline && status}<span class="err-code mono">Error {status}</span>{/if}
		<h1>{view.title}</h1>
		<p class="muted">{view.text}</p>
		{#if offline && canUpload}<p class="alert alert-info err-tip">You can still fill in reports: they are saved on this device and sent when you are online.</p>{/if}
		<div class="err-actions">
			<button class="btn btn-primary" type="button" onclick={back}><Icon name="arrowLeft" size={16} /> Go Back</button>
			{#if offline && canUpload}
				<a class="btn btn-outline" href="/reports/new"><Icon name="upload" size={16} /> Upload Report</a>
			{:else}
				<a class="btn btn-outline" href="/dashboard"><Icon name="home" size={16} /> Dashboard</a>
			{/if}
			<button class="btn btn-quiet" type="button" onclick={() => location.reload()}><Icon name="refresh" size={16} /> Try Again</button>
		</div>
	</div>
</div>
