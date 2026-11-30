import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

// The Admin Portal moved from /admin/... to the shared addresses (/dashboard, /reports, ...).
export const load: PageServerLoad = ({ params, url }) => redirect(308, '/' + (params.path || 'dashboard') + url.search);
