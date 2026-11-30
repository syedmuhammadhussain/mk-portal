import { error } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { db, one } from '#lib/server/db.ts';
import { streamPdf } from '#lib/server/files.ts';
import { ipOf } from '#lib/server/request.ts';
import type { RequestHandler } from './$types';

// PDF preview / download. MK staff: any report, drafts included.
// Clients: only their own company's published reports. Decided here on the server.
export const GET: RequestHandler = async ({ locals, params, url, platform, request }) => {
	const user = locals.user;
	if (!user) error(401, 'Please sign in.');
	const d = db(platform);
	const download = url.searchParams.has('download');
	if (user.portal === 'admin') {
		const r = await one<{ file_key: string; file_name: string }>(d, 'SELECT file_key, file_name FROM reports WHERE id = ?', params.id);
		if (!r) error(404, 'Report not found');
		return streamPdf(platform, r.file_key, r.file_name, download);
	}
	if (!user.companyId) error(401, 'Please sign in.');
	const r = await one<{ id: string; report_no: string; file_key: string; file_name: string }>(d,
		"SELECT id, report_no, file_key, file_name FROM reports WHERE id = ? AND company_id = ? AND status = 'published'", params.id, user.companyId);
	if (!r) error(404, 'Report not found');
	if (download) await audit(d, user, 'report.download', 'report', r.id, { report_no: r.report_no }, ipOf(request));
	return streamPdf(platform, r.file_key, r.file_name, download);
};
