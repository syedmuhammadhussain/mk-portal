import { error } from '@sveltejs/kit';
import { db, one } from '#lib/server/db.ts';
import { env } from '#lib/server/env.ts';
import type { RequestHandler } from './$types';

// Enquiry attachments are only for admins and always download (never render inline).
export const GET: RequestHandler = async ({ locals, params }) => {
	if (!locals.user || locals.user.portal !== 'admin') error(401, 'Please sign in.');
	const e = await one<{ attachment_key: string | null; attachment_name: string | null }>(db(), 'SELECT attachment_key, attachment_name FROM enquiries WHERE id = ?', params.id);
	if (!e?.attachment_key) error(404, 'No attachment');
	const obj = await env.REPORTS.get(e.attachment_key);
	if (!obj) error(404, 'File not found');
	return new Response(obj.body as unknown as ReadableStream, {
		headers: {
			'Content-Type': 'application/octet-stream',
			'Content-Disposition': `attachment; filename="${(e.attachment_name ?? 'attachment').replace(/[^\w.\- ]+/g, '_')}"`,
			'Cache-Control': 'private, no-store',
			'X-Content-Type-Options': 'nosniff'
		}
	});
};
