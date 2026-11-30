import { requireAdmin } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import { ENQUIRY_STATUS_KEYS } from '#lib/services.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url);
	const status = url.searchParams.get('status') ?? '';
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const where: string[] = [];
	const params: unknown[] = [];
	if (ENQUIRY_STATUS_KEYS.includes(status)) { where.push('status = ?'); params.push(status); }
	if (q) {
		where.push('(reference LIKE ? OR company_name LIKE ? OR full_name LIKE ? OR email LIKE ? OR order_ref LIKE ?)');
		for (let i = 0; i < 5; i++) params.push(`%${q}%`);
	}
	const p = paging(url);
	const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
	const d = db(platform);
	const [count, enquiries] = await Promise.all([
		one<{ n: number }>(d, `SELECT COUNT(*) AS n FROM enquiries ${whereSql}`, ...params),
		all<{ id: string; reference: string; full_name: string; company_name: string; country: string; service_key: string; city: string; status: string; created_at: string }>(d,
			`SELECT id, reference, full_name, company_name, country, service_key, city, status, created_at FROM enquiries
			 ${whereSql} ORDER BY created_at DESC LIMIT ${p.size} OFFSET ${p.offset}`, ...params)
	]);
	return { enquiries, status, q, pageInfo: pageInfo(p, count?.n ?? 0) };
};
