<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import { enhance } from '$app/forms';
	import { formatDateTime } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>Notifications | MK Textile Service Client Portal</title></svelte:head>

<div class="page-head">
	<div><h1>Notifications</h1><p>You are told here, and by email, when a new report is published for your company.</p></div>
	{#if data.unread}
		<form method="POST" action="?/readAll" use:enhance><button class="btn btn-outline" type="submit">Mark All as Read</button></form>
	{/if}
</div>

<div class="card list-card" style="margin-top:0"><div class="table-wrap">
	<table>
		<thead><tr><th>Notification</th><th>Date</th></tr></thead>
		<tbody>
			{#each data.items as n (n.id)}
				<tr>
					<td>
						{#if !n.read_at}<span class="badge badge-new">New</span> {/if}
						{#if n.report_id}<a href="/portal/reports/{n.report_id}">{n.title}</a>{:else}<strong>{n.title}</strong>{/if}
						{#if n.body}<div class="muted small">{n.body}</div>{/if}
					</td>
					<td class="small">{formatDateTime(n.created_at)}</td>
				</tr>
			{:else}
				<tr><td class="empty" colspan="2">No notifications yet.</td></tr>
			{/each}
		</tbody>
	</table>
</div><Pager info={data.pageInfo} noun="notifications" /></div>
