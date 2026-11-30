import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The Client Portal moved from /portal/... to /dashboard, /reports, /notifications and /account.
export const load: PageServerLoad = ({ params, url }) => redirect(308, (params.path ? '/' + params.path : '/dashboard') + url.search);
