<script lang="ts">
	import { enhance } from '$app/forms';
	type F = { profileOk?: boolean; profileError?: string; passwordOk?: boolean; passwordError?: string } | null | undefined;
	let { account, form, showNotify = true }: { account: { name: string; email: string; notify_email: number; company?: string | null }; form: F; showNotify?: boolean } = $props();
</script>

<div class="card">
	<h2 style="margin-bottom:14px">Profile</h2>
	{#if form?.profileOk}<p class="alert alert-ok">Your details have been saved.</p>{/if}
	{#if form?.profileError}<p class="alert alert-error">{form.profileError}</p>{/if}
	<form method="POST" action="?/profile" use:enhance={() => async ({ update }) => update({ reset: false })}>
		<div class="grid-2">
			<div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required value={account.name} /></div>
			<div class="field"><label for="email">Email address</label><input id="email" type="email" value={account.email} disabled /><span class="hint">To change your email address, contact MK Textile Service.</span></div>
		</div>
		{#if account.company}<p class="muted small" style="margin-bottom:14px">Company: {account.company}</p>{/if}
		{#if showNotify}
			<div class="field"><label class="check"><input type="checkbox" name="notify_email" checked={account.notify_email === 1} /> Email me when a new report is published</label></div>
		{/if}
		<button class="btn btn-primary" type="submit">Save</button>
	</form>
</div>

<div class="card">
	<h2 style="margin-bottom:14px">Change password</h2>
	{#if form?.passwordOk}<p class="alert alert-ok">Your password has been changed. Other devices have been signed out.</p>{/if}
	{#if form?.passwordError}<p class="alert alert-error">{form.passwordError}</p>{/if}
	<form method="POST" action="?/password" use:enhance>
		<div class="grid-3">
			<div class="field"><label for="current">Current password</label><input id="current" name="current" type="password" autocomplete="current-password" required /></div>
			<div class="field"><label for="password">New password</label><input id="password" name="password" type="password" autocomplete="new-password" minlength="10" required /></div>
			<div class="field"><label for="confirm">Repeat new password</label><input id="confirm" name="confirm" type="password" autocomplete="new-password" minlength="10" required /></div>
		</div>
		<p class="muted small" style="margin-bottom:14px">At least 10 characters, with a letter and a number.</p>
		<button class="btn btn-primary" type="submit">Change Password</button>
	</form>
</div>
