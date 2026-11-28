<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '#lib/components/AuthCard.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Reset Password | MK Textile Service</title></svelte:head>

<AuthCard admin={data.admin}>
	<h1>Reset your password</h1>
	{#if form?.sent}
		<p class="alert alert-ok">If an account exists for <strong>{form.email}</strong>, a reset link has been sent to it. The link works for 1 hour.</p>
	{:else}
		<p class="lead">Enter the email address of your account and we will send you a link to set a new password.</p>
		{#if form?.message}<p class="alert alert-error" role="alert">{form.message}</p>{/if}
		<form method="POST" use:enhance>
			<div class="field">
				<label for="email">Email address</label>
				<input id="email" name="email" type="email" autocomplete="email" required value={form?.email ?? ''} />
			</div>
			<button class="btn btn-primary btn-block" type="submit">Send Reset Link</button>
		</form>
	{/if}
	<div class="auth-foot"><a href={data.admin ? '/admin/login' : '/login'}>Back to sign in</a></div>
</AuthCard>
