import { redirect } from '@sveltejs/kit';
import { logoutAction } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = () => redirect(303, '/portal');

export const actions: Actions = {
	default: (event) => logoutAction(event, 'client')
};
