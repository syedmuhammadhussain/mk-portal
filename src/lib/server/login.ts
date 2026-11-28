import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { attemptLogin, createSession, destroySession, type Portal } from './auth';
import { audit } from './audit';
import { db, field, one } from './db';
import { ipOf, isSecure, safeNext } from './request';

/** Shared sign-in action for the client and admin portals. */
export async function loginAction(event: RequestEvent, portal: Portal) {
	const d = db(event.platform);
	const form = await event.request.formData();
	const email = (field(form, 'email', 200) ?? '').toLowerCase();
	const password = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
	if (!email || !password) return fail(400, { email, message: 'Enter your email address and password.' });

	const ip = ipOf(event.request);
	const result = await attemptLogin(d, email, password, portal, ip);
	if (!result.ok) {
		await audit(d, null, portal === 'admin' ? 'admin.login_failed' : 'client.login_failed', 'user', null, { email }, ip);
		return fail(result.reason === 'locked' ? 429 : 400, {
			email,
			message: result.reason === 'locked'
				? 'Too many attempts. Please wait 15 minutes, or reset your password.'
				: 'The email address or password is not correct.'
		});
	}
	await createSession(d, event.cookies, result.userId, portal, { ip, ua: event.request.headers.get('user-agent'), secure: isSecure(event.url) });
	const u = await one<{ email: string }>(d, 'SELECT email FROM users WHERE id = ?', result.userId);
	await audit(d, { id: result.userId, email: u?.email ?? email }, portal === 'admin' ? 'admin.login' : 'client.login', 'user', result.userId, null, ip);
	const home = portal === 'admin' ? '/admin' : '/portal';
	redirect(303, safeNext(event.url.searchParams.get('next'), home, home));
}

export async function logoutAction(event: RequestEvent, portal: Portal) {
	const d = db(event.platform);
	if (event.locals.user) await audit(d, event.locals.user, portal === 'admin' ? 'admin.logout' : 'client.logout', 'user', event.locals.user.id, null, ipOf(event.request));
	await destroySession(d, event.cookies, portal, event.locals.sessionId);
	redirect(303, portal === 'admin' ? '/admin/login' : '/login');
}
