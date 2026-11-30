<script lang="ts">
	// Grouped column chart, one shared count axis. Hover a month for exact values.
	type Series = { name: string; color: string; values: number[] };
	let { labels, series, height = 240 }: { labels: string[]; series: Series[]; height?: number } = $props();

	const W = 640;
	const pad = { t: 14, r: 8, b: 30, l: 34 };
	const H = $derived(height);
	const max = $derived(Math.max(1, ...series.flatMap((s) => s.values)));
	const step = $derived(max <= 5 ? 1 : max <= 10 ? 2 : max <= 25 ? 5 : max <= 50 ? 10 : Math.ceil(max / 5 / 10) * 10);
	const top = $derived(Math.ceil(max / step) * step);
	const ticks = $derived(Array.from({ length: top / step + 1 }, (_, i) => i * step));
	const plotW = W - pad.l - pad.r;
	const plotH = $derived(H - pad.t - pad.b);
	const band = $derived(plotW / labels.length);
	const barW = $derived(Math.min(26, (band * 0.62) / series.length));
	const y = (v: number) => pad.t + plotH - (v / top) * plotH;
	let hover = $state<number | null>(null);

	// Column with a 4px rounded top, square at the baseline.
	const bar = (x: number, v: number) => {
		const h = Math.max(0, (v / top) * plotH);
		if (h < 0.5) return '';
		const r = Math.min(4, h, barW / 2);
		const yb = pad.t + plotH;
		return `M${x},${yb}V${yb - h + r}Q${x},${yb - h} ${x + r},${yb - h}H${x + barW - r}Q${x + barW},${yb - h} ${x + barW},${yb - h + r}V${yb}Z`;
	};
</script>

<div class="chart">
	{#if series.length > 1}
		<div class="legend">{#each series as s}<span><i style="background:{s.color}"></i>{s.name}</span>{/each}</div>
	{/if}
	<div class="chart-box">
		<svg viewBox="0 0 {W} {H}" role="img" aria-label="{series.map((s) => s.name).join(' and ')} by month">
			{#each ticks as t}
				<line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} class="grid" class:base={t === 0} />
				<text x={pad.l - 8} y={y(t) + 4} text-anchor="end" class="axis">{t}</text>
			{/each}
			{#each labels as l, i}
				{@const gx = pad.l + i * band}
				{@const groupW = series.length * barW + (series.length - 1) * 2}
				<rect class="hit" class:on={hover === i} x={gx + 2} y={pad.t} width={band - 4} height={plotH} rx="8"
					onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)} role="presentation" />
				{#each series as s, si}
					<path class="col" style="--b:{i * 90 + si * 45}ms" d={bar(gx + (band - groupW) / 2 + si * (barW + 2), s.values[i])} fill={s.color} pointer-events="none" />
				{/each}
				<text x={gx + band / 2} y={H - 9} text-anchor="middle" class="axis">{l}</text>
			{/each}
		</svg>
		{#if hover !== null}
			<div class="tip" style="left:{((pad.l + (hover + 0.5) * band) / W) * 100}%;top:{(y(Math.max(...series.map((s) => s.values[hover!]))) / H) * 100}%">
				<b>{labels[hover]}</b>
				{#each series as s}<span><i style="background:{s.color}"></i>{s.name}<strong>{s.values[hover]}</strong></span>{/each}
			</div>
		{/if}
	</div>
	<div class="sr-only"><table>
		<caption>Values by month</caption>
		<thead><tr><th>Month</th>{#each series as s}<th>{s.name}</th>{/each}</tr></thead>
		<tbody>{#each labels as l, i}<tr><td>{l}</td>{#each series as s}<td>{s.values[i]}</td>{/each}</tr>{/each}</tbody>
	</table></div>
</div>
