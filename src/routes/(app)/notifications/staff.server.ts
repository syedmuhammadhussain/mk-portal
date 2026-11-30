import { requireAdmin } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import type { PageServerLoad } from './$types';

export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	requireAdmin(locals, url);
	const d = db(platform);
	const np = paging(url, 'np', 10);
	const ep = paging(url, 'ep', 10);
	const [nTotal, eTotal, notifications, emails] = await Promise.all([
		one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM notifications'),
		one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM email_outbox'),
		all<{ id: string; title: string; created_at: string; read_at: string | null; emailed: number; user_email: string; company_name: string | null; report_id: string | null }>(d,
			`SELECT n.id, n.title, n.created_at, n.read_at, n.emailed, u.email AS user_email, c.name AS company_name, n.report_id
			   FROM notifications n JOIN users u ON u.id = n.user_id LEFT JOIN companies c ON c.id = u.company_id
			  ORDER BY n.created_at DESC LIMIT ${np.size} OFFSET ${np.offset}`),
		all<{ id: string; to_email: string; subject: string; body_text: string; status: string; error: string | null; created_at: string }>(d,
			`SELECT id, to_email, subject, body_text, status, error, created_at FROM email_outbox ORDER BY created_at DESC LIMIT ${ep.size} OFFSET ${ep.offset}`)
	]);
	return { notifications, emails, nInfo: pageInfo(np, nTotal?.n ?? 0, 'np'), eInfo: pageInfo(ep, eTotal?.n ?? 0, 'ep') };
};
