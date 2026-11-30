import { requireUser } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { serviceName } from '#lib/services.ts';
import type { LayoutServerLoad } from './$types';

// Every page here needs a signed-in user. Each page and action also checks the
// role it needs on the server, so access never depends on this layout or the menu.
export const load: LayoutServerLoad = async ({ locals, url, platform, depends }) => {
	depends('app:notifications');
	const user = requireUser(locals, url);
	const d = db(platform);
	const admin = { name: user.name, email: user.email, role: user.role, companyName: user.companyName };

	if (user.portal === 'client') {
		const [unread, items] = await Promise.all([
			one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM notifications WHERE user_id = ? AND read_at IS NULL', user.id),
			all<{ id: string; title: string; body: string | null; created_at: string; read_at: string | null; report_id: string | null }>(d,
				'SELECT id, title, body, created_at, read_at, report_id FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 6', user.id)
		]);
		return {
			admin, unread: unread?.n ?? 0, newEnquiries: 0,
			bell: {
				count: unread?.n ?? 0, heading: 'Notifications', empty: 'No notifications yet.', allHref: '/notifications', allLabel: 'View all notifications',
				items: items.map((n) => ({ href: n.report_id ? `/reports/${n.report_id}` : '/notifications', title: n.title, sub: n.body, time: n.created_at, unread: !n.read_at }))
			}
		};
	}

	// QA: drafts waiting for publication. Admins: new enquiries.
	if (user.role === 'qa') {
		const [n, items] = await Promise.all([
			one<{ n: number }>(d, "SELECT COUNT(*) AS n FROM reports WHERE status = 'draft'"),
			all<{ id: string; report_no: string; title: string; updated_at: string }>(d,
				"SELECT id, report_no, title, updated_at FROM reports WHERE status = 'draft' ORDER BY updated_at DESC LIMIT 6")
		]);
		return {
			admin, unread: 0, newEnquiries: 0,
			bell: {
				count: n?.n ?? 0, heading: 'Drafts Awaiting Publication', empty: 'No drafts waiting.', allHref: '/reports?status=draft', allLabel: 'View all drafts',
				items: items.map((r) => ({ href: `/reports/${r.id}`, title: r.report_no, sub: r.title, time: r.updated_at, unread: true }))
			}
		};
	}
	const [n, items] = await Promise.all([
		one<{ n: number }>(d, "SELECT COUNT(*) AS n FROM enquiries WHERE status = 'new'"),
		all<{ id: string; reference: string; company_name: string; service_key: string; status: string; created_at: string }>(d,
			'SELECT id, reference, company_name, service_key, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 6')
	]);
	return {
		admin, unread: 0, newEnquiries: n?.n ?? 0,
		bell: {
			count: n?.n ?? 0, heading: 'Enquiries', empty: 'No enquiries yet.', allHref: '/enquiries', allLabel: 'View all enquiries',
			items: items.map((e) => ({ href: `/enquiries/${e.id}`, title: `${e.company_name} · ${e.reference}`, sub: serviceName(e.service_key), time: e.created_at, unread: e.status === 'new' }))
		}
	};
};
