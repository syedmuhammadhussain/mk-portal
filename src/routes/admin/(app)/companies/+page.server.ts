import { fail, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, newId, now, one, run } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import { ipOf, isEmail } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url);
	const p = paging(url);
	const total = (await one<{ n: number }>(db(platform), 'SELECT COUNT(*) AS n FROM companies'))?.n ?? 0;
	const companies = await all<{ id: string; name: string; country: string | null; status: string; users: number; reports: number; created_at: string }>(db(platform),
		`SELECT c.id, c.name, c.country, c.status, c.created_at,
		        (SELECT COUNT(*) FROM users u WHERE u.company_id = c.id AND u.status = 'active') AS users,
		        (SELECT COUNT(*) FROM reports r WHERE r.company_id = c.id AND r.status = 'published') AS reports
		   FROM companies c ORDER BY c.status, c.name LIMIT ${p.size} OFFSET ${p.offset}`);
	return { pageInfo: pageInfo(p, total), companies, prefill: url.searchParams.get('new') ?? '' };
};

export const actions: Actions = {
	create: async ({ locals, url, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const form = await request.formData();
		const name = field(form, 'name', 160);
		const country = field(form, 'country', 80);
		const contact = field(form, 'contact_email', 200)?.toLowerCase() ?? null;
		if (!name) return fail(400, { error: 'Enter the company name.', name, country, contact });
		if (contact && !isEmail(contact)) return fail(400, { error: 'The contact email is not valid.', name, country, contact });
		const id = newId();
		await run(d, 'INSERT INTO companies (id, name, country, contact_email, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)', id, name, country, contact, 'active', now(), now());
		await audit(d, admin, 'company.created', 'company', id, { name }, ipOf(request));
		redirect(303, `/admin/companies/${id}`);
	}
};
