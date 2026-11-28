<script lang="ts">
	import { page as appPage } from '$app/state';
	import Icon from './Icon.svelte';
	import type { PageInfo } from '#lib/server/paging.ts';

	let { info, noun = 'records' }: { info: PageInfo; noun?: string } = $props();

	const href = (p: number) => {
		const u = new URL(appPage.url.href);
		if (p <= 1) u.searchParams.delete(info.param); else u.searchParams.set(info.param, String(p));
		return u.pathname + u.search;
	};
	// 1 … 4 5 [6] 7 8 … 20
	const numbers = $derived.by(() => {
		const { page, pages } = info;
		const set = new Set([1, pages, page - 1, page, page + 1].filter((n) => n >= 1 && n <= pages));
		const sorted = [...set].sort((a, b) => a - b);
		const out: (number | '…')[] = [];
		sorted.forEach((n, i) => { if (i && n - sorted[i - 1] > 1) out.push('…'); out.push(n); });
		return out;
	});
	const from = $derived(info.total ? (info.page - 1) * info.size + 1 : 0);
	const to = $derived(Math.min(info.total, info.page * info.size));
</script>

<div class="pager">
	<span class="muted small">{#if info.total}Showing <b>{from}–{to}</b> of <b>{info.total}</b> {noun}{:else}No {noun}{/if}</span>
	{#if info.pages > 1}
		<nav class="pager-nav" aria-label="Pages">
			{#if info.page > 1}<a class="pg" href={href(info.page - 1)} aria-label="Previous page" data-sveltekit-noscroll><Icon name="chevronLeft" size={16} /></a>{:else}<span class="pg disabled"><Icon name="chevronLeft" size={16} /></span>{/if}
			{#each numbers as n}
				{#if n === '…'}<span class="pg gap">…</span>
				{:else if n === info.page}<span class="pg on" aria-current="page">{n}</span>
				{:else}<a class="pg" href={href(n)} data-sveltekit-noscroll>{n}</a>{/if}
			{/each}
			{#if info.page < info.pages}<a class="pg" href={href(info.page + 1)} aria-label="Next page" data-sveltekit-noscroll><Icon name="chevronRight" size={16} /></a>{:else}<span class="pg disabled"><Icon name="chevronRight" size={16} /></span>{/if}
		</nav>
	{/if}
</div>
