<script lang="ts">
	import FilterBar from '#lib/components/FilterBar.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import ReportTable from '#lib/components/ReportTable.svelte';
	import { SERVICES } from '#lib/services.ts';
	import type { PageProps } from './$types';

	let { data, form }: { data: Extract<PageProps['data'], { view: 'client' }>; form: PageProps['form'] } = $props();
	const f = $derived(data.filter);
</script>

<svelte:head><title>Reports | MK Textile Service</title></svelte:head>

<PageHeader icon="file" title="Reports" description="Your company's published inspection reports. Search by report number, style, factory, service or date." />

<ReportTable rows={data.reports} base="/reports" pageInfo={data.pageInfo} filtered={!!(f.q || f.service || f.from || f.to)}>
	{#snippet toolbar()}
		<FilterBar q={f.q} placeholder="Search report no., title, style or factory">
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
