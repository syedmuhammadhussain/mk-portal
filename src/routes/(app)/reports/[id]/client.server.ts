import { error } from '@sveltejs/kit';
import { requireClient } from '#lib/server/auth.ts';
import { db, now, one, run } from '#lib/server/db.ts';
import type { ReportRow } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load = async ({ locals, url, params, platform, depends }: Parameters<PageServerLoad>[0]) => {
	depends('app:notifications');
	const user = requireClient(locals, url);
	const d = db(platform);
	// Company and status checked in the query itself: another company's report, or a draft, is a 404.
	const report = await one<Omit<ReportRow, 'file_key'>>(d, "SELECT id, company_id, report_no, title, service_key, style_ref, factory, inspection_date, status, file_name, file_size, version, published_at, created_at, updated_at FROM reports WHERE id = ? AND company_id = ? AND status = 'published'", params.id, user.companyId);
	if (!report) error(404, 'Report not found');
	await run(d, 'UPDATE notifications SET read_at = ? WHERE user_id = ? AND report_id = ? AND read_at IS NULL', now(), user.id, report.id);
	return { report, crumb: report.report_no };
};
