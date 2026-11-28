import type { Cookies } from '@sveltejs/kit';
import { redirect, error } from '@sveltejs/kit';
import type { D1Database } from '@cloudflare/workers-types';
import { all, newId, now, one, run } from './db';
import { randomToken, sha256, verifyPassword } from './crypto';

export type Portal = 'client' | 'admin';
export type Role = 'super_admin' | 'admin' | 'qa' | 'client';

// MK staff roles that sign in to the Admin Portal. QA inspectors work for MK:
// they can upload and view reports, but not publish, delete, or manage clients.
export const STAFF_ROLES: Role[] = ['super_admin', 'admin', 'qa'];

export interface SessionUser {
	id: string;
	email: string;
	name: string;
	role: Role;
	companyId: string | null;
	companyName: string | null;
	portal: Portal;
}

// Client and admin sessions use separate cookies, so the two portals stay
// separate even in the same browser.
export const COOKIE: Record<Portal, string> = { client: 'mk_client', admin: 'mk_admin' };
const LIFETIME_MS: Record<Portal, number> = { client: 14 * 24 * 3600e3, admin: 12 * 3600e3 };

export const portalForPath = (path: string): Portal => (path === '/admin' || path.startsWith('/admin/') ? 'admin' : 'client');

export async function createSession(d: D1Database, cookies: Cookies, userId: string, portal: Portal, meta: { ip?: string | null; ua?: string | null; secure: boolean }) {
	const token = randomToken();
	const id = await sha256(token);
	const expires = new Date(Date.now() + LIFETIME_MS[portal]);
	await run(d, 'INSERT INTO sessions (id, user_id, portal, expires_at, created_at, ip, user_agent) VALUES (?, ?, ?, ?, ?, ?, ?)',
		id, userId, portal, expires.toISOString(), now(), meta.ip ?? null, (meta.ua ?? '').slice(0, 300));
	await run(d, 'UPDATE users SET last_login_at = ? WHERE id = ?', now(), userId);
	cookies.set(COOKIE[portal], token, { path: '/', httpOnly: true, sameSite: 'lax', secure: meta.secure, expires });
}

export async function loadSession(d: D1Database, cookies: Cookies, portal: Portal): Promise<{ user: SessionUser; sessionId: string } | null> {
	const token = cookies.get(COOKIE[portal]);
	if (!token) return null;
	const id = await sha256(token);
	const row = await one<{
		user_id: string; expires_at: string; email: string; name: string; role: Role; status: string;
		company_id: string | null; company_name: string | null; company_status: string | null;
	}>(d, `SELECT s.user_id, s.expires_at, u.email, u.name, u.role, u.status, u.company_id,
	              c.name AS company_name, c.status AS company_status
	         FROM sessions s JOIN users u ON u.id = s.user_id
	         LEFT JOIN companies c ON c.id = u.company_id
	        WHERE s.id = ? AND s.portal = ?`, id, portal);
	const valid = row && row.expires_at > now() && row.status === 'active' && roleAllowed(row.role, portal) && (row.role !== 'client' || row.company_status === 'active');
	if (!valid) {
		if (row) await run(d, 'DELETE FROM sessions WHERE id = ?', id);
		cookies.delete(COOKIE[portal], { path: '/' });
		return null;
	}
	return {
		sessionId: id,
		user: { id: row.user_id, email: row.email, name: row.name, role: row.role, companyId: row.company_id, companyName: row.company_name, portal }
	};
}

export async function destroySession(d: D1Database, cookies: Cookies, portal: Portal, sessionId: string | null) {
	if (sessionId) await run(d, 'DELETE FROM sessions WHERE id = ?', sessionId);
	cookies.delete(COOKIE[portal], { path: '/' });
}

export const roleAllowed = (role: Role, portal: Portal) => (portal === 'client' ? role === 'client' : STAFF_ROLES.includes(role));

// ---- sign-in with throttling ----
const MAX_FAILS = 8;
const WINDOW_MS = 15 * 60e3;

