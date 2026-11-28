<script lang="ts">
	import Pager from '#lib/components/Pager.svelte';
	import { formatDateTime, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
	let open = $state<string | null>(null);
</script>

<svelte:head><title>Notifications & Emails | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Notifications and Emails</h1><p>Report notifications shown to clients, and every email the portal has sent.</p></div></div>

<div class="card">
	<h2 style="margin-bottom:12px">Client Notifications</h2>
	<div class="table-wrap">
		<table>
			<thead><tr><th>Notification</th><th>User</th><th class="hide-sm">Sent</th><th>Opened</th></tr></thead>
			<tbody>
				{#each data.notifications as n (n.id)}
					<tr>
						<td>{#if n.report_id}<a href="/admin/reports/{n.report_id}">{n.title}</a>{:else}{n.title}{/if}</td>
						<td>{n.user_email}<div class="muted small">{n.company_name ?? ''}</div></td>
						<td class="hide-sm small">{formatDateTime(n.created_at)}{n.emailed ? ' · emailed' : ''}</td>
						<td class="small">{n.read_at ? formatDateTime(n.read_at) : '—'}</td>
					</tr>
				{:else}<tr><td class="empty" colspan="4">No notifications yet.</td></tr>{/each}
			</tbody>
		</table>
		<Pager info={data.nInfo} noun="notifications" />
	</div>
</div>

<div class="card">
	<h2 style="margin-bottom:6px">Emails</h2>
	<p class="muted small" style="margin-bottom:12px">"Stored" means no email service is configured (local testing): the message is kept here only. With RESEND_API_KEY set, emails show as "Sent".</p>
	<div class="table-wrap">
		<table>
			<thead><tr><th>To</th><th>Subject</th><th>Status</th><th class="hide-sm">When</th></tr></thead>
			<tbody>
				{#each data.emails as m (m.id)}
					<tr>
						<td class="small">{m.to_email}</td>
						<td>
							<button class="link-btn" type="button" onclick={() => (open = open === m.id ? null : m.id)}>{m.subject}</button>
							{#if open === m.id}<pre style="white-space:pre-wrap;font:inherit;font-size:.85rem;margin:10px 0 0;padding:12px;background:var(--bg-alt);border-radius:10px">{m.body_text}</pre>{/if}
							{#if m.error}<div class="small" style="color:var(--danger)">{m.error}</div>{/if}
						</td>
						<td><span class="badge badge-{m.status}">{titleCase(m.status)}</span></td>
						<td class="hide-sm small">{formatDateTime(m.created_at)}</td>
					</tr>
				{:else}<tr><td class="empty" colspan="4">No emails yet.</td></tr>{/each}
			</tbody>
		</table>
		<Pager info={data.eInfo} noun="emails" />
	</div>
</div>
