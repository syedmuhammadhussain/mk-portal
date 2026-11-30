<!--
	One table for every list in both portals: card, optional title and actions,
	optional toolbar (FilterBar), sticky header, empty state and pager.
	Rows are drawn by the page through the `row` snippet (one <td> per column).
-->
<script lang="ts" generics="T extends { id: string | number }">
	import type { Snippet } from 'svelte';
	import { navigating, page } from '$app/state';
	import type { Column } from '#lib/table.ts';
	import type { PageInfo } from '#lib/server/paging.ts';
	import Icon from './Icon.svelte';
	import Pager from './Pager.svelte';

	let {
		rows,
		columns,
		row,
		title,
		description,
		actions,
		toolbar,
		pageInfo,
		noun = 'records',
		empty = 'Nothing to show yet.',
		emptyIcon = 'inbox',
		filtered = false
	}: {
		rows: T[];
		columns: Column[];
		row: Snippet<[T]>;
		title?: string;
		description?: string;
		actions?: Snippet;
		toolbar?: Snippet;
		pageInfo?: PageInfo;
		noun?: string;
		empty?: string;
		emptyIcon?: string;
		/** True when a search or filter is active: the empty state says so. */
		filtered?: boolean;
	} = $props();

	// Dim the rows while a search or page change for this list is loading.
	const loading = $derived(!!navigating.to && navigating.to.url.pathname === page.url.pathname);
</script>

<section class="dt card">
	{#if title || actions}
		<header class="dt-head">
			<div class="dt-title">
				{#if title}<h2>{title}{#if pageInfo}<span class="dt-count">{pageInfo.total}</span>{/if}</h2>{/if}
				{#if description}<p>{description}</p>{/if}
			</div>
			{#if actions}<div class="dt-actions">{@render actions()}</div>{/if}
		</header>
	{/if}
	{#if toolbar}<div class="dt-toolbar">{@render toolbar()}</div>{/if}

	<div class="dt-wrap" class:loading aria-busy={loading}>
		<table>
			<thead>
				<tr>
					{#each columns as c}
						<th class={c.class} class:hide-sm={c.hideSm} style:width={c.width} scope="col">{c.label}</th>
					{/each}
				</tr>
			</thead>
			<tbody>
				{#each rows as r (r.id)}
					<tr>{@render row(r)}</tr>
				{:else}
					<tr>
						<td class="dt-empty-cell" colspan={columns.length}>
							<div class="dt-empty">
								<span class="dt-empty-icon"><Icon name={filtered ? 'search' : emptyIcon} size={22} /></span>
								<b>{filtered ? 'No matches found' : empty}</b>
								{#if filtered}<small>Try a different search or clear the filters.</small>{/if}
							</div>
						</td>
					</tr>
				{/each}
			</tbody>
		</table>
	</div>

	{#if pageInfo}<Pager info={pageInfo} {noun} />{/if}
</section>
