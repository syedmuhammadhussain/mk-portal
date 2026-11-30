<script lang="ts">
	// Part-to-whole ring with a total in the middle and a labelled legend.
	type Slice = { label: string; value: number; color: string; href?: string };
	let { slices, total: totalLabel = 'Total' }: { slices: Slice[]; total?: string } = $props();

	const total = $derived(slices.reduce((a, s) => a + s.value, 0));
	const R = 70, r = 48, C = 90;
	let hover = $state<number | null>(null);
	const uid = $props.id();

	const arcs = $derived.by(() => {
		let a = -Math.PI / 2;
		const gap = total && slices.filter((s) => s.value).length > 1 ? 0.025 : 0;
		return slices.map((s) => {
			const sweep = total ? (s.value / total) * Math.PI * 2 : 0;
			const a0 = a + gap / 2, a1 = a + sweep - gap / 2;
			a += sweep;
			if (sweep <= gap) return '';
			const large = a1 - a0 > Math.PI ? 1 : 0;
			const p = (rad: number, ang: number) => `${C + rad * Math.cos(ang)},${C + rad * Math.sin(ang)}`;
			return `M${p(R, a0)}A${R},${R} 0 ${large} 1 ${p(R, a1)}L${p(r, a1)}A${r},${r} 0 ${large} 0 ${p(r, a0)}Z`;
		});
	});
	const shown = $derived(hover === null ? null : slices[hover]);
</script>

<div class="donut">
	<svg viewBox="0 0 180 180" role="img" aria-label="Breakdown, {total} in total">
		{#if !total}<circle cx={C} cy={C} r={(R + r) / 2} fill="none" stroke="var(--line)" stroke-width={R - r} />{/if}
		<!-- The ring is revealed through this mask so it can sweep round on load (motion.css). -->
		<mask id="dm-{uid}"><circle class="donut-mask" cx={C} cy={C} r={(R + r) / 2} fill="none" stroke="#fff" stroke-width={R - r + 8} pathLength="1" transform="rotate(-90 {C} {C})" /></mask>
		<g mask="url(#dm-{uid})">
			{#each arcs as d, i}
				{#if d}<path {d} fill={slices[i].color} class:dim={hover !== null && hover !== i} onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)} role="presentation" />{/if}
			{/each}
		</g>
		<text x={C} y={C - 2} text-anchor="middle" class="donut-num">{shown ? shown.value : total}</text>
		<text x={C} y={C + 18} text-anchor="middle" class="donut-lbl">{shown ? shown.label : totalLabel}</text>
	</svg>
	<ul class="donut-legend">
		{#each slices as s, i}
			<li onmouseenter={() => (hover = i)} onmouseleave={() => (hover = null)}>
				<i style="background:{s.color}"></i>
				{#if s.href}<a href={s.href}>{s.label}</a>{:else}<span>{s.label}</span>{/if}
				<b>{s.value}</b>
				<small>{total ? Math.round((s.value / total) * 100) : 0}%</small>
			</li>
		{/each}
	</ul>
</div>
