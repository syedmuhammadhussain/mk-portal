<script lang="ts">
	import ColumnChart from '#lib/components/ColumnChart.svelte';
	import CountUp from '#lib/components/CountUp.svelte';
	import Donut from '#lib/components/Donut.svelte';
	import HBars from '#lib/components/HBars.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Sparkline from '#lib/components/Sparkline.svelte';
	import { enquiryStatusLabel, formatDateTime, greeting, serviceName, titleCase, todayLong, VIZ } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: { data: Extract<PageProps['data'], { view: 'staff' }>; form: PageProps['form'] } = $props();

	const first = $derived(data.admin.name.split(' ')[0]);
	const last = (a: number[]) => a[a.length - 1] ?? 0;
	const r = $derived(data.reports);
	const pipeline = $derived.by(() => {
		if (data.qa) return [];
		const s = data.byStatus;
		const n = (...k: string[]) => k.reduce((a, x) => a + (s[x] ?? 0), 0);
		return [
			{ label: 'New', value: n('new'), color: VIZ[0], href: '/enquiries?status=new' },
			{ label: 'In Discussion', value: n('under_review', 'quotation_sent'), color: VIZ[1] },
			{ label: 'Confirmed / In Progress', value: n('confirmed', 'in_progress'), color: VIZ[2] },
			{ label: 'Completed / Closed', value: n('completed', 'closed'), color: VIZ[3] },
			{ label: 'Cancelled / Declined', value: n('cancelled', 'declined'), color: VIZ[4] }
		];
	});
	const activityLabel = (a: string) => titleCase(a.replace(/[._]/g, ' '));
</script>

<svelte:head><title>Dashboard | MK Textile Service</title></svelte:head>

