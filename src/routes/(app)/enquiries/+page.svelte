<script lang="ts">
	import DataTable from '#lib/components/DataTable.svelte';
	import FilterBar from '#lib/components/FilterBar.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { ENQUIRY_STATUSES, enquiryStatusLabel, formatDateTime, serviceName } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const columns: Column[] = [
		{ label: 'Reference' },
		{ label: 'Company' },
		{ label: 'Contact', hideSm: true },
		{ label: 'Service', hideSm: true },
		{ label: 'City', hideSm: true },
		{ label: 'Status' },
		{ label: 'Received', hideSm: true }
	];
</script>

<svelte:head><title>Enquiries | MK Textile Service</title></svelte:head>

<PageHeader icon="inbox" title="Enquiries" description="Website enquiries, from New to Closed. Open one to review, quote and track it." />

<DataTable rows={data.enquiries} {columns} pageInfo={data.pageInfo} noun="enquiries" empty="No enquiries yet." emptyIcon="inbox" filtered={!!(data.q || data.status)}>
	{#snippet toolbar()}
		<FilterBar q={data.q} placeholder="Search reference, company, name, email or order ref.">
			<label class="fbar-field"><span class="fbar-label">Status</span>
				<select name="status" value={data.status}>
				<option value="">All Statuses</option>
				{#each ENQUIRY_STATUSES as s}<option value={s.key}>{s.label}</option>{/each}
			</select>
			</label>
		</FilterBar>
	{/snippet}
	{#snippet row(e)}
		<td class="mono"><a class="cell-link" href="/enquiries/{e.id}">{e.reference}</a></td>
		<td><strong>{e.company_name}</strong><small class="cell-sub">{e.country}</small></td>
		<td class="hide-sm">{e.full_name}</td>
		<td class="hide-sm">{serviceName(e.service_key)}</td>
		<td class="hide-sm">{e.city}</td>
		<td><span class="badge badge-{e.status}">{enquiryStatusLabel(e.status)}</span></td>
		<td class="hide-sm nowrap small">{formatDateTime(e.created_at)}</td>
	{/snippet}
</DataTable>
