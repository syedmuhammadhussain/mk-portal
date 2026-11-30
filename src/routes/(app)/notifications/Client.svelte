<script lang="ts">
	import { enhance } from '$app/forms';
	import DataTable from '#lib/components/DataTable.svelte';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDateTime } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data, form }: { data: Extract<PageProps['data'], { view: 'client' }>; form: PageProps['form'] } = $props();
	const columns: Column[] = [{ label: 'Notification' }, { label: 'Date', width: '180px' }];
</script>

<svelte:head><title>Notifications | MK Textile Service</title></svelte:head>

<PageHeader icon="bell" title="Notifications" description="You are told here, and by email, when a new report is published for your company.">
	{#snippet actions()}
		{#if data.unread}
			<form method="POST" action="?/readAll" use:enhance><button class="btn btn-outline" type="submit"><Icon name="check" /> Mark All as Read</button></form>
		{/if}
	{/snippet}
</PageHeader>

<DataTable rows={data.items} {columns} pageInfo={data.pageInfo} noun="notifications" empty="No notifications yet." emptyIcon="bell">
	{#snippet row(n)}
		<td>
			<div class="cell-note" class:unread={!n.read_at}>
				<span class="note-dot" aria-hidden="true"></span>
				<span>
					{#if !n.read_at}<span class="badge badge-new">New</span> {/if}
					{#if n.report_id}<a class="cell-link" href="/reports/{n.report_id}">{n.title}</a>{:else}<strong>{n.title}</strong>{/if}
					{#if n.body}<small class="cell-sub">{n.body}</small>{/if}
				</span>
			</div>
		</td>
		<td class="nowrap small">{formatDateTime(n.created_at)}</td>
	{/snippet}
</DataTable>
