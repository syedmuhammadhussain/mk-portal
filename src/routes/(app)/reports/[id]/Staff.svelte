<script lang="ts">
	import { enhance } from '$app/forms';
	import { formatDateTime, formatSize, SERVICES, titleCase } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: { data: Extract<PageProps['data'], { view: 'staff' }>; form: PageProps['form'] } = $props();
	const r = $derived(data.report);
	// QA: view, and edit drafts. Publishing, archiving and deleting stay with admins.
	const qa = $derived(data.admin.role === 'qa');
	const canEdit = $derived(!qa || r.status === 'draft');
	const keep = () => async ({ update }: { update: (o?: { reset?: boolean }) => Promise<void> }) => update({ reset: false });
</script>

<svelte:head><title>{r.report_no} | MK Textile Service</title></svelte:head>

<div class="page-head">
	<div>
		<p class="mono">{r.report_no} · version {r.version}</p>
		<h1>{r.title}</h1>
		<p><a href="/companies/{r.company_id}">{r.company_name}</a> · <span class="badge badge-{r.status}">{titleCase(r.status)}</span></p>
	</div>
	<div class="actions">
		<a class="btn btn-outline" href="/reports/{r.id}/file" target="_blank" rel="noopener">Preview PDF</a>
		{#if qa}<span class="badge">Publishing is done by an admin</span>
		{:else if r.status === 'published'}
			<form method="POST" action="?/unpublish" use:enhance><button class="btn btn-outline" type="submit">Unpublish</button></form>
		{:else}
			<form method="POST" action="?/publish" use:enhance onsubmit={(e) => { if (!confirm(`Publish ${r.report_no}? Every active user of ${r.company_name} will be notified.`)) e.preventDefault(); }}>
				<button class="btn btn-primary" type="submit">Publish and Notify</button>
			</form>
		{/if}
		{#if r.status !== 'archived' && !qa}
			<form method="POST" action="?/archive" use:enhance><button class="btn btn-outline" type="submit">Archive</button></form>
		{/if}
	</div>
</div>

{#if data.created}<p class="alert alert-ok">Report saved{r.status === 'published' ? ' and published' : ' as a draft. It is not visible to the client until you publish it'}.</p>{/if}
{#if form?.ok}<p class="alert alert-ok">{form.ok}</p>{/if}
{#if form?.error}<p class="alert alert-error">{form.error}</p>{/if}

<div class="grid-2" style="gap:18px;align-items:start">
	<div class="card">
		<h2 style="margin-bottom:12px">Details and Assignment</h2>
		{#if !canEdit}<p class="alert alert-info">This report is {r.status}. Only an admin can change it.</p>{/if}
		<form method="POST" action="?/update" use:enhance={keep}><fieldset disabled={!canEdit} style="border:0;margin:0;padding:0;min-width:0">
			<div class="field"><label for="company">Client company</label>
				<select id="company" name="company_id">{#each data.companies as c}<option value={c.id} selected={r.company_id === c.id}>{c.name}</option>{/each}</select>
				{#if r.status === 'published'}<span class="hint">Unpublish first to assign the report to another company.</span>{/if}
			</div>
			<div class="field"><label for="title">Title</label><input id="title" name="title" type="text" required value={r.title} /></div>
			<div class="grid-2">
				<div class="field"><label for="service">Service</label>
					<select id="service" name="service_key">{#each SERVICES as s}<option value={s.key} selected={r.service_key === s.key}>{s.name}</option>{/each}</select>
				</div>
				<div class="field"><label for="date">Inspection date</label><input id="date" name="inspection_date" type="date" value={r.inspection_date ?? ''} /></div>
				<div class="field"><label for="style">Style / order reference</label><input id="style" name="style_ref" type="text" value={r.style_ref ?? ''} /></div>
				<div class="field"><label for="factory">Factory</label><input id="factory" name="factory" type="text" value={r.factory ?? ''} /></div>
			</div>
			<button class="btn btn-primary" type="submit">Save Details</button>
		</fieldset></form>
	</div>

	<div>
		<div class="card">
			<h2 style="margin-bottom:12px">File</h2>
			<dl class="meta">
				<dt>Current file</dt><dd>{r.file_name} · {formatSize(r.file_size)}</dd>
				<dt>Version</dt><dd>{r.version}</dd>
				<dt>Published</dt><dd>{formatDateTime(r.published_at)}</dd>
				<dt>Notified</dt><dd>{data.notified.total} notification{data.notified.total === 1 ? '' : 's'}, {data.notified.read} opened</dd>
			</dl>
			{#if canEdit}<form method="POST" action="?/replace" enctype="multipart/form-data" use:enhance style="margin-top:16px">
				<div class="field"><label for="file">Replace with a new PDF</label><input id="file" name="file" type="file" accept="application/pdf,.pdf" required /></div>
				{#if r.status === 'published'}<div class="field"><label class="check"><input type="checkbox" name="notify" checked /> Tell the client the report was updated</label></div>{/if}
				<button class="btn btn-outline" type="submit">Replace File</button>
			</form>{/if}
		</div>

		{#if !qa}<div class="card">
			<h2 style="margin-bottom:8px;color:var(--danger)">Delete Report</h2>
			<p class="small muted" style="margin-bottom:12px">Deletes the record and all its files permanently. This cannot be undone. Archive instead if you may need it later.</p>
			{#if form?.deleteError}<p class="alert alert-error">{form.deleteError}</p>{/if}
			<form method="POST" action="?/delete" use:enhance class="actions">
				<input name="confirm" type="text" placeholder="Type {r.report_no}" autocomplete="off" style="max-width:240px" />
				<button class="btn btn-danger" type="submit">Delete Permanently</button>
			</form>
		</div>{/if}
	</div>
</div>

<div class="card">
	<h2 style="margin-bottom:12px">History</h2>
	{#each data.history as h}
		<p class="small" style="padding:6px 0;border-bottom:1px solid var(--line)"><span class="mono">{h.action}</span> · {h.actor_email ?? '—'} · {formatDateTime(h.created_at)}</p>
	{:else}<p class="muted small">No history yet.</p>{/each}
</div>
<p style="margin-top:18px"><a href="/reports">← All reports</a></p>
