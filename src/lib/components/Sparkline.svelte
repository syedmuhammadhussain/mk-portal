<script lang="ts">
	// Tiny trend line for a KPI card. Decorative: the number beside it carries the value.
	let { values, color = 'currentColor' }: { values: number[]; color?: string } = $props();
	const W = 96, H = 32;
	const pts = $derived.by(() => {
		const max = Math.max(1, ...values), n = Math.max(1, values.length - 1);
		return values.map((v, i) => [(i / n) * (W - 4) + 2, H - 3 - (v / max) * (H - 8)]);
	});
	const line = $derived(pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(''));
	const area = $derived(`${line}L${W - 2},${H}L2,${H}Z`);
</script>

<svg class="spark" viewBox="0 0 {W} {H}" width={W} height={H} aria-hidden="true">
	<path class="sp-area" d={area} fill={color} opacity="0.12" />
	<path class="sp-line" pathLength="1" d={line} fill="none" stroke={color} stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
	{#if pts.length}<circle class="sp-dot" cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill={color} />{/if}
</svg>
