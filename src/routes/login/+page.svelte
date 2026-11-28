<script lang="ts">
	import AuthCard from '#lib/components/AuthCard.svelte';
	import LoginForm from '#lib/components/LoginForm.svelte';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<svelte:head><title>Client Login | MK Textile Service</title></svelte:head>

<AuthCard>
	<h1>Client Login</h1>
	<p class="lead">Sign in to view and download your company's published inspection reports.</p>
	<LoginForm {form} />
</AuthCard>
