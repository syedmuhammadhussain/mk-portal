<!--
	Live search and filters for a list. Typing searches after a short pause;
	dropdowns and dates apply at once. The URL keeps the filters (shareable,
	back button works) and the page number resets. Without JavaScript it is a
	normal GET form (Enter submits).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { goto } from '$app/navigation';
	import { navigating, page } from '$app/state';
	import Icon from './Icon.svelte';

	let {
		q = '',
		placeholder = 'Search',
		pageParam = 'page',
		children
	}: { q?: string | null; placeholder?: string; pageParam?: string; children?: Snippet } = $props();

	let form = $state<HTMLFormElement>();
	let search = $state<HTMLInputElement>();
	let timer: ReturnType<typeof setTimeout> | undefined;

	const names = () => [...new Set([...new FormData(form!).keys()])];
	// Any filter of this bar present in the URL.
	const active = $derived.by(() => {
		page.url; // re-run on navigation
		if (!form) return !!q;
		return names().some((k) => page.url.searchParams.get(k));
	});
	const busy = $derived(!!navigating.to && navigating.to.url.pathname === page.url.pathname);

	// Keep the box in step with the URL (back/forward, Clear), but never while typing.
	$effect(() => {
		const v = q ?? '';
		if (search && document.activeElement !== search && search.value.trim() !== v) search.value = v;
	});

	function apply() {
		clearTimeout(timer);
		const u = new URL(page.url.href);
		for (const [k, v] of new FormData(form!)) {
			const s = String(v).trim();
			if (s) u.searchParams.set(k, s); else u.searchParams.delete(k);
		}
		u.searchParams.delete(pageParam);
		if (u.search === page.url.search) return;
		goto(u, { replace: true, reset: false });
	}

	function onInput(e: Event) {
		const t = e.target as HTMLInputElement;
		if (t.type === 'search' || t.type === 'text') { clearTimeout(timer); timer = setTimeout(apply, 320); }
	}

	function clear() {
		for (const el of form!.elements as unknown as HTMLInputElement[]) if (el.name) el.value = '';
		apply();
		search?.focus();
	}
</script>

<form class="fbar" method="GET" role="search" bind:this={form} oninput={onInput} onchange={(e) => { if ((e.target as HTMLInputElement).type !== 'search') apply(); }} onsubmit={(e) => { e.preventDefault(); apply(); }}>
	<label class="fbar-field fbar-search">
		<span class="fbar-label">Search</span>
		<span class="fbar-input">
			<Icon name="search" size={18} />
			<input bind:this={search} name="q" type="search" defaultValue={q ?? ''} {placeholder} autocomplete="off" spellcheck="false" />
			{#if busy}<span class="fbar-spin" aria-hidden="true"></span>{/if}
		</span>
	</label>
	{@render children?.()}
	<button class="btn btn-outline fbar-clear" type="button" onclick={clear} disabled={!active}>Clear</button>
	<button class="sr-only" type="submit" tabindex="-1">Search</button>
</form>