export type LoginResult = { ok: true; userId: string } | { ok: false; reason: 'invalid' | 'locked' };

export async function attemptLogin(d: D1Database, email: string, password: string, portal: Portal, ip: string | null): Promise<LoginResult> {
	const since = new Date(Date.now() - WINDOW_MS).toISOString();
	const fails = await one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM login_attempts WHERE email = ? AND created_at > ?', email, since);
	if ((fails?.n ?? 0) >= MAX_FAILS) return { ok: false, reason: 'locked' };

	const user = await one<{ id: string; role: Role; status: string; password_hash: string | null; company_status: string | null }>(d,
		`SELECT u.id, u.role, u.status, u.password_hash, c.status AS company_status
		   FROM users u LEFT JOIN companies c ON c.id = u.company_id WHERE u.email = ?`, email);
	// Always run the hash check so timing does not reveal whether the email exists.
	const passOk = await verifyPassword(password, user?.password_hash ?? 'pbkdf2$100000$AAAAAAAAAAAAAAAAAAAAAA==$AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
	const ok = !!user && passOk && user.status === 'active' && roleAllowed(user.role, portal) && (user.role !== 'client' || user.company_status === 'active');
	if (!ok) {
		await run(d, 'INSERT INTO login_attempts (email, ip, created_at) VALUES (?, ?, ?)', email, ip, now());
		return { ok: false, reason: 'invalid' };
	}
	await run(d, 'DELETE FROM login_attempts WHERE email = ?', email);
	return { ok: true, userId: user.id };
}

// ---- password set / reset tokens ----
export async function createPasswordToken(d: D1Database, userId: string, purpose: 'reset' | 'invite') {
	const token = randomToken();
	const hours = purpose === 'invite' ? 72 : 1;
	await run(d, 'UPDATE password_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL', now(), userId);
	await run(d, 'INSERT INTO password_tokens (id, user_id, purpose, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
		await sha256(token), userId, purpose, new Date(Date.now() + hours * 3600e3).toISOString(), now());
	return token;
}

export async function findPasswordToken(d: D1Database, token: string) {
	return one<{ id: string; user_id: string; purpose: string; email: string; name: string; role: Role }>(d,
		`SELECT t.id, t.user_id, t.purpose, u.email, u.name, u.role FROM password_tokens t JOIN users u ON u.id = t.user_id
		  WHERE t.id = ? AND t.used_at IS NULL AND t.expires_at > ? AND u.status = 'active'`, await sha256(token), now());
}

export async function endAllSessions(d: D1Database, userId: string, exceptId: string | null = null) {
	if (exceptId) await run(d, 'DELETE FROM sessions WHERE user_id = ? AND id <> ?', userId, exceptId);
	else await run(d, 'DELETE FROM sessions WHERE user_id = ?', userId);
}

// ---- guards (server-side access control) ----
export function requireClient(locals: App.Locals, url: URL): SessionUser {
	if (!locals.user || locals.user.portal !== 'client' || !locals.user.companyId) {
		redirect(303, `/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	}
	return locals.user;
}

export function requireAdmin(locals: App.Locals, url: URL, opts: { superOnly?: boolean; allowQa?: boolean } = {}): SessionUser {
	if (!locals.user || locals.user.portal !== 'admin') {
		redirect(303, `/admin/login?next=${encodeURIComponent(url.pathname + url.search)}`);
	}
	if (locals.user.role === 'qa' && !opts.allowQa) error(403, 'QA accounts can upload and view reports only.');
	if (opts.superOnly && locals.user.role !== 'super_admin') error(403, 'Only a super admin can do this.');
	return locals.user;
}

export async function clientUsersOf(d: D1Database, companyId: string) {
	return all<{ id: string; email: string; name: string; notify_email: number }>(d,
		"SELECT id, email, name, notify_email FROM users WHERE company_id = ? AND role = 'client' AND status = 'active'", companyId);
}
