import { requireClient } from '#lib/server/auth.ts';
import { db } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import { countReports, readFilter, searchReports } from '#lib/server/reports.ts';
import type { PageServerLoad } from './$types';

export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	const user = requireClient(locals, url);
	const d = db(platform);
	const filter = readFilter(url);
	const p = paging(url);
	// Scoped to the user's company and to published reports only.
	const [reports, total] = await Promise.all([
		searchReports(d, filter, user.companyId!, p.size, p.offset),
		countReports(d, filter, user.companyId!)
	]);
	return { reports, filter, pageInfo: pageInfo(p, total) };
};
