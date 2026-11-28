<script lang="ts">
	import { enhance } from '$app/forms';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { formatDateTime, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const c = $derived(data.company);
	const keep = () => async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });
</script>

<svelte:head><title>{c.name} | MK Admin Portal</title></svelte:head>

<div class="page-head">
	<div><h1>{c.name}</h1><p>{c.country ?? ''} <span class="badge badge-{c.status}">{titleCase(c.status)}</span></p></div>
	<div class="actions">
		<a class="btn btn-primary" href="/admin/reports/new?company={c.id}">Upload Report</a>
		<form method="POST" action="?/status" use:enhance onsubmit={(e) => { if (c.status === 'active' && !confirm('Archive this company? Its users will be signed out and lose access.')) e.preventDefault(); }}>
			<input type="hidden" name="status" value={c.status === 'active' ? 'archived' : 'active'} />
			<button class="btn {c.status === 'active' ? 'btn-danger' : 'btn-outline'}" type="submit">{c.status === 'active' ? 'Archive Company' : 'Restore Company'}</button>
		</form>
	</div>
</div>

{#if form?.error}<p class="alert alert-error">{form.error}</p>{/if}
{#if form?.saved}<p class="alert alert-ok">Saved.</p>{/if}

<div class="grid-2" style="gap:18px;align-items:start">
	<div class="card">
		<h2 style="margin-bottom:12px">Details</h2>
		<form method="POST" action="?/update" use:enhance={keep}>
			<div class="field"><label for="name">Company name</label><input id="name" name="name" type="text" required value={c.name} /></div>
			<div class="grid-2">
				<div class="field"><label for="country">Country</label><input id="country" name="country" type="text" value={c.country ?? ''} /></div>
				<div class="field"><label for="contact">Contact email</label><input id="contact" name="contact_email" type="email" value={c.contact_email ?? ''} /></div>
			</div>
			<div class="field"><label for="notes">Internal notes</label><textarea id="notes" name="notes">{c.notes ?? ''}</textarea></div>
			<button class="btn btn-outline" type="submit">Save Details</button>
		</form>
	</div>

	<div class="card">
		<h2 style="margin-bottom:12px">Users ({data.users.length})</h2>
		{#if form?.userOk}<p class="alert alert-ok">User added. An invitation to set a password was emailed to {form.userOk}.</p>{/if}
		{#if form?.userError}<p class="alert alert-error">{form.userError}</p>{/if}
		<div class="table-wrap">
			<table>
				<thead><tr><th>User</th><th>Status</th><th class="hide-sm">Last sign-in</th></tr></thead>
				<tbody>
					{#each data.users as u}
						<tr>
							<td><a href="/admin/users?q={encodeURIComponent(u.email)}">{u.name}</a><div class="muted small">{u.email}</div></td>
							<td><span class="badge badge-{u.status}">{titleCase(u.invited ? "invited" : u.status)}</span></td>
							<td class="hide-sm small">{formatDateTime(u.last_login_at)}</td>
						</tr>
					{:else}<tr><td class="empty" colspan="3">No users yet.</td></tr>{/each}
				</tbody>
			</table>
		</div>
		<form method="POST" action="?/addUser" use:enhance style="margin-top:16px">
			<div class="grid-2">
				<div class="field"><label for="uname">Name</label><input id="uname" name="name" type="text" required value={form && 'uname' in form ? (form.uname ?? '') : ''} /></div>
				<div class="field"><label for="uemail">Email address</label><input id="uemail" name="email" type="email" required value={form && 'uemail' in form ? (form.uemail ?? '') : ''} /></div>
			</div>
			<button class="btn btn-primary" type="submit" disabled={c.status !== 'active'}>Add User and Send Invitation</button>
		</form>
	</div>
</div>

<div class="card">
	<div class="card-head"><h2>Reports</h2><a href="/admin/reports?company={c.id}">Filter in Reports</a></div>
	<ReportTable rows={data.reports} base="/admin/reports" admin />
</div>
<p style="margin-top:18px"><a href="/admin/companies">← All companies</a></p>
