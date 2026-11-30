<script lang="ts">
	import DataTable from '#lib/components/DataTable.svelte';
	import FilterBar from '#lib/components/FilterBar.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDateTime } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const columns: Column[] = [
		{ label: 'When', width: '170px' },
		{ label: 'Who' },
		{ label: 'Action' },
		{ label: 'Detail', hideSm: true },
		{ label: 'IP', hideSm: true }
	];
	const link = (entity: string | null, id: string | null) =>
		!id ? null : entity === 'report' ? `/reports/${id}` : entity === 'enquiry' ? `/enquiries/${id}` : entity === 'company' ? `/companies/${id}` : null;
	const tone = (action: string) => (/failed|disabled|deleted|archived/.test(action) ? 'bad' : /login|logout/.test(action) ? 'muted' : 'ok');
</script>

<svelte:head><title>Audit Log | MK Textile Service</title></svelte:head>

<PageHeader icon="shield" title="Audit Log" description="Every sign-in and every change made in the portals. Records cannot be edited." />

<DataTable rows={data.rows} {columns} pageInfo={data.pageInfo} noun="records" empty="Nothing recorded yet." emptyIcon="shield" filtered={!!data.q}>
	{#snippet toolbar()}
		<FilterBar q={data.q} placeholder="Search action (e.g. report.published), email or detail" />
	{/snippet}
	{#snippet row(a)}
		{@const href = link(a.entity, a.entity_id)}
		<td class="nowrap small">{formatDateTime(a.created_at)}</td>
		<td class="small">{a.actor_email ?? '—'}</td>
		<td><span class="code-chip code-{tone(a.action)}">{#if href}<a href={href}>{a.action}</a>{:else}{a.action}{/if}</span></td>
		<td class="hide-sm small mono wrap-any">{a.detail ?? ''}</td>
		<td class="hide-sm small nowrap">{a.ip ?? ''}</td>
	{/snippet}
</DataTable>
