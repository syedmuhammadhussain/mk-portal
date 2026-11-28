<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import { ENQUIRY_STATUSES, enquiryStatusLabel, formatDateTime, serviceName } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Enquiries | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Enquiries</h1><p>Website enquiries, from New to Closed.</p></div></div>

<form method="GET" class="card filter-card" role="search"><div class="filter-row fr-2">
	<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" value={data.q} placeholder="Reference, company, name, email or order ref." /></div>
	<div class="field"><label for="status">Status</label>
		<select id="status" name="status"><option value="">All Statuses</option>{#each ENQUIRY_STATUSES as s}<option value={s.key} selected={data.status === s.key}>{s.label}</option>{/each}</select>
	</div>
	<div class="actions"><button class="btn btn-primary" type="submit">Filter</button><a class="btn btn-outline" href="/admin/enquiries">Clear</a></div>
</div></form>

<div class="card list-card"><div class="table-wrap">
	<table>
		<thead><tr><th>Reference</th><th>Company</th><th class="hide-sm">Contact</th><th class="hide-sm">Service</th><th class="hide-sm">City</th><th>Status</th><th class="hide-sm">Received</th></tr></thead>
		<tbody>
			{#each data.enquiries as e (e.id)}
				<tr>
					<td class="mono"><a href="/admin/enquiries/{e.id}">{e.reference}</a></td>
					<td>{e.company_name}<div class="muted small">{e.country}</div></td>
					<td class="hide-sm">{e.full_name}</td>
					<td class="hide-sm">{serviceName(e.service_key)}</td>
					<td class="hide-sm">{e.city}</td>
					<td><span class="badge badge-{e.status}">{enquiryStatusLabel(e.status)}</span></td>
					<td class="hide-sm small">{formatDateTime(e.created_at)}</td>
				</tr>
			{:else}<tr><td class="empty" colspan="7">No enquiries match.</td></tr>{/each}
		</tbody>
	</table>
</div><Pager info={data.pageInfo} noun="enquiries" /></div>
