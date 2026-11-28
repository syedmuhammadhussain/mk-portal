<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { SERVICES } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Reports | MK Textile Service Client Portal</title></svelte:head>

<div class="page-head">
	<div><h1>Reports</h1><p>Search by report number, style, factory, service or inspection date.</p></div>
</div>

<form method="GET" class="card filter-card" role="search" data-sveltekit-keepfocus>
	<div class="filter-row fr-2">
		<div class="field"><label for="q">Search</label><input id="q" name="q" type="search" value={data.filter.q ?? ''} placeholder="Report no., title, style or factory" /></div>
		<div class="field"><label for="service">Service</label>
			<select id="service" name="service">
				<option value="">All Services</option>
				{#each SERVICES as s}<option value={s.key} selected={data.filter.service === s.key}>{s.name}</option>{/each}
			</select>
		</div>
		<span></span>
	</div>
	<div class="filter-row fr-dates">
		<div class="field"><label for="from">Inspection Date From</label><input id="from" name="from" type="date" value={data.filter.from ?? ''} /></div>
		<div class="field"><label for="to">To</label><input id="to" name="to" type="date" value={data.filter.to ?? ''} /></div>
		<span></span>
		<div class="actions"><button class="btn btn-primary" type="submit">Search</button><a class="btn btn-outline" href="/portal/reports">Clear</a></div>
	</div>
</form>

<div class="card list-card">
	<ReportTable rows={data.reports} base="/portal/reports" />
	<Pager info={data.pageInfo} noun="reports" />
</div>
