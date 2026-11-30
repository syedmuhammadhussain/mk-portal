<script lang="ts">
	import { formatDate, formatDateTime, formatSize, serviceName } from '#lib/services.ts';
	import type { PageProps } from './$types';
	let { data, form }: { data: Extract<PageProps['data'], { view: 'client' }>; form: PageProps['form'] } = $props();
	const r = $derived(data.report);
</script>

<svelte:head><title>{r.report_no} | MK Textile Service</title></svelte:head>

<div class="page-head">
	<div>
		<p class="mono">{r.report_no}</p>
		<h1>{r.title}</h1>
	</div>
	<div class="actions">
		<a class="btn btn-outline" href="/reports/{r.id}/file" target="_blank" rel="noopener">Open PDF</a>
		<a class="btn btn-primary" href="/reports/{r.id}/file?download=1">Download PDF</a>
	</div>
</div>

<div class="card">
	<dl class="meta">
		<dt>Service</dt><dd>{serviceName(r.service_key)}</dd>
		<dt>Style / order</dt><dd>{r.style_ref ?? '—'}</dd>
		<dt>Factory</dt><dd>{r.factory ?? '—'}</dd>
		<dt>Inspection date</dt><dd>{formatDate(r.inspection_date)}</dd>
		<dt>Published</dt><dd>{formatDateTime(r.published_at)}</dd>
		<dt>File</dt><dd>{r.file_name} · {formatSize(r.file_size)}{r.version > 1 ? ` · version ${r.version}` : ''}</dd>
	</dl>
</div>

<div class="card">
	<h2 style="margin-bottom:12px">Preview</h2>
	<iframe class="pdf-frame" src="/reports/{r.id}/file" title="Report {r.report_no}"></iframe>
	<p class="muted small" style="margin-top:8px">If the preview does not show on your device, use Open PDF or Download PDF.</p>
</div>

<p style="margin-top:18px"><a href="/reports">← Back to reports</a></p>
