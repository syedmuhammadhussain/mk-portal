import { fail, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { all, db } from '#lib/server/db.ts';
import { createReport } from '#lib/server/report-upload.ts';
import { ipOf } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url, { allowQa: true });
	const companies = await all<{ id: string; name: string }>(db(platform), "SELECT id, name FROM companies WHERE status = 'active' ORDER BY name");
	return { companies, companyId: url.searchParams.get('company') ?? '' };
};

export const actions: Actions = {
	default: async ({ locals, url, platform, request }) => {
		const user = requireAdmin(locals, url, { allowQa: true });
		const r = await createReport(db(platform), user, await request.formData(), url, ipOf(request));
		if (!r.ok) return fail(400, { message: r.message, values: r.values, publish: r.publish });
		redirect(303, `/reports/${r.id}?created=1`);
	}
};
