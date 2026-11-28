<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	let { form, admin = false }: { form: { email?: string; message?: string } | null | undefined; admin?: boolean } = $props();
	let busy = $state(false);
</script>

{#if form?.message}<p class="alert alert-error" role="alert">{form.message}</p>
{:else if page.url.searchParams.has('reset')}<p class="alert alert-ok">Your password has been saved. Sign in with your new password.</p>{/if}
<form method="POST" use:enhance={() => { busy = true; return async ({ update }) => { await update(); busy = false; }; }}>
	<div class="field">
		<label for="email">Email address</label>
		<input id="email" name="email" type="email" autocomplete="username" required value={form?.email ?? ''} />
	</div>
	<div class="field">
		<label for="password">Password</label>
		<input id="password" name="password" type="password" autocomplete="current-password" required />
	</div>
	<button class="btn btn-primary btn-block" type="submit" disabled={busy}>{busy ? 'Signing in…' : 'Sign In'}</button>
</form>
<div class="auth-foot">
	<a href={admin ? '/forgot-password?portal=admin' : '/forgot-password'}>Forgot your password?</a>
	{#if !admin}<span class="muted">No account? Accounts are issued by MK Textile Service.</span>{/if}
</div>
