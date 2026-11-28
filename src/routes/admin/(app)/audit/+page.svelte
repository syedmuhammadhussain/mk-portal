<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import { formatDateTime } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	const link = (entity: string | null, id: string | null) =>
		!id ? null : entity === 'report' ? `/admin/reports/${id}` : entity === 'enquiry' ? `/admin/enquiries/${id}` : entity === 'company' ? `/admin/companies/${id}` : null;
</script>

<svelte:head><title>Audit Log | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Audit Log</h1><p>Every sign-in and every change made in the portals. Records cannot be edited.</p></div></div>

<form method="GET" class="card filter-card" role="search"><div class="filter-row fr-1">
	<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" value={data.q} placeholder="Action (e.g. report.published), email or detail" /></div>
	<div class="actions"><button class="btn btn-primary" type="submit">Search</button><a class="btn btn-outline" href="/admin/audit">Clear</a></div>
</div></form>

<div class="card list-card"><div class="table-wrap">
	<table>
		<thead><tr><th>When</th><th>Who</th><th>Action</th><th class="hide-sm">Detail</th><th class="hide-sm">IP</th></tr></thead>
		<tbody>
			{#each data.rows as a (a.id)}
				{@const href = link(a.entity, a.entity_id)}
				<tr>
					<td class="small">{formatDateTime(a.created_at)}</td>
					<td class="small">{a.actor_email ?? '—'}</td>
					<td class="mono">{#if href}<a href={href}>{a.action}</a>{:else}{a.action}{/if}</td>
					<td class="hide-sm small mono" style="max-width:360px;overflow-wrap:anywhere">{a.detail ?? ''}</td>
					<td class="hide-sm small">{a.ip ?? ''}</td>
				</tr>
			{:else}<tr><td class="empty" colspan="5">Nothing recorded.</td></tr>{/each}
		</tbody>
	</table>
</div><Pager info={data.pageInfo} noun="records" /></div>
