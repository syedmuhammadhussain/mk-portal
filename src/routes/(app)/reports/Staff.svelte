<script lang="ts">
	import FilterBar from '#lib/components/FilterBar.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { REPORT_STATUSES, SERVICES, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';

	let { data, form }: { data: Extract<PageProps['data'], { view: 'staff' }>; form: PageProps['form'] } = $props();
	const f = $derived(data.filter);
</script>

<svelte:head><title>Reports | MK Textile Service</title></svelte:head>

<PageHeader icon="file" title="Reports" description="Drafts stay private. Clients see a report only after it is published.">
	{#snippet actions()}
		<a class="btn btn-primary" href="/reports/new"><Icon name="upload" /> Upload Report</a>
	{/snippet}
</PageHeader>

<ReportTable rows={data.reports} base="/reports" admin pageInfo={data.pageInfo} filtered={!!(f.q || f.companyId || f.status || f.service || f.from || f.to)}>
	{#snippet toolbar()}
		<FilterBar q={f.q} placeholder="Search report no., title, style or factory">
			<label class="fbar-field"><span class="fbar-label">Company</span>
				<select name="company" value={f.companyId ?? ''}>
				<option value="">All Companies</option>
				{#each data.companies as c}<option value={c.id}>{c.name}</option>{/each}
			</select>
			</label>
			<label class="fbar-field"><span class="fbar-label">Status</span>
				<select name="status" value={f.status ?? ''}>
				<option value="">All Statuses</option>
				{#each REPORT_STATUSES as s}<option value={s}>{titleCase(s)}</option>{/each}
			</select>
			</label>
			<label class="fbar-field"><span class="fbar-label">Service</span>
				<select name="service" value={f.service ?? ''}>
				<option value="">All Services</option>
				{#each SERVICES as s}<option value={s.key}>{s.name}</option>{/each}
			</select>
			</label>
			<label class="fbar-field"><span class="fbar-label">Date From</span><input name="from" type="date" value={f.from ?? ''} /></label>
			<label class="fbar-field"><span class="fbar-label">Date To</span><input name="to" type="date" value={f.to ?? ''} /></label>
		</FilterBar>
	{/snippet}
</ReportTable>
