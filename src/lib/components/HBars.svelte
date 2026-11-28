<script lang="ts">
	// Ranked horizontal bars, one hue. Labels and values stay in text colours.
	type Row = { label: string; value: number; href?: string };
	let { rows, color = '#b0334a' }: { rows: Row[]; color?: string } = $props();
	const max = $derived(Math.max(1, ...rows.map((r) => r.value)));
</script>

<ul class="hbars">
	{#each rows as r}
		<li title="{r.label}: {r.value}">
			<div class="hb-top">{#if r.href}<a href={r.href}>{r.label}</a>{:else}<span>{r.label}</span>{/if}<b>{r.value}</b></div>
			<div class="hb-track"><span style="width:{(r.value / max) * 100}%;background:{color}"></span></div>
		</li>
	{:else}<li class="muted small">Nothing to show yet.</li>{/each}
</ul>
