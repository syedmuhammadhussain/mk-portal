<script lang="ts">
	import DataTable from '#lib/components/DataTable.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { formatDateTime, titleCase } from '#lib/services.ts';
	import type { Column } from '#lib/table.ts';
	import type { PageProps } from './$types';

	let { data, form }: { data: Extract<PageProps['data'], { view: 'staff' }>; form: PageProps['form'] } = $props();
	let open = $state<string | null>(null);

	const nCols: Column[] = [{ label: 'Notification' }, { label: 'User' }, { label: 'Sent', hideSm: true }, { label: 'Opened' }];
	const eCols: Column[] = [{ label: 'To' }, { label: 'Subject' }, { label: 'Status' }, { label: 'When', hideSm: true }];
</script>

<svelte:head><title>Notifications & Emails | MK Textile Service</title></svelte:head>

<PageHeader icon="mail" title="Notifications and Emails" description="Report notifications shown to clients, and every email the portal has sent." />

<DataTable title="Client Notifications" rows={data.notifications} columns={nCols} pageInfo={data.nInfo} noun="notifications" empty="No notifications yet." emptyIcon="bell">
	{#snippet row(n)}
		<td class="cell-strong">{#if n.report_id}<a class="cell-link" href="/reports/{n.report_id}">{n.title}</a>{:else}{n.title}{/if}</td>
		<td>{n.user_email}<small class="cell-sub">{n.company_name ?? ''}</small></td>
		<td class="hide-sm nowrap small">{formatDateTime(n.created_at)}{n.emailed ? ' · emailed' : ''}</td>
		<td class="nowrap small">{#if n.read_at}{formatDateTime(n.read_at)}{:else}<span class="badge">Not opened</span>{/if}</td>
	{/snippet}
</DataTable>

<DataTable title="Emails" description={'"Stored" means no email service is set up yet: the message is kept here only. With RESEND_API_KEY set, emails show as "Sent".'} rows={data.emails} columns={eCols} pageInfo={data.eInfo} noun="emails" empty="No emails yet." emptyIcon="mail">
	{#snippet row(m)}
		<td class="small">{m.to_email}</td>
		<td>
			<button class="link-btn" type="button" aria-expanded={open === m.id} onclick={() => (open = open === m.id ? null : m.id)}>{m.subject}</button>
			{#if open === m.id}<pre class="mail-body">{m.body_text}</pre>{/if}
			{#if m.error}<small class="cell-sub danger">{m.error}</small>{/if}
		</td>
		<td><span class="badge badge-{m.status}">{titleCase(m.status)}</span></td>
		<td class="hide-sm nowrap small">{formatDateTime(m.created_at)}</td>
	{/snippet}
</DataTable>
