import { error } from '@sveltejs/kit';
import { db, one } from '#lib/server/db.ts';
import { streamPdf } from '#lib/server/files.ts';
import type { RequestHandler } from './$types';

// Admin preview of any report, including drafts.
export const GET: RequestHandler = async ({ locals, params, url }) => {
	if (!locals.user || locals.user.portal !== 'admin') error(401, 'Please sign in.');
	const r = await one<{ file_key: string; file_name: string }>(db(), 'SELECT file_key, file_name FROM reports WHERE id = ?', params.id);
	if (!r) error(404, 'Report not found');
	return streamPdf(null, r.file_key, r.file_name, url.searchParams.has('download'));
};
