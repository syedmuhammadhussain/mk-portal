<script lang="ts">
	import { onMount } from 'svelte';
	import { enhance } from '$app/forms';
	import type { SubmitFunction } from '$app/forms';
	import Icon from '#lib/components/Icon.svelte';
	import PageHeader from '#lib/components/PageHeader.svelte';
	import { CHANNEL, SYNC_TAG, addUpload, clearFinished, listUploads, removeUpload, retryUpload, syncUploads, type QueuedUpload } from '#lib/offline/queue.ts';
	import { SERVICES, formatSize } from '#lib/services.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let busy = $state(false);
	const v = $derived(form?.values ?? ({} as Record<string, string | null>));

	// ---- offline queue ----
	let online = $state(true);
	let queue = $state<QueuedUpload[]>([]);
	let note = $state<{ ok: boolean; text: string } | null>(null);
	let syncing = $state(false);
	const waiting = $derived(queue.filter((u) => u.status !== 'done').length);
	const companyName = (id: string) => data.companies.find((c) => c.id === id)?.name ?? '';

	async function refresh() { queue = await listUploads(); }
	async function sync() {
		if (!navigator.onLine || syncing) return;
		syncing = true;
		try { await syncUploads(); } finally { syncing = false; await refresh(); }
	}
	async function askBackgroundSync() {
		const reg = await navigator.serviceWorker?.ready;
		try { await (reg as ServiceWorkerRegistration & { sync?: { register(t: string): Promise<void> } })?.sync?.register(SYNC_TAG); } catch { /* Safari: page sends on reconnect */ }
	}

	onMount(() => {
		online = navigator.onLine;
		navigator.storage?.persist?.(); // keep saved reports even when the device is low on space
		refresh().then(sync);
		const up = () => { online = true; sync(); };
		const down = () => (online = false);
		addEventListener('online', up);
		addEventListener('offline', down);
		let ch: BroadcastChannel | undefined;
		try { ch = new BroadcastChannel(CHANNEL); ch.onmessage = refresh; } catch { /* old browsers */ }
		return () => { removeEventListener('online', up); removeEventListener('offline', down); ch?.close(); };
	});

	const PDF_MAX = 50 * 1024 * 1024;
	function checkLocally(fd: FormData): string | null {
		const file = fd.get('file');
		if (!(file instanceof File) || !file.size) return 'Choose the PDF file.';
		if (!/\.pdf$/i.test(file.name) && file.type !== 'application/pdf') return 'The file must be a PDF.';
		if (file.size > PDF_MAX) return 'The PDF is larger than 50 MB.';
		const no = String(fd.get('report_no') ?? '').trim().toUpperCase();
		if (!/^[A-Z0-9][A-Z0-9\-\/]{2,59}$/.test(no)) return 'Enter a report number (letters, numbers, - and /).';
		if (queue.some((u) => u.status !== 'done' && u.fields.report_no === no)) return 'This report number is already waiting to be sent.';
		return null;
	}

	async function saveOffline(formEl: HTMLFormElement, fd: FormData) {
		const problem = checkLocally(fd);
		if (problem) { note = { ok: false, text: problem }; return; }
		const fields: Record<string, string> = {};
		for (const [k, val] of fd) if (typeof val === 'string' && val.trim()) fields[k] = k === 'report_no' ? val.trim().toUpperCase() : val.trim();
		await addUpload(fields, fd.get('file') as File);
		formEl.reset();
		note = { ok: true, text: `Saved on this device: ${fields.report_no}. It will be sent automatically when you are online.` };
		await refresh();
		askBackgroundSync();
		scrollTo({ top: 0, behavior: 'smooth' });
	}

	// Online: normal upload. Offline, or the connection drops: keep it on the device.
	const submit: SubmitFunction = ({ formData, formElement, cancel }) => {
		note = null;
		if (!navigator.onLine) { cancel(); saveOffline(formElement, formData); return; }
		busy = true;
		return async ({ result, update }) => {
			busy = false;
			if (result.type === 'error' && !navigator.onLine) { await saveOffline(formElement, formData); return; }
			await update({ reset: false });
		};
	};

	const statusText: Record<string, string> = { pending: 'Waiting', uploading: 'Sending…', done: 'Sent', failed: 'Needs attention', signin: 'Sign in needed' };
</script>

<svelte:head><title>Upload Report | MK Textile Service</title></svelte:head>

