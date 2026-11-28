<script lang="ts">
	import { formatDate, formatSize, serviceName, titleCase } from '#lib/services.ts';

	type Row = { id: string; report_no: string; title: string; service_key: string; style_ref: string | null; factory: string | null; inspection_date: string | null; file_size: number; status?: string; company_name?: string };
	let { rows, base, admin = false }: { rows: Row[]; base: string; admin?: boolean } = $props();
</script>

<div class="table-wrap" style="margin:0">
	<table>
		<thead>
			<tr>
				<th>Report No.</th>
				<th>Title</th>
				{#if admin}<th>Company</th>{/if}
				<th class="hide-sm">Service</th>
				<th class="hide-sm">Style</th>
				<th class="hide-sm">Factory</th>
				<th>Date</th>
				{#if admin}<th>Status</th>{:else}<th>File</th>{/if}
			</tr>
		</thead>
		<tbody>
			{#each rows as r (r.id)}
				<tr>
					<td class="mono"><a href="{base}/{r.id}">{r.report_no}</a></td>
					<td>{r.title}</td>
					{#if admin}<td>{r.company_name}</td>{/if}
					<td class="hide-sm">{serviceName(r.service_key)}</td>
					<td class="hide-sm">{r.style_ref ?? '—'}</td>
					<td class="hide-sm">{r.factory ?? '—'}</td>
					<td>{formatDate(r.inspection_date)}</td>
					{#if admin}
						<td><span class="badge badge-{r.status}">{titleCase(r.status)}</span></td>
					{:else}
						<td><a class="btn btn-outline btn-sm" href="{base}/{r.id}/file?download=1">PDF · {formatSize(r.file_size)}</a></td>
					{/if}
				</tr>
			{:else}
				<tr><td class="empty" colspan="8">No reports found.</td></tr>
			{/each}
		</tbody>
	</table>
</div>
