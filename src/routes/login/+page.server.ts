import { redirect } from '@sveltejs/kit';
import { loginAction } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ locals }) => {
	if (locals.user?.portal === 'client') redirect(303, '/portal');
};

export const actions: Actions = {
	default: (event) => loginAction(event, 'client')
};
