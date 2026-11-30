<!-- Report list on DataTable: admin (company + status) or client (PDF download). -->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { PageInfo } from '#lib/server/paging.ts';
	import type { Column } from '#lib/table.ts';
	import { formatDate, formatSize, serviceName, titleCase } from '#lib/services.ts';
	import DataTable from './DataTable.svelte';
	import Icon from './Icon.svelte';

	type Row = { id: string; report_no: string; title: string; service_key: string; style_ref: string | null; factory: string | null; inspection_date: string | null; file_size: number; status?: string; company_name?: string };
	let {
		rows,
		base,
		admin = false,
		title,
		actions,
		toolbar,
		pageInfo,
		filtered = false
	}: { rows: Row[]; base: string; admin?: boolean; title?: string; actions?: Snippet; toolbar?: Snippet; pageInfo?: PageInfo; filtered?: boolean } = $props();

	const columns: Column[] = $derived([
		{ label: 'Report No.' },
		{ label: 'Title' },
		...(admin ? [{ label: 'Company' }] : []),
		{ label: 'Service', hideSm: true },
		{ label: 'Style', hideSm: true },
		{ label: 'Factory', hideSm: true },
		{ label: 'Inspection Date' },
		admin ? { label: 'Status' } : { label: 'File' }
	]);
</script>

<DataTable {rows} {columns} {title} {actions} {toolbar} {pageInfo} {filtered} noun="reports" empty="No reports yet." emptyIcon="file">
	{#snippet row(r)}
		<td class="mono"><a class="cell-link" href="{base}/{r.id}">{r.report_no}</a></td>
		<td class="cell-strong">{r.title}</td>
		{#if admin}<td>{r.company_name}</td>{/if}
		<td class="hide-sm">{serviceName(r.service_key)}</td>
		<td class="hide-sm">{r.style_ref ?? '—'}</td>
		<td class="hide-sm">{r.factory ?? '—'}</td>
		<td class="nowrap">{formatDate(r.inspection_date)}</td>
		{#if admin}
			<td><span class="badge badge-{r.status}">{titleCase(r.status)}</span></td>
		{:else}
			<td><a class="btn btn-outline btn-sm" href="{base}/{r.id}/file?download=1"><Icon name="file" size={15} /> PDF · {formatSize(r.file_size)}</a></td>
		{/if}
	{/snippet}
</DataTable>
