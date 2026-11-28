import { requireClient } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import type { LayoutServerLoad } from './$types';

// Every page under /portal requires a signed-in client user. Data queries
// below always filter by this user's own id or company on the server.
export const load: LayoutServerLoad = async ({ locals, url, platform, depends }) => {
	depends('app:notifications');
	const user = requireClient(locals, url);
	const d = db(platform);
	const [unread, items] = await Promise.all([
		one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', user.id),
		all<{ id: string; title: string; body: string | null; created_at: string; read_at: string | null; report_id: string | null }>(d,
			'SELECT id, title, body, created_at, read_at, report_id FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 6', user.id)
	]);
	return {
		user: { name: user.name, email: user.email, companyName: user.companyName },
		unread: unread?.n ?? 0,
		bell: {
			count: unread?.n ?? 0, heading: 'Notifications', empty: 'No notifications yet.', allHref: '/portal/notifications', allLabel: 'View all notifications',
			items: items.map((n) => ({ href: n.report_id ? `/portal/reports/${n.report_id}` : '/portal/notifications', title: n.title, sub: n.body, time: n.created_at, unread: !n.read_at }))
		}
	};
};
