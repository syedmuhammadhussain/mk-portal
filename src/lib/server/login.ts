import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { HOME, attemptLogin, createSession, destroySession } from './auth';
import { audit } from './audit';
import { db, field, one } from './db';
import { ipOf, isSecure, safeNext } from './request';

/** Home page if someone is already signed in, else null. */
export const signedInHome = (event: RequestEvent): string | null => (event.locals.user ? HOME : null);

/** One sign-in for clients and MK staff: the role decides what they see. */
export async function loginAction(event: RequestEvent) {
	const d = db(event.platform);
	const form = await event.request.formData();
	const email = (field(form, 'email', 200) ?? '').toLowerCase();
	const password = typeof form.get('password') === 'string' ? (form.get('password') as string) : '';
	if (!email || !password) return fail(400, { email, message: 'Enter your email address and password.' });

	const ip = ipOf(event.request);
	const result = await attemptLogin(d, email, password, ip);
	if (!result.ok) {
		await audit(d, null, 'login_failed', 'user', null, { email }, ip);
		return fail(result.reason === 'locked' ? 429 : 400, {
			email,
			message: result.reason === 'locked'
				? 'Too many attempts. Please wait 15 minutes, or reset your password.'
				: 'The email address or password is not correct.'
		});
	}
	await createSession(d, event.cookies, result.userId, result.portal, { ip, ua: event.request.headers.get('user-agent'), secure: isSecure(event.url) });
	const u = await one<{ email: string }>(d, 'SELECT email FROM users WHERE id = ?', result.userId);
	await audit(d, { id: result.userId, email: u?.email ?? email }, result.portal === 'admin' ? 'admin.login' : 'client.login', 'user', result.userId, null, ip);
	// Pages check the role themselves, so any local ?next= path is safe to follow.
	redirect(303, safeNext(event.url.searchParams.get('next'), HOME, '/'));
}

export async function logoutAction(event: RequestEvent) {
	const d = db(event.platform);
	const u = event.locals.user;
	if (u) await audit(d, u, u.portal === 'admin' ? 'admin.logout' : 'client.logout', 'user', u.id, null, ipOf(event.request));
	await destroySession(d, event.cookies, event.locals.sessionId);
	redirect(303, '/login');
}
