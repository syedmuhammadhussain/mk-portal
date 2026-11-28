<script lang="ts">
	import { enhance } from '$app/forms';
	import Pager from '#lib/components/Pager.svelte';
	import { formatDateTime, roleLabel, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let role = $state('client');
</script>

<svelte:head><title>Users | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Users</h1><p>Client users belong to one company. Every user sets their own password from the emailed link.</p></div></div>

{#if form?.ok}<p class="alert alert-ok">{form.ok}</p>{/if}
{#if form?.error}<p class="alert alert-error">{form.error}</p>{/if}

<div class="card">
	<h2 style="margin-bottom:12px">Add a user</h2>
	{#if form?.createError}<p class="alert alert-error">{form.createError}</p>{/if}
	<form method="POST" action="?/create" use:enhance>
		<div class="grid-2">
			<div class="field"><label for="name">Name</label><input id="name" name="name" type="text" required value={form?.cname ?? ''} /></div>
			<div class="field"><label for="email">Email address</label><input id="email" name="email" type="email" required value={form?.cemail ?? ''} /></div>
			<div class="field"><label for="role">Role</label>
				<select id="role" name="role" bind:value={role}>
					<option value="client">Client (sees own company's reports)</option>
					{#if data.admin.role === 'super_admin'}<option value="qa">QA Inspector (uploads and views reports)</option><option value="admin">Admin (MK staff)</option><option value="super_admin">Super Admin (manages admins)</option>{/if}
				</select>
			</div>
			{#if role === 'client'}
				<div class="field"><label for="company">Client company</label>
					<select id="company" name="company_id" required>
						<option value="">Choose a company</option>
						{#each data.companies as c}<option value={c.id} selected={form?.ccompany === c.id}>{c.name}</option>{/each}
					</select>
				</div>
			{/if}
		</div>
		<button class="btn btn-primary" type="submit">Create User and Send Invitation</button>
	</form>
</div>

<form method="GET" class="card filter-card" role="search" style="margin-top:18px"><div class="filter-row fr-2">
	<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" value={data.q} placeholder="Name, email or company" /></div>
	<div class="field"><label for="frole">Type</label><select id="frole" name="role"><option value="">All Users</option><option value="client" selected={data.role === 'client'}>Clients</option><option value="staff" selected={data.role === 'staff'}>MK Staff</option></select></div>
	<div class="actions"><button class="btn btn-primary" type="submit">Filter</button><a class="btn btn-outline" href="/admin/users">Clear</a></div>
</div></form>

<div class="card list-card"><div class="table-wrap">
	<table>
		<thead><tr><th>User</th><th>Role / company</th><th>Status</th><th class="hide-sm">Last sign-in</th><th>Actions</th></tr></thead>
		<tbody>
			{#each data.users as u (u.id)}
				<tr>
					<td><strong>{u.name}</strong><div class="muted small">{u.email}</div></td>
					<td>{roleLabel(u.role)}{#if u.company_id}<div class="small"><a href="/admin/companies/{u.company_id}">{u.company_name}</a></div>{/if}</td>
					<td><span class="badge badge-{u.status}">{titleCase(u.invited && u.status === 'active' ? 'invited' : u.status)}</span></td>
					<td class="hide-sm small">{formatDateTime(u.last_login_at)}</td>
					<td>
						<div class="actions">
							<form method="POST" action="?/invite" use:enhance><input type="hidden" name="user_id" value={u.id} /><button class="btn btn-outline btn-sm" type="submit">{u.invited ? 'Resend Invitation' : 'Send Password Link'}</button></form>
							<form method="POST" action="?/toggle" use:enhance onsubmit={(e) => { if (u.status === 'active' && !confirm(`Disable ${u.email}? They will be signed out.`)) e.preventDefault(); }}>
								<input type="hidden" name="user_id" value={u.id} />
								<button class="btn btn-sm {u.status === 'active' ? 'btn-danger' : 'btn-outline'}" type="submit">{u.status === 'active' ? 'Disable' : 'Enable'}</button>
							</form>
						</div>
					</td>
				</tr>
			{:else}<tr><td class="empty" colspan="5">No users match.</td></tr>{/each}
		</tbody>
	</table>
</div><Pager info={data.pageInfo} noun="users" /></div>
