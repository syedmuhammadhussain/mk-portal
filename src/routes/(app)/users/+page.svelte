<script lang="ts">
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import DataTable from '#lib/components/DataTable.svelte';
	import Dialog from '#lib/components/Dialog.svelte';
	import FilterBar from '#lib/components/FilterBar.svelte';
	import Flash from '#lib/components/Flash.svelte';
	import LinkCopy from '#lib/components/LinkCopy.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDateTime, roleLabel, titleCase } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();

	let adding = $state(false);
	let role = $state('client');
	let saving = $state(false);

	const columns: Column[] = [
		{ label: 'User' },
		{ label: 'Role / Company' },
		{ label: 'Status' },
		{ label: 'Last Sign-in', hideSm: true },
		{ label: 'Actions', class: 'right' }
	];
	const initials = (n: string) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]).join('').toUpperCase();

	// Close the dialog on success; keep it open (with the error) on failure.
	const create: SubmitFunction = () => {
		saving = true;
		return async ({ result, update }) => {
			saving = false;
			if (result.type === 'success') { adding = false; role = 'client'; }
			await update({ reset: result.type === 'success' });
		};
	};
	const keepOpen = $derived(!!form?.createError);
	$effect(() => { if (keepOpen) adding = true; });
</script>

<svelte:head><title>Users | MK Textile Service</title></svelte:head>

<PageHeader icon="users" title="Users" description="Client users see only their own company's reports. Each user sets a password from the emailed link.">
	{#snippet actions()}
		<button class="btn btn-primary" type="button" onclick={() => (adding = true)}><Icon name="userPlus" /> Add User</button>
	{/snippet}
</PageHeader>

<Flash ok={form?.ok} error={form?.error} />
{#if form?.link}<LinkCopy link={form.link} />{/if}

<DataTable rows={data.users} {columns} pageInfo={data.pageInfo} noun="users" empty="No users yet." emptyIcon="users" filtered={!!(data.q || data.role)}>
	{#snippet toolbar()}
		<FilterBar q={data.q} placeholder="Search name, email or company">
			<label class="fbar-field"><span class="fbar-label">User type</span>
				<select name="role" value={data.role}>
				<option value="">All Users</option>
				<option value="client">Clients</option>
				<option value="staff">MK Staff</option>
			</select>
			</label>
		</FilterBar>
	{/snippet}
	{#snippet row(u)}
		<td>
			<div class="cell-user">
				<span class="avatar sm">{initials(u.name)}</span>
				<span><strong>{u.name}</strong><small>{u.email}</small></span>
			</div>
		</td>
		<td>{roleLabel(u.role)}{#if u.company_id}<small class="cell-sub"><a href="/companies/{u.company_id}">{u.company_name}</a></small>{/if}</td>
		<td><span class="badge badge-{u.invited && u.status === 'active' ? 'invited' : u.status}">{titleCase(u.invited && u.status === 'active' ? 'invited' : u.status)}</span></td>
		<td class="hide-sm nowrap small">{formatDateTime(u.last_login_at)}</td>
		<td class="right">
			<div class="row-actions">
				<form method="POST" action="?/invite" use:enhance>
					<input type="hidden" name="user_id" value={u.id} />
					<button class="btn btn-quiet btn-sm" type="submit" title={u.invited ? 'Resend the invitation email' : 'Email a link to set a new password'}><Icon name="send" size={15} /> {u.invited ? 'Resend Invite' : 'Password Link'}</button>
				</form>
				<form method="POST" action="?/toggle" use:enhance onsubmit={(e) => { if (u.status === 'active' && !confirm(`Disable ${u.email}? They will be signed out.`)) e.preventDefault(); }}>
					<input type="hidden" name="user_id" value={u.id} />
					<button class="btn btn-sm {u.status === 'active' ? 'btn-quiet-danger' : 'btn-quiet'}" type="submit">{u.status === 'active' ? 'Disable' : 'Enable'}</button>
				</form>
			</div>
		</td>
	{/snippet}
</DataTable>

<Dialog bind:open={adding} icon="userPlus" title="Add User" description="An invitation to set a password is emailed to the new user.">
	{#if form?.createError}<p class="alert alert-error">{form.createError}</p>{/if}
	<form method="POST" action="?/create" use:enhance={create}>
		<div class="field"><label for="name">Full Name</label><input id="name" name="name" type="text" required autocomplete="off" value={form?.cname ?? ''} /></div>
		<div class="field"><label for="email">Email Address</label><input id="email" name="email" type="email" required autocomplete="off" value={form?.cemail ?? ''} /></div>
		<div class="field">
			<label for="role">Role</label>
			<select id="role" name="role" bind:value={role}>
				<option value="client">Client (sees own company's reports)</option>
				{#if data.admin.role === 'super_admin'}
					<option value="qa">QA Inspector (uploads and views reports)</option>
					<option value="admin">Admin (MK staff)</option>
					<option value="super_admin">Super Admin (manages admins)</option>
				{/if}
			</select>
		</div>
		{#if role === 'client'}
			<div class="field">
				<label for="company">Client Company</label>
				<select id="company" name="company_id" required>
					<option value="">Choose a company</option>
					{#each data.companies as c}<option value={c.id} selected={form?.ccompany === c.id}>{c.name}</option>{/each}
				</select>
				{#if !data.companies.length}<span class="hint">No companies yet. <a href="/companies">Add a company</a> first.</span>{/if}
			</div>
		{/if}
		<div class="dlg-foot">
			<button class="btn btn-outline" type="button" onclick={() => (adding = false)}>Cancel</button>
			<button class="btn btn-primary" type="submit" disabled={saving}>{saving ? 'Creating…' : 'Create User'}</button>
		</div>
	</form>
</Dialog>
