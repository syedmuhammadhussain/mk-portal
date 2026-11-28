<script lang="ts">
	import { enhance } from '$app/forms';
	import AuthCard from '#lib/components/AuthCard.svelte';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Set Password | MK Textile Service</title></svelte:head>

<AuthCard>
	{#if !data.valid}
		<h1>Link expired</h1>
		<p class="alert alert-error">This link has expired or has already been used.</p>
		<div class="auth-foot"><a href="/forgot-password">Ask for a new link</a></div>
	{:else}
		<h1>{data.invite ? 'Set your password' : 'Choose a new password'}</h1>
		<p class="lead">{data.invite ? `Welcome, ${data.name}. ` : ''}Account: <strong>{data.email}</strong></p>
		{#if form?.message}<p class="alert alert-error" role="alert">{form.message}</p>{/if}
		<form method="POST" use:enhance>
			<input type="hidden" name="token" value={data.token} />
			<div class="field">
				<label for="password">New password</label>
				<input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required />
				<span class="hint">At least 10 characters, with a letter and a number.</span>
			</div>
			<div class="field">
				<label for="confirm">Repeat new password</label>
				<input id="confirm" name="confirm" type="password" autocomplete="new-password" minlength="10" required />
			</div>
			<button class="btn btn-primary btn-block" type="submit">Save Password</button>
		</form>
	{/if}
</AuthCard>
