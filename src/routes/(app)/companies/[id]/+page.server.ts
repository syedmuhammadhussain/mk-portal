import { error, fail } from '@sveltejs/kit';
import { endAllSessions, requireAdmin } from '#lib/server/auth.ts';
import { appOrigin, inviteMessage, inviteUser } from '#lib/server/admin.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, now, one, run } from '#lib/server/db.ts';
import { searchReports } from '#lib/server/reports.ts';
import { ipOf, isEmail } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, params, platform }) => {
	requireAdmin(locals, url);
	const d = db(platform);
	const company = await one<{ id: string; name: string; country: string | null; contact_email: string | null; status: string; notes: string | null; created_at: string }>(d,
		'SELECT * FROM companies WHERE id = ?', params.id);
	if (!company) error(404, 'Company not found');
	const [users, reports] = await Promise.all([
		all<{ id: string; name: string; email: string; status: string; last_login_at: string | null; password_hash: string | null }>(d,
			"SELECT id, name, email, status, last_login_at, password_hash FROM users WHERE company_id = ? ORDER BY status, name", params.id),
		searchReports(d, { companyId: params.id }, null, 100)
	]);
	return { crumb: company.name, company, users: users.map(({ password_hash, ...u }) => ({ ...u, invited: !password_hash })), reports };
};

export const actions: Actions = {
	update: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const form = await request.formData();
		const name = field(form, 'name', 160);
		const country = field(form, 'country', 80);
		const contact = field(form, 'contact_email', 200)?.toLowerCase() ?? null;
		const notes = field(form, 'notes', 2000);
		if (!name) return fail(400, { error: 'Enter the company name.' });
		if (contact && !isEmail(contact)) return fail(400, { error: 'The contact email is not valid.' });
		await run(d, 'UPDATE companies SET name = ?, country = ?, contact_email = ?, notes = ?, updated_at = ? WHERE id = ?', name, country, contact, notes, now(), params.id);
		await audit(d, admin, 'company.updated', 'company', params.id, { name }, ipOf(request));
		return { saved: true };
	},

	status: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const status = field(await request.formData(), 'status', 20);
		if (status !== 'active' && status !== 'archived') return fail(400, { error: 'Invalid status.' });
		await run(d, 'UPDATE companies SET status = ?, updated_at = ? WHERE id = ?', status, now(), params.id);
		if (status === 'archived') {
			// Archived companies lose portal access immediately.
			const users = await all<{ id: string }>(d, 'SELECT id FROM users WHERE company_id = ?', params.id);
			for (const u of users) await endAllSessions(d, u.id);
		}
		await audit(d, admin, status === 'archived' ? 'company.archived' : 'company.restored', 'company', params.id, null, ipOf(request));
		return { saved: true };
	},

	addUser: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const form = await request.formData();
		const name = field(form, 'name', 120);
		const email = field(form, 'email', 200)?.toLowerCase() ?? '';
		if (!name || !isEmail(email)) return fail(400, { userError: 'Enter the user’s name and a valid email address.', uname: name, uemail: email });
		if (await one(d, 'SELECT id FROM users WHERE email = ?', email)) return fail(400, { userError: 'A user with this email address already exists.', uname: name, uemail: email });
		const company = await one<{ status: string }>(d, 'SELECT status FROM companies WHERE id = ?', params.id);
		if (company?.status !== 'active') return fail(400, { userError: 'Restore the company before adding users.' });
		const r = await inviteUser(d, admin, appOrigin(url), { email, name, role: 'client', companyId: params.id });
		const m = inviteMessage(email, r, true);
		return { userOk: email, userMsg: m.ok ?? null, userMailError: m.error ?? null, link: r.link };
	}
};
