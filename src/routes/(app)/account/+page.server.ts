import { requireUser } from '#lib/server/auth.ts';
import { changePassword, updateProfile } from '#lib/server/account.ts';
import { db, one } from '#lib/server/db.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	const user = requireUser(locals, url);
	const account = await one<{ name: string; email: string; notify_email: number }>(db(platform), 'SELECT name, email, notify_email FROM users WHERE id = ?', user.id);
	return { account: account!, client: user.portal === 'client' };
};

export const actions: Actions = {
	profile: async (event) => { requireUser(event.locals, event.url); return updateProfile(event); },
	password: async (event) => { requireUser(event.locals, event.url); return changePassword(event); }
};
