import { requireAdmin } from '#lib/server/auth.ts';
import { all, db, one } from '#lib/server/db.ts';
import { lastMonths, perMonth } from '#lib/server/stats.ts';
import type { PageServerLoad } from './$types';

export const load = async ({ locals, url, platform }: Parameters<PageServerLoad>[0]) => {
	const user = requireAdmin(locals, url, { allowQa: true });
	const d = db(platform);
	const count = async (sql: string) => (await one<{ n: number }>(d, sql))?.n ?? 0;
	const months = lastMonths(6);

	const [drafts, published, uploads, publishedMonthly, byService, latestReports] = await Promise.all([
		count("SELECT COUNT(*) AS n FROM reports WHERE status = 'draft'"),
		count("SELECT COUNT(*) AS n FROM reports WHERE status = 'published'"),
		perMonth(d, 'reports', 'created_at', months),
		perMonth(d, 'reports', 'published_at', months, 'published_at IS NOT NULL'),
		all<{ service_key: string; n: number }>(d, "SELECT service_key, COUNT(*) AS n FROM reports WHERE status = 'published' GROUP BY service_key ORDER BY n DESC"),
		all<{ id: string; report_no: string; title: string; company_name: string; status: string; updated_at: string }>(d,
			'SELECT r.id, r.report_no, r.title, c.name AS company_name, r.status, r.updated_at FROM reports r JOIN companies c ON c.id = r.company_id ORDER BY r.updated_at DESC LIMIT 6')
	]);
	const reports = { drafts, published, uploads, publishedMonthly, byService, latest: latestReports };

	// QA accounts see report figures only.
	if (user.role === 'qa') return { qa: true as const, months: months.map((m) => m.label), reports };

	const [open, companies, clientUsers, enquiriesMonthly, byStatus, enquiries, activity] = await Promise.all([
		count("SELECT COUNT(*) AS n FROM enquiries WHERE status IN ('new', 'under_review', 'quotation_sent', 'confirmed', 'in_progress')"),
		count("SELECT COUNT(*) AS n FROM companies WHERE status = 'active'"),
		count("SELECT COUNT(*) AS n FROM users WHERE role = 'client' AND status = 'active'"),
		perMonth(d, 'enquiries', 'created_at', months),
		all<{ status: string; n: number }>(d, 'SELECT status, COUNT(*) AS n FROM enquiries GROUP BY status'),
		all<{ id: string; reference: string; company_name: string; country: string; service_key: string; status: string; created_at: string }>(d,
			'SELECT id, reference, company_name, country, service_key, status, created_at FROM enquiries ORDER BY created_at DESC LIMIT 6'),
		all<{ id: number; actor_email: string | null; action: string; created_at: string }>(d,
			'SELECT id, actor_email, action, created_at FROM audit_log ORDER BY id DESC LIMIT 7')
	]);
	return {
		qa: false as const,
		months: months.map((m) => m.label),
		reports,
		stats: { open, companies, clientUsers },
		enquiriesMonthly,
		byStatus: Object.fromEntries(byStatus.map((s) => [s.status, s.n])) as Record<string, number>,
		enquiries,
		activity
	};
};
