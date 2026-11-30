<script lang="ts">
	import ColumnChart from '#lib/components/ColumnChart.svelte';
	import CountUp from '#lib/components/CountUp.svelte';
	import HBars from '#lib/components/HBars.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import Sparkline from '#lib/components/Sparkline.svelte';
	import { formatDate, formatSize, greeting, serviceName, SERVICES, todayLong, VIZ } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: { data: Extract<PageProps['data'], { view: 'client' }>; form: PageProps['form'] } = $props();
	const first = $derived(data.admin.name.split(' ')[0]);
	const thisMonth = $derived(data.monthly[data.monthly.length - 1] ?? 0);
</script>

<svelte:head><title>Dashboard | MK Textile Service</title></svelte:head>

<section class="hero-card">
	<div class="hero-txt">
		<p class="hero-date">{todayLong()}</p>
		<h1>{greeting()}, {first}</h1>
		<p>{data.admin.companyName} · Your inspection reports, all in one secure place.</p>
	</div>
	<form method="GET" action="/reports" class="hero-search" role="search">
		<Icon name="search" />
		<label for="hq" class="sr-only">Search reports</label>
		<input id="hq" name="q" type="search" placeholder="Search by report no., style or factory" />
		<button class="btn btn-gold btn-sm" type="submit">Search</button>
	</form>
	<svg class="hero-thread" viewBox="0 0 600 200" aria-hidden="true"><path pathLength="1" d="M-20 170 C 120 60, 260 210, 380 110 S 560 20, 640 60" /><circle cx="560" cy="38" r="7" /></svg>
</section>

<div class="kpis">
	<a class="kpi" href="/reports">
		<span class="kpi-icon tone-1"><Icon name="file" size={20} /></span>
		<span class="kpi-label">Published Reports</span>
		<b class="kpi-num"><CountUp value={data.total} /></b>
		<span class="kpi-foot"><span class="delta"><Icon name="trend" size={14} /> {thisMonth} this month</span><Sparkline values={data.monthly} color={VIZ[0]} /></span>
	</a>
	<a class="kpi" href="/notifications">
		<span class="kpi-icon tone-2"><Icon name="bell" size={20} /></span>
		<span class="kpi-label">Unread Notifications</span>
		<b class="kpi-num"><CountUp value={data.unread} /></b>
		<span class="kpi-foot"><span class="muted small">New reports are also emailed to you</span></span>
	</a>
	<div class="kpi">
		<span class="kpi-icon tone-3"><Icon name="factory" size={20} /></span>
		<span class="kpi-label">Factories Inspected</span>
		<b class="kpi-num"><CountUp value={data.factories} /></b>
		<span class="kpi-foot"><span class="muted small">Across your published reports</span></span>
	</div>
	<div class="kpi">
		<span class="kpi-icon tone-4"><Icon name="check" size={20} /></span>
		<span class="kpi-label">Services Used</span>
		<b class="kpi-num"><CountUp value={data.byService.length} /><small> / {SERVICES.length}</small></b>
		<span class="kpi-foot"><span class="muted small">Inspection and assessment services</span></span>
	</div>
</div>

<div class="dash-grid">
	<div class="card span-2">
		<div class="card-head"><div><h2>Reports Published</h2><p class="muted small">Last 6 months</p></div></div>
		<ColumnChart labels={data.months} series={[{ name: 'Reports published', color: VIZ[0], values: data.monthly }]} />
	</div>
	<div class="card">
		<div class="card-head"><div><h2>Reports by Service</h2><p class="muted small">All time</p></div></div>
		<HBars rows={data.byService.map((s) => ({ label: serviceName(s.service_key), value: s.n, href: `/reports?service=${s.service_key}` }))} color={VIZ[0]} />
	</div>

	<div class="card span-2">
		<div class="card-head"><div><h2>Latest Reports</h2></div><a href="/reports" class="small">View all</a></div>
		<ul class="feed">
			{#each data.recent as x}
				<li>
					<span class="feed-icon"><Icon name="file" size={16} /></span>
					<span class="feed-main"><a href="/reports/{x.id}"><b>{x.title}</b></a><small><span class="mono">{x.report_no}</span> · {x.factory ?? '—'} · {formatDate(x.inspection_date)}</small></span>
					<span class="feed-side"><a class="btn btn-outline btn-sm" href="/reports/{x.id}/file?download=1">PDF · {formatSize(x.file_size)}</a></span>
				</li>
			{:else}<li class="muted">No reports have been published for your company yet.</li>{/each}
		</ul>
	</div>
	<div class="card">
		<div class="card-head"><div><h2>Notifications</h2></div><a href="/notifications" class="small">View all</a></div>
		<ul class="feed">
			{#each data.bell.items.slice(0, 5) as n}
				<li>
					<span class="feed-icon" class:hot={n.unread}><Icon name="bell" size={16} /></span>
					<span class="feed-main"><a href={n.href}><b>{n.title}</b></a><small>{formatDate(n.time)}</small></span>
				</li>
			{:else}<li class="muted">No notifications yet.</li>{/each}
		</ul>
	</div>
</div>
