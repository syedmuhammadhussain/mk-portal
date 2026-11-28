import { fail, redirect } from '@sveltejs/kit';
import { endAllSessions, findPasswordToken } from '#lib/server/auth.ts';
import { audit } from '#lib/server/audit.ts';
import { hashPassword, passwordProblem } from '#lib/server/crypto.ts';
import { db, now, run } from '#lib/server/db.ts';
import { ipOf } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ url, platform }) => {
	const token = url.searchParams.get('token') ?? '';
	const t = token ? await findPasswordToken(db(platform), token) : null;
	return { valid: !!t, invite: t?.purpose === 'invite', name: t?.name ?? null, email: t?.email ?? null, token };
};

export const actions: Actions = {
	default: async (event) => {
		const d = db(event.platform);
		const form = await event.request.formData();
		const token = String(form.get('token') ?? '');
		const password = String(form.get('password') ?? '');
		const confirm = String(form.get('confirm') ?? '');
		const t = await findPasswordToken(d, token);
		if (!t) return fail(400, { message: 'This link has expired or has already been used. Ask for a new one.' });
		const problem = passwordProblem(password);
		if (problem) return fail(400, { message: problem });
		if (password !== confirm) return fail(400, { message: 'The two passwords do not match.' });

		await run(d, 'UPDATE users SET password_hash = ?, updated_at = ? WHERE id = ?', await hashPassword(password), now(), t.user_id);
		await run(d, 'UPDATE password_tokens SET used_at = ? WHERE id = ?', now(), t.id);
		await endAllSessions(d, t.user_id);
		await audit(d, { id: t.user_id, email: t.email }, t.purpose === 'invite' ? 'password.set' : 'password.reset', 'user', t.user_id, null, ipOf(event.request));
		redirect(303, (t.role === 'client' ? '/login' : '/admin/login') + '?reset=1');
	}
};