<PageHeader icon="upload" title="Upload a Report" description="Works offline too: without a connection the report is saved on this device and sent automatically when you are back online.">
	{#snippet actions()}
		<span class="net {online ? 'net-on' : 'net-off'}"><span class="net-dot"></span>{online ? 'Online' : 'Offline'}</span>
	{/snippet}
</PageHeader>

{#if note}<div class="flash {note.ok ? 'flash-ok' : 'flash-error'}" role="status"><Icon name={note.ok ? 'check' : 'ban'} size={18} /><span>{note.text}</span><button type="button" aria-label="Dismiss" onclick={() => (note = null)}><Icon name="close" size={16} /></button></div>{/if}

{#if queue.length}
	<section class="card oq">
		<div class="card-head">
			<div><h2>Saved on this device{#if waiting}<span class="dt-count">{waiting}</span>{/if}</h2><p class="muted small">{waiting ? 'These reports are sent automatically when there is a connection.' : 'All saved reports have been sent.'}</p></div>
			<div class="actions">
				{#if waiting}<button class="btn btn-primary btn-sm" type="button" disabled={!online || syncing} onclick={sync}><Icon name="upload" size={15} /> {syncing ? 'Sending…' : 'Send Now'}</button>{/if}
				{#if queue.some((u) => u.status === 'done')}<button class="btn btn-outline btn-sm" type="button" onclick={async () => { await clearFinished(); await refresh(); }}>Clear Sent</button>{/if}
			</div>
		</div>
		<ul class="oq-list">
			{#each queue as u (u.id)}
				<li class="oq-item oq-{u.status}">
					<span class="oq-icon"><Icon name={u.status === 'done' ? 'check' : u.status === 'failed' || u.status === 'signin' ? 'ban' : 'clock'} size={18} /></span>
					<span class="oq-main">
						<b class="mono">{u.fields.report_no}</b>
						<small>{u.fields.title} · {companyName(u.fields.company_id)} · {formatSize(u.file.size)}</small>
						{#if u.message}<small class="oq-msg">{u.message}</small>{/if}
					</span>
					<span class="oq-side">
						<span class="badge badge-oq-{u.status}">{statusText[u.status]}</span>
						{#if u.status === 'done' && u.reportId}<a class="btn btn-quiet btn-sm" href="/reports/{u.reportId}">Open</a>{/if}
						{#if u.status === 'failed'}<button class="btn btn-quiet btn-sm" type="button" onclick={async () => { await retryUpload(u.id); await sync(); }}>Retry</button>{/if}
						{#if u.status === 'signin'}<a class="btn btn-quiet btn-sm" href="/login?next=/reports/new">Sign In</a>{/if}
						{#if u.status !== 'uploading' && u.status !== 'done'}<button class="btn btn-quiet-danger btn-sm" type="button" onclick={async () => { if (confirm(`Remove ${u.fields.report_no} from this device? It has not been sent.`)) { await removeUpload(u.id); await refresh(); } }}>Remove</button>{/if}
					</span>
				</li>
			{/each}
		</ul>
	</section>
{/if}

<div class="card" style="max-width:860px">
	{#if form?.message}<p class="alert alert-error">{form.message}</p>{/if}
	<form method="POST" enctype="multipart/form-data" use:enhance={submit}>
		<div class="grid-2">
			<div class="field"><label for="company">Client Company</label>
				<select id="company" name="company_id" required>
					<option value="">Choose a company</option>
					{#each data.companies as c}<option value={c.id} selected={(v.company_id ?? data.companyId) === c.id}>{c.name}</option>{/each}
				</select>
			</div>
			<div class="field"><label for="no">Report Number</label><input id="no" name="report_no" type="text" required placeholder="e.g. MK-FI-2611-010" value={v.report_no ?? ''} /></div>
		</div>
		<div class="field"><label for="title">Title</label><input id="title" name="title" type="text" required placeholder="e.g. Final Inspection: Men’s Knit Polo" value={v.title ?? ''} /></div>
		<div class="grid-2">
			<div class="field"><label for="service">Service</label>
				<select id="service" name="service_key" required>
					<option value="">Choose a service</option>
					{#each SERVICES as s}<option value={s.key} selected={v.service_key === s.key}>{s.name}</option>{/each}
				</select>
			</div>
			<div class="field"><label for="date">Inspection Date</label><input id="date" name="inspection_date" type="date" value={v.inspection_date ?? ''} /></div>
			<div class="field"><label for="style">Style / Order Reference</label><input id="style" name="style_ref" type="text" value={v.style_ref ?? ''} /></div>
			<div class="field"><label for="factory">Factory</label><input id="factory" name="factory" type="text" value={v.factory ?? ''} /></div>
		</div>
		<div class="field"><label for="file">Report PDF</label><input id="file" name="file" type="file" accept="application/pdf,.pdf" required /><span class="hint">PDF only, up to 50 MB.</span></div>
		{#if data.admin.role === 'qa'}<p class="alert alert-info">The report is saved as a draft. An admin checks and publishes it.</p>{:else}<div class="field"><label class="check"><input type="checkbox" name="publish" checked={form?.publish ?? false} /> Publish now and notify the company's users</label></div>{/if}
		<div class="actions">
			<button class="btn btn-primary" type="submit" disabled={busy}>{busy ? 'Uploading…' : online ? 'Save Report' : 'Save on This Device'}</button>
			<a class="btn btn-outline" href="/reports">Cancel</a>
		</div>
	</form>
</div>
