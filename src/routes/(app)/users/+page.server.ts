import { fail } from '@sveltejs/kit';
import { endAllSessions, requireAdmin } from '#lib/server/auth.ts';
import { appOrigin, inviteMessage, inviteUser, sendInvite } from '#lib/server/admin.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, now, one, run } from '#lib/server/db.ts';
import { pageInfo, paging } from '#lib/server/paging.ts';
import { ipOf, isEmail } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url);
	const q = (url.searchParams.get('q') ?? '').trim().slice(0, 100);
	const role = url.searchParams.get('role') ?? '';
	const where: string[] = [];
	const params: unknown[] = [];
	if (q) { where.push('(u.email LIKE ? OR u.name LIKE ? OR c.name LIKE ?)'); params.push(`%${q}%`, `%${q}%`, `%${q}%`); }
	if (role === 'client') where.push("u.role = 'client'");
	if (role === 'staff') where.push("u.role <> 'client'");
	const d = db(platform);
	const p = paging(url);
	const whereSql = where.length ? 'WHERE ' + where.join(' AND ') : '';
	const [count, users, companies] = await Promise.all([
		one<{ n: number }>(d, `SELECT COUNT(*) AS n FROM users u LEFT JOIN companies c ON c.id = u.company_id ${whereSql}`, ...params),
		all<{ id: string; name: string; email: string; role: string; status: string; company_id: string | null; company_name: string | null; last_login_at: string | null; password_hash: string | null }>(d,
			`SELECT u.id, u.name, u.email, u.role, u.status, u.company_id, c.name AS company_name, u.last_login_at, u.password_hash
			   FROM users u LEFT JOIN companies c ON c.id = u.company_id
			  ${whereSql} ORDER BY u.role <> 'client', c.name, u.name LIMIT ${p.size} OFFSET ${p.offset}`, ...params),
		all<{ id: string; name: string }>(d, "SELECT id, name FROM companies WHERE status = 'active' ORDER BY name")
	]);
	return { users: users.map(({ password_hash, ...u }) => ({ ...u, invited: !password_hash })), companies, q, role, pageInfo: pageInfo(p, count?.n ?? 0) };
};

async function target(d: ReturnType<typeof db>, form: FormData) {
	const id = field(form, 'user_id', 60);
	return id ? one<{ id: string; email: string; role: string; status: string }>(d, 'SELECT id, email, role, status FROM users WHERE id = ?', id) : null;
}

export const actions: Actions = {
	create: async ({ locals, url, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const form = await request.formData();
		const name = field(form, 'name', 120);
		const email = field(form, 'email', 200)?.toLowerCase() ?? '';
		const role = field(form, 'role', 20) ?? 'client';
		const companyId = field(form, 'company_id', 60);
		const keep = { cname: name, cemail: email, crole: role, ccompany: companyId };
		if (!name || !isEmail(email)) return fail(400, { createError: 'Enter a name and a valid email address.', ...keep });
		if (!['client', 'qa', 'admin', 'super_admin'].includes(role)) return fail(400, { createError: 'Choose a role.', ...keep });
		if (role !== 'client' && admin.role !== 'super_admin') return fail(403, { createError: 'Only a super admin can create MK staff users.', ...keep });
		if (role === 'client' && !(companyId && (await one(d, "SELECT id FROM companies WHERE id = ? AND status = 'active'", companyId)))) return fail(400, { createError: 'Choose the client company.', ...keep });
		if (await one(d, 'SELECT id FROM users WHERE email = ?', email)) return fail(400, { createError: 'A user with this email address already exists.', ...keep });
		const r = await inviteUser(d, admin, appOrigin(url), { email, name, role: role as 'client' | 'qa' | 'admin' | 'super_admin', companyId: role === 'client' ? companyId : null });
		return { ...inviteMessage(email, r, true), link: r.link };
	},

	toggle: async ({ locals, url, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const u = await target(d, await request.formData());
		if (!u) return fail(404, { error: 'User not found.' });
		if (u.id === admin.id) return fail(400, { error: 'You cannot disable your own account.' });
		if (u.role !== 'client' && admin.role !== 'super_admin') return fail(403, { error: 'Only a super admin can change admin users.' });
		const status = u.status === 'active' ? 'disabled' : 'active';
		await run(d, 'UPDATE users SET status = ?, updated_at = ? WHERE id = ?', status, now(), u.id);
		if (status === 'disabled') await endAllSessions(d, u.id);
		await audit(d, admin, status === 'disabled' ? 'user.disabled' : 'user.enabled', 'user', u.id, { email: u.email }, ipOf(request));
		return { ok: `${u.email} is now ${status}.` };
	},

	invite: async ({ locals, url, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const u = await target(d, await request.formData());
		if (!u) return fail(404, { error: 'User not found.' });
		if (u.status !== 'active') return fail(400, { error: 'Enable the user first.' });
		if (u.role !== 'client' && admin.role !== 'super_admin' && u.id !== admin.id) return fail(403, { error: 'Only a super admin can do this for admin users.' });
		const r = await sendInvite(d, u.id, appOrigin(url));
		await audit(d, admin, 'user.password_link_sent', 'user', u.id, { email: u.email, mail: r.status }, ipOf(request));
		return { ...inviteMessage(u.email, r, false), link: r.link };
	}
};
