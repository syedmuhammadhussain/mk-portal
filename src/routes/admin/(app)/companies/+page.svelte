<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import { titleCase } from '#lib/services.ts';
	import { enhance } from '$app/forms';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Client Companies | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Client Companies</h1><p>Each company sees only its own published reports. Add users to a company to give them access.</p></div></div>

<div class="card">
	<h2 style="margin-bottom:12px">Add a company</h2>
	{#if form?.error}<p class="alert alert-error">{form.error}</p>{/if}
	<form method="POST" action="?/create" use:enhance>
		<div class="grid-3">
			<div class="field"><label for="name">Company name</label><input id="name" name="name" type="text" required value={form?.name ?? data.prefill} /></div>
			<div class="field"><label for="country">Country</label><input id="country" name="country" type="text" value={form?.country ?? ''} /></div>
			<div class="field"><label for="contact">Contact email</label><input id="contact" name="contact_email" type="email" value={form?.contact ?? ''} /></div>
		</div>
		<button class="btn btn-primary" type="submit">Add Company</button>
	</form>
</div>

<div class="card list-card"><div class="table-wrap">
	<table>
		<thead><tr><th>Company</th><th class="hide-sm">Country</th><th>Users</th><th>Published reports</th><th>Status</th></tr></thead>
		<tbody>
			{#each data.companies as c (c.id)}
				<tr>
					<td><a href="/admin/companies/{c.id}">{c.name}</a></td>
					<td class="hide-sm">{c.country ?? '—'}</td>
					<td>{c.users}</td>
					<td>{c.reports}</td>
					<td><span class="badge badge-{c.status}">{titleCase(c.status)}</span></td>
				</tr>
			{:else}<tr><td class="empty" colspan="5">No companies yet.</td></tr>{/each}
		</tbody>
	</table>
</div><Pager info={data.pageInfo} noun="companies" /></div>
