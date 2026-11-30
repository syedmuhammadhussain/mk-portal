import { redirect } from '@sveltejs/kit';
import { signedInHome } from '#lib/server/login.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = (event) => {
	redirect(303, signedInHome(event) ?? '/login');
};
