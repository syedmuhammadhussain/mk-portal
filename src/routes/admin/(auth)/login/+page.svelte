<script lang="ts">
	import AuthCard from '#lib/components/AuthCard.svelte';
	import LoginForm from '#lib/components/LoginForm.svelte';
	import type { PageProps } from './$types';
	let { form }: PageProps = $props();
</script>

<svelte:head><title>Admin Login | MK Textile Service</title></svelte:head>

<AuthCard admin>
	<h1>Admin Portal</h1>
	<p class="lead">For MK Textile Service staff only.</p>
	<LoginForm {form} admin />
</AuthCard>
