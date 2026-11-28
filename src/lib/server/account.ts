import { fail, type RequestEvent } from '@sveltejs/kit';
import { endAllSessions } from './auth';
import { audit } from './audit';
import { hashPassword, passwordProblem, verifyPassword } from './crypto';
import { db, field, now, one, run } from './db';
import { ipOf } from './request';

/** Account settings shared by both portals: name, email notifications, password. */
export async function updateProfile(event: RequestEvent) {
	const user = event.locals.user!;
	const d = db(event.platform);
	const form = await event.request.formData();
	const name = field(form, 'name', 120);
	if (!name) return fail(400, { profileError: 'Enter your name.' });
	const notify = form.get('notify_email') === 'on' ? 1 : 0;
	await run(d, 'UPDATE users SET name = ?, notify_email = ?, updated_at = ? WHERE id = ?', name, notify, now(), user.id);
	await audit(d, user, 'account.updated', 'user', user.id, { notify_email: notify }, ipOf(event.request));
	return { profileOk: true };
}

export async function changePassword(event: RequestEvent) {
	const user = event.locals.user!;
	const d = db(event.platform);
	const form = await event.request.formData();
	const current = String(form.get('current') ?? '');
	const next = String(form.get('password') ?? '');
	const confirm = String(form.get('confirm') ?? '');
	const row = await one<{ password_hash: string }>(d, 'SELECT password_hash FROM users WHERE id = ?', user.id);
	if (!(await verifyPassword(current, row?.password_hash ?? null))) return fail(400, { passwordError: 'Your current password is not correct.' });
	const problem = passwordProblem(next);
	if (problem) return fail(400, { passwordError: problem });
	if (next !== confirm) return fail(400, { passwordError: 'The two new passwords do not match.' });
	await run(d, 'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', await hashPassword(next), now(), user.id);
	await endAllSessions(d, user.id, event.locals.sessionId); // sign out other devices
	await audit(d, user, 'password.changed', 'user', user.id, null, ipOf(event.request));
	return { passwordOk: true };
}
