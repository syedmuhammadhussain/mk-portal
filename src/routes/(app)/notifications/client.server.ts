import { requireClient } from '#lib/server/auth.ts';
import { all, db, now, one, run } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import type { Actions, PageServerLoad } from './$types';

export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	const user = requireClient(locals, url);
	const p = paging(url);
	const total = (await one<{ n: number }>(db(platform), 'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ?', user.id))?.n ?? 0;
	const items = await all<{ id: string; title: string; body: string | null; created_at: string; read_at: string | null; report_id: string | null }>(db(platform),
		'SELECT id, title, body, created_at, read_at, report_id FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT ? OFFSET ?', user.id, p.size, p.offset);
	return { items, pageInfo: pageInfo(p, total) };
};

export const actions: Actions = {
	readAll: async ({ locals, url, platform }) => {
		const user = requireClient(locals, url);
		await run(db(platform), 'UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL', now(), user.id);
		return { ok: true };
	}
};
