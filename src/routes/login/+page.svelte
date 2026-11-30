<script lang="ts">
	import AuthCard from '#lib/components/AuthCard.svelte';
	import LoginForm from '#lib/components/LoginForm.svelte';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<svelte:head><title>Sign In | MK Textile Service</title></svelte:head>

<AuthCard>
	<h1>Sign In</h1>
	<p class="lead">For MK Textile Service clients and staff. You will go straight to your own portal.</p>
	<LoginForm {form} />
</AuthCard>