<section class="hero-card">
	<div class="hero-txt">
		<p class="hero-date">{todayLong()}</p>
		<h1>{greeting()}, {first}</h1>
		<p>{#if data.qa}Upload inspection reports and keep drafts ready for publication.{:else}Here is how enquiries and inspection reports are moving this month.{/if}</p>
	</div>
	<div class="hero-actions">
		<a class="btn btn-gold" href="/reports/new"><Icon name="upload" /> Upload Report</a>
		{#if !data.qa}<a class="btn btn-ghost" href="/enquiries"><Icon name="inbox" /> View Enquiries</a>{/if}
	</div>
	<svg class="hero-thread" viewBox="0 0 600 200" aria-hidden="true"><path pathLength="1" d="M-20 170 C 120 60, 260 210, 380 110 S 560 20, 640 60" /><circle cx="560" cy="38" r="7" /></svg>
</section>

<div class="kpis" class:kpis-3={data.qa}>
	{#if !data.qa}
		<a class="kpi" href="/enquiries">
			<span class="kpi-icon tone-1"><Icon name="inbox" size={20} /></span>
			<span class="kpi-label">Open Enquiries</span>
			<b class="kpi-num"><CountUp value={data.stats.open} /></b>
			<span class="kpi-foot"><span class="delta"><Icon name="trend" size={14} /> {last(data.enquiriesMonthly)} this month</span><Sparkline values={data.enquiriesMonthly} color={VIZ[0]} /></span>
		</a>
	{/if}
	<a class="kpi" href="/reports?status=published">
		<span class="kpi-icon tone-3"><Icon name="check" size={20} /></span>
		<span class="kpi-label">Published Reports</span>
		<b class="kpi-num"><CountUp value={r.published} /></b>
		<span class="kpi-foot"><span class="delta"><Icon name="trend" size={14} /> {last(r.publishedMonthly)} this month</span><Sparkline values={r.publishedMonthly} color={VIZ[2]} /></span>
	</a>
	<a class="kpi" href="/reports?status=draft">
		<span class="kpi-icon tone-2"><Icon name="draft" size={20} /></span>
		<span class="kpi-label">Drafts Awaiting Publication</span>
		<b class="kpi-num"><CountUp value={r.drafts} /></b>
		<span class="kpi-foot"><span class="muted small">Not visible to clients</span></span>
	</a>
	{#if data.qa}
		<a class="kpi" href="/reports">
			<span class="kpi-icon tone-1"><Icon name="upload" size={20} /></span>
			<span class="kpi-label">Uploaded This Month</span>
			<b class="kpi-num"><CountUp value={last(r.uploads)} /></b>
			<span class="kpi-foot"><span class="muted small">All companies</span><Sparkline values={r.uploads} color={VIZ[0]} /></span>
		</a>
	{:else}
		<a class="kpi" href="/companies">
			<span class="kpi-icon tone-4"><Icon name="building" size={20} /></span>
			<span class="kpi-label">Active Client Companies</span>
			<b class="kpi-num"><CountUp value={data.stats.companies} /></b>
			<span class="kpi-foot"><span class="muted small">{data.stats.clientUsers} client users</span></span>
		</a>
	{/if}
</div>

<div class="dash-grid">
	<div class="card span-2">
		<div class="card-head"><div><h2>{data.qa ? 'Reports per Month' : 'Enquiries and Reports'}</h2><p class="muted small">Last 6 months</p></div></div>
		{#if data.qa}
			<ColumnChart labels={data.months} series={[{ name: 'Uploaded', color: VIZ[0], values: r.uploads }, { name: 'Published', color: VIZ[1], values: r.publishedMonthly }]} />
		{:else}
			<ColumnChart labels={data.months} series={[{ name: 'Enquiries received', color: VIZ[0], values: data.enquiriesMonthly }, { name: 'Reports published', color: VIZ[1], values: r.publishedMonthly }]} />
		{/if}
	</div>

	{#if data.qa}
		<div class="card">
			<div class="card-head"><div><h2>Published by Service</h2><p class="muted small">All time</p></div></div>
			<HBars rows={r.byService.map((s) => ({ label: serviceName(s.service_key), value: s.n }))} color={VIZ[0]} />
		</div>
	{:else}
		<div class="card">
			<div class="card-head"><div><h2>Enquiry Pipeline</h2><p class="muted small">All enquiries by stage</p></div></div>
			<Donut slices={pipeline} total="Enquiries" />
		</div>

		<div class="card">
			<div class="card-head"><div><h2>Published by Service</h2><p class="muted small">All time</p></div><a href="/reports" class="small">Reports</a></div>
			<HBars rows={r.byService.map((s) => ({ label: serviceName(s.service_key), value: s.n, href: `/reports?service=${s.service_key}&status=published` }))} color={VIZ[0]} />
		</div>

		<div class="card span-2">
			<div class="card-head"><div><h2>Latest Enquiries</h2><p class="muted small">From the website form</p></div><a href="/enquiries" class="small">View all</a></div>
			<ul class="feed">
				{#each data.enquiries as e}
					<li>
						<span class="feed-icon"><Icon name="inbox" size={16} /></span>
						<span class="feed-main"><a href="/enquiries/{e.id}"><b>{e.company_name}</b></a><small>{serviceName(e.service_key)} · {e.country} · <span class="mono">{e.reference}</span></small></span>
						<span class="feed-side"><span class="badge badge-{e.status}">{enquiryStatusLabel(e.status)}</span><small>{formatDateTime(e.created_at)}</small></span>
					</li>
				{:else}<li class="muted">No enquiries yet.</li>{/each}
			</ul>
		</div>
	{/if}

	<div class="card {data.qa ? 'span-2' : ''}">
		<div class="card-head"><div><h2>Recently Updated Reports</h2></div><a href="/reports" class="small">View all</a></div>
		<ul class="feed">
			{#each r.latest as x}
				<li>
					<span class="feed-icon"><Icon name="file" size={16} /></span>
					<span class="feed-main"><a href="/reports/{x.id}"><b class="mono">{x.report_no}</b></a><small>{x.company_name}</small></span>
					<span class="feed-side"><span class="badge badge-{x.status}">{titleCase(x.status)}</span></span>
				</li>
			{:else}<li class="muted">No reports yet.</li>{/each}
		</ul>
	</div>

	{#if !data.qa}
		<div class="card span-2">
			<div class="card-head"><div><h2>Recent Activity</h2><p class="muted small">From the audit log</p></div><a href="/audit" class="small">Audit log</a></div>
			<ol class="timeline">
				{#each data.activity as a}
					<li><b>{activityLabel(a.action)}</b><small>{a.actor_email ?? 'Website'} · {formatDateTime(a.created_at)}</small></li>
				{/each}
			</ol>
		</div>
	{/if}
</div>
