<script lang="ts">
	import { enhance } from '$app/forms';
	import { SERVICES } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const v = $derived(form?.values ?? ({} as Record<string, string | null>));
</script>

<svelte:head><title>Upload Report | MK Admin Portal</title></svelte:head>

<div class="page-head"><div><h1>Upload a Report</h1><p>Save as a draft to check it first, or publish straight away. Publishing notifies every active user of the company.</p></div></div>

<div class="card" style="max-width:860px">
	{#if form?.message}<p class="alert alert-error">{form.message}</p>{/if}
	<form method="POST" enctype="multipart/form-data" use:enhance={() => { busy = true; return async ({ update }) => { await update({ reset: false }); busy = false; }; }}>
		<div class="grid-2">
			<div class="field"><label for="company">Client company</label>
				<select id="company" name="company_id" required>
					<option value="">Choose a company</option>
					{#each data.companies as c}<option value={c.id} selected={(v.company_id ?? data.companyId) === c.id}>{c.name}</option>{/each}
				</select>
			</div>
			<div class="field"><label for="no">Report number</label><input id="no" name="report_no" type="text" required placeholder="e.g. MK-FI-2611-010" value={v.report_no ?? ''} /></div>
		</div>
		<div class="field"><label for="title">Title</label><input id="title" name="title" type="text" required placeholder="e.g. Final Inspection: Men’s Knit Polo" value={v.title ?? ''} /></div>
		<div class="grid-2">
			<div class="field"><label for="service">Service</label>
				<select id="service" name="service_key" required>
					<option value="">Choose a service</option>
					{#each SERVICES as s}<option value={s.key} selected={v.service_key === s.key}>{s.name}</option>{/each}
				</select>
			</div>
			<div class="field"><label for="date">Inspection date</label><input id="date" name="inspection_date" type="date" value={v.inspection_date ?? ''} /></div>
			<div class="field"><label for="style">Style / order reference</label><input id="style" name="style_ref" type="text" value={v.style_ref ?? ''} /></div>
			<div class="field"><label for="factory">Factory</label><input id="factory" name="factory" type="text" value={v.factory ?? ''} /></div>
		</div>
		<div class="field"><label for="file">Report PDF</label><input id="file" name="file" type="file" accept="application/pdf,.pdf" required /><span class="hint">PDF only, up to 50 MB.</span></div>
		{#if data.admin.role === 'qa'}<p class="alert alert-info">The report is saved as a draft. An admin checks and publishes it.</p>{:else}<div class="field"><label class="check"><input type="checkbox" name="publish" checked={form?.publish ?? false} /> Publish now and notify the company's users</label></div>{/if}
		<div class="actions">
			<button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Uploading…' : 'Save Report'}</button>
			<a class="btn btn-outline" href="/admin/reports">Cancel</a>
		</div>
	</form>
</div>
