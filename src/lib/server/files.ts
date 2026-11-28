import { env } from './env';
import { error } from '@sveltejs/kit';

/** Stream a PDF from R2. `inline` previews in the browser; otherwise it downloads. */
export async function streamPdf(_platform: unknown, key: string, fileName: string, download: boolean): Promise<Response> {
	const obj = await env.REPORTS.get(key);
	if (!obj) error(404, 'File not found');
	const safe = fileName.replace(/[^\w.\- ]+/g, '_');
	return new Response(obj.body as unknown as ReadableStream, {
		headers: {
			'Content-Type': 'application/pdf',
			'Content-Length': String(obj.size),
			'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${safe}"`,
			'Cache-Control': 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		}
	});
}

/** Accept only real PDFs (checks the %PDF- header, not just the name). */
export async function checkPdf(file: File, maxBytes: number): Promise<string | null> {
	if (!file || file.size === 0) return 'Choose a PDF file.';
	if (file.size > maxBytes) return `The file is larger than ${Math.round(maxBytes / 1024 / 1024)} MB.`;
	const head = new Uint8Array(await file.slice(0, 5).arrayBuffer());
	if (String.fromCharCode(...head) !== '%PDF-') return 'The file is not a PDF.';
	return null;
}

export const MAX_REPORT_BYTES = 50 * 1024 * 1024;
