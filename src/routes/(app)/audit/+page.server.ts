import { requireAdmin } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const p = paging(url, 'page', 20);
	const where = q ? 'WHERE action LIKE ? OR actor_email LIKE ? OR detail LIKE ?' : '';
	const params = q ? [`%${q}%`, `%${q}%`, `%${q}%`] : [];
	const d = db(platform);
	const [count, rows] = await Promise.all([
		one<{ n: number }>(d, `SELECT COUNT(*) AS n FROM audit_log ${where}`, ...params),
		all<{ id: number; actor_email: string | null; action: string; entity: string | null; entity_id: string | null; detail: string | null; ip: string | null; created_at: string }>(d,
			`SELECT id, actor_email, action, entity, entity_id, detail, ip, created_at FROM audit_log ${where} ORDER BY id DESC LIMIT ${p.size} OFFSET ${p.offset}`, ...params)
	]);
	return { rows, q, pageInfo: pageInfo(p, count?.n ?? 0) };
};
