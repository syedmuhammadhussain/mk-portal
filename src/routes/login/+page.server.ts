import { redirect } from '@sveltejs/kit';
import { loginAction, signedInHome } from '#lib/server/login.ts';
import type { Actions, PageServerLoad } from './$types';

// One sign-in page for clients and MK staff.
export const load: PageServerLoad = (event) => {
	const home = signedInHome(event);
	if (home) redirect(303, home);
};

export const actions: Actions = {
	default: (event) => loginAction(event)
};
