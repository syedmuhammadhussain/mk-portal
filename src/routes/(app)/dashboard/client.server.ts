import { requireClient } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { searchReports } from '#lib/server/reports.ts';
import { lastMonths, perMonth } from '#lib/server/stats.ts';
import type { PageServerLoad } from './$types';

// Everything here is limited to this user's company and to published reports.
export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	const user = requireClient(locals, url);
	const d = db(platform);
	const company = user.companyId!;
	const months = lastMonths(6);
	const [recent, total, factories, monthly, byService] = await Promise.all([
		searchReports(d, {}, company, 5),
		one<{ n: number }>(d, "SELECT COUNT(*) AS n FROM reports WHERE company_id = ? AND status = 'published'", company),
		one<{ n: number }>(d, "SELECT COUNT(DISTINCT factory) AS n FROM reports WHERE company_id = ? AND status = 'published' AND factory IS NOT NULL", company),
		perMonth(d, 'reports', 'published_at', months, "company_id = ? AND status = 'published'", company),
		all<{ service_key: string; n: number }>(d, "SELECT service_key, COUNT(*) AS n FROM reports WHERE company_id = ? AND status = 'published' GROUP BY service_key ORDER BY n DESC", company)
	]);
	return { recent, total: total?.n ?? 0, factories: factories?.n ?? 0, months: months.map((m) => m.label), monthly, byService };
};
