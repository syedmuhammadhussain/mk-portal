<script lang="ts">
	import Icon from '#lib/components/Icon.svelte';
	import Pager from '#lib/components/Pager.svelte';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { REPORT_STATUSES, SERVICES, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Reports | MK Admin Portal</title></svelte:head>

<div class="page-head">
	<div><h1>Reports</h1><p>Drafts stay private. Clients see a report only after it is published.</p></div>
	<a class="btn btn-primary" href="/admin/reports/new"><Icon name="upload" /> Upload Report</a>
</div>

<form method="GET" class="card filter-card" role="search">
	<div class="filter-row fr-3">
		<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" value={data.filter.q ?? ''} placeholder="Report no., title, style or factory" /></div>
		<div class="field"><label for="company">Company</label>
			<select id="company" name="company"><option value="">All Companies</option>{#each data.companies as c}<option value={c.id} selected={data.filter.companyId === c.id}>{c.name}</option>{/each}</select>
		</div>
		<div class="field"><label for="status">Status</label>
			<select id="status" name="status"><option value="">All Statuses</option>{#each REPORT_STATUSES as s}<option value={s} selected={data.filter.status === s}>{titleCase(s)}</option>{/each}</select>
		</div>
	</div>
	<div class="filter-row fr-dates">
		<div class="field"><label for="service">Service</label>
			<select id="service" name="service"><option value="">All Services</option>{#each SERVICES as s}<option value={s.key} selected={data.filter.service === s.key}>{s.name}</option>{/each}</select>
		</div>
		<div class="field"><label for="from">Inspection Date From</label><input id="from" name="from" type="date" value={data.filter.from ?? ''} /></div>
		<div class="field"><label for="to">To</label><input id="to" name="to" type="date" value={data.filter.to ?? ''} /></div>
		<div class="actions"><button class="btn btn-primary" type="submit">Filter</button><a class="btn btn-outline" href="/admin/reports">Clear</a></div>
	</div>
</form>

<div class="card list-card">
	<ReportTable rows={data.reports} base="/admin/reports" admin />
	<Pager info={data.pageInfo} noun="reports" />
</div>
