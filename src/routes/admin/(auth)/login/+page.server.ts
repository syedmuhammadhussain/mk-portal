import { redirect } from '@sveltejs/kit';
import { loginAction } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user?.portal === 'admin') redirect(303, '/admin');
};

export const actions: Actions = {
	default: (event) => loginAction(event, 'admin')
};
