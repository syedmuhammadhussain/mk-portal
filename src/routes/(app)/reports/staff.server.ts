import { requireAdmin } from '#lib/server/auth.ts';
import { all, db } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import { countReports, readFilter, searchReports } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	requireAdmin(locals, url, { allowQa: true });
	const d = db(platform);
	const filter = readFilter(url);
	const p = paging(url);
	const [reports, total, companies] = await Promise.all([
		searchReports(d, filter, null, p.size, p.offset),
		countReports(d, filter, null),
		all<{ id: string; name: string }>(d, 'SELECT id, name FROM companies ORDER BY name')
	]);
	return { reports, companies, filter, pageInfo: pageInfo(p, total) };
};
