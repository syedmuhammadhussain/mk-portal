<script lang="ts">
	import { enhance } from '$app/forms';
	import { ENQUIRY_STATUSES, enquiryStatusLabel, formatDate, formatDateTime, serviceName } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	const e = $derived(data.enquiry);
	const keep = () => async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });
</script>

<svelte:head><title>{e.reference} | MK Admin Portal</title></svelte:head>

<div class="page-head">
	<div>
		<p class="mono">{e.reference}</p>
		<h1>{e.company_name}</h1>
		<p>{serviceName(e.service_key)} · received {formatDateTime(e.created_at)}</p>
	</div>
	<span class="badge badge-{e.status}" style="font-size:.85rem;padding:6px 14px">{enquiryStatusLabel(e.status)}</span>
</div>

<div class="grid-2" style="gap:18px;align-items:start">
	<div>
		<div class="card">
			<h2 style="margin-bottom:14px">Enquiry</h2>
			<dl class="meta">
				<dt>Name</dt><dd>{e.full_name}</dd>
				<dt>Company</dt><dd>{e.company_name}</dd>
				<dt>Email</dt><dd><a href="mailto:{e.email}">{e.email}</a></dd>
				<dt>Country</dt><dd>{e.country}</dd>
				<dt>Service</dt><dd>{serviceName(e.service_key)}</dd>
				<dt>Factory / city</dt><dd>{e.city}</dd>
				<dt>Product type</dt><dd>{e.product_type ?? '—'}</dd>
				<dt>Style / order ref.</dt><dd>{e.order_ref ?? '—'}</dd>
				<dt>Quantity</dt><dd>{e.quantity ?? '—'}</dd>
				<dt>Preferred date</dt><dd>{formatDate(e.preferred_date)}</dd>
				<dt>Expected duration</dt><dd>{e.duration ?? '—'}</dd>
				<dt>Attachment</dt><dd>{#if e.attachment_key}<a href="/admin/enquiries/{e.id}/attachment">{e.attachment_name}</a>{:else}—{/if}</dd>
			</dl>
			{#if e.message}<h3 style="margin:16px 0 6px">Requirements / instructions</h3><p style="white-space:pre-wrap">{e.message}</p>{/if}
		</div>

		<div class="card">
			<h2 style="margin-bottom:12px">Status</h2>
			{#if form?.statusOk}<p class="alert alert-ok">Status saved.</p>{/if}
			{#if form?.statusError}<p class="alert alert-error">{form.statusError}</p>{/if}
			<form method="POST" action="?/status" use:enhance={keep} class="actions">
				<select name="status" style="max-width:260px">{#each ENQUIRY_STATUSES as s}<option value={s.key} selected={e.status === s.key}>{s.label}</option>{/each}</select>
				<button class="btn btn-primary" type="submit">Update Status</button>
			</form>
			<p class="muted small" style="margin-top:10px">New → Under Review → Quotation Sent → Confirmed → In Progress → Completed → Closed. Cancelled or Declined at any point. Do not confirm a booking before the client accepts the quotation.</p>
		</div>

		<div class="card">
			<h2 style="margin-bottom:12px">Client company</h2>
			{#if form?.linkOk}<p class="alert alert-ok">Saved.</p>{/if}
			{#if form?.linkError}<p class="alert alert-error">{form.linkError}</p>{/if}
			<form method="POST" action="?/link" use:enhance={keep} class="actions">
				<select name="company_id" style="max-width:300px">
					<option value="">Not linked</option>
					{#each data.companies as c}<option value={c.id} selected={e.company_id === c.id}>{c.name}</option>{/each}
				</select>
				<button class="btn btn-outline" type="submit">Save</button>
				<a href="/admin/companies?new={encodeURIComponent(e.company_name ?? '')}" class="small">Create a company from this enquiry</a>
			</form>
		</div>
	</div>

	<div>
		<div class="card">
			<h2 style="margin-bottom:12px">Quotation</h2>
			{#if form?.quoteSent}<p class="alert alert-ok">Quotation emailed to {e.email}.</p>{:else if form?.quoteOk}<p class="alert alert-ok">Quotation saved as a draft.</p>{/if}
			{#if form?.quoteError}<p class="alert alert-error">{form.quoteError}</p>{/if}
			{#each data.quotes as q}
				<div style="padding:12px 0;border-bottom:1px solid var(--line)">
					<div class="actions" style="justify-content:space-between">
						<strong>US${q.amount_usd.toFixed(2)}{q.man_days ? ` · ${q.man_days} man-day${q.man_days === 1 ? '' : 's'}` : ''}</strong>
						<span class="badge badge-{q.status}">{q.status === 'sent' ? `Sent ${formatDate(q.sent_at)}` : 'Draft'}</span>
					</div>
					{#if q.details}<p class="small" style="white-space:pre-wrap;margin-top:6px">{q.details}</p>{/if}
					{#if q.status === 'draft'}
						<form method="POST" action="?/sendQuote" use:enhance style="margin-top:8px">
							<input type="hidden" name="quotation_id" value={q.id} />
							<button class="btn btn-gold btn-sm" type="submit">Email to {e.email}</button>
						</form>
					{/if}
				</div>
			{/each}
			<form method="POST" action="?/quote" use:enhance style="margin-top:14px">
				<div class="grid-2">
					<div class="field"><label for="amount">Amount (US$)</label><input id="amount" name="amount_usd" type="number" step="0.01" min="1" required /></div>
					<div class="field"><label for="days">Man-days</label><input id="days" name="man_days" type="number" step="0.5" min="0.5" /></div>
				</div>
				<div class="field"><label for="details">Details</label><textarea id="details" name="details" placeholder="Scope, dates, travel, what is included"></textarea></div>
				<button class="btn btn-primary" type="submit">Save Quotation</button>
			</form>
		</div>

		<div class="card">
			<h2 style="margin-bottom:12px">Internal notes</h2>
			{#if form?.noteError}<p class="alert alert-error">{form.noteError}</p>{/if}
			<form method="POST" action="?/note" use:enhance>
				<div class="field"><textarea name="body" placeholder="Visible to MK staff only" required></textarea></div>
				<button class="btn btn-outline" type="submit">Add Note</button>
			</form>
			{#each data.notes as n}
				<div style="padding:12px 0;border-bottom:1px solid var(--line)">
					<p style="white-space:pre-wrap">{n.body}</p>
					<p class="muted small">{n.author ?? '—'} · {formatDateTime(n.created_at)}</p>
				</div>
			{/each}
		</div>

		<div class="card">
			<h2 style="margin-bottom:12px">History</h2>
			{#each data.history as h}
				<p class="small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="mono">{h.action}</span> · {h.actor_email ?? 'website'} · {formatDateTime(h.created_at)}</p>
			{:else}<p class="muted small">No changes yet.</p>{/each}
		</div>
	</div>
</div>

<p style="margin-top:18px"><a href="/admin/enquiries">← All enquiries</a></p>
