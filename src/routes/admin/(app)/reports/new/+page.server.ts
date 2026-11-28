import { fail, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { appOrigin, notifyReport } from '#lib/server/admin.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, newId, now, one, run } from '#lib/server/db.ts';
import { env } from '#lib/server/env.ts';
import { checkPdf, MAX_REPORT_BYTES } from '#lib/server/files.ts';
import { ipOf } from '#lib/server/request.ts';
import { SERVICE_KEYS } from '#lib/services.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, platform }) => {
	requireAdmin(locals, url, { allowQa: true });
	const companies = await all<{ id: string; name: string }>(db(platform), "SELECT id, name FROM companies WHERE status = 'active' ORDER BY name");
	return { companies, companyId: url.searchParams.get('company') ?? '' };
};

export const actions: Actions = {
	default: async ({ locals, url, platform, request }) => {
		const admin = requireAdmin(locals, url, { allowQa: true });
		const d = db(platform);
		const form = await request.formData();
		const values = {
			company_id: field(form, 'company_id', 60),
			report_no: field(form, 'report_no', 60)?.toUpperCase() ?? null,
			title: field(form, 'title', 200),
			service_key: field(form, 'service_key', 40),
			style_ref: field(form, 'style_ref', 120),
			factory: field(form, 'factory', 160),
			inspection_date: field(form, 'inspection_date', 10)
		};
		// QA uploads are always drafts; an admin publishes them.
		const publish = form.get('publish') === 'on' && admin.role !== 'qa';
		const bad = (message: string) => fail(400, { message, values, publish });
		if (!values.company_id || !(await one(d, "SELECT id FROM companies WHERE id = ? AND status = 'active'", values.company_id))) return bad('Choose the client company.');
		if (!values.report_no || !/^[A-Z0-9][A-Z0-9\-\/]{2,59}$/.test(values.report_no)) return bad('Enter a report number (letters, numbers, - and /).');
		if (!values.title) return bad('Enter a title.');
		if (!values.service_key || !SERVICE_KEYS.includes(values.service_key)) return bad('Choose the service.');
		if (values.inspection_date && !/^\d{4}-\d{2}-\d{2}$/.test(values.inspection_date)) return bad('The inspection date is not valid.');
		if (await one(d, 'SELECT id FROM reports WHERE report_no = ?', values.report_no)) return bad('A report with this number already exists.');
		const file = form.get('file');
		if (!(file instanceof File)) return bad('Choose the PDF file.');
		const problem = await checkPdf(file, MAX_REPORT_BYTES);
		if (problem) return bad(problem);

		const id = newId();
		const key = `reports/${values.company_id}/${id}/v1.pdf`;
		await env.REPORTS.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: 'application/pdf' } });
		const ts = now();
		await run(d, `INSERT INTO reports (id, company_id, report_no, title, service_key, style_ref, factory, inspection_date, status, file_key, file_name, file_size, version, published_at, created_by, created_at, updated_at)
		              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
			id, values.company_id, values.report_no, values.title, values.service_key, values.style_ref, values.factory, values.inspection_date,
			publish ? 'published' : 'draft', key, file.name.slice(0, 200) || `${values.report_no}.pdf`, file.size, publish ? ts : null, admin.id, ts, ts);
		await audit(d, admin, 'report.uploaded', 'report', id, { report_no: values.report_no, company_id: values.company_id, published: publish }, ipOf(request));
		if (publish) {
			const n = await notifyReport(d, id, 'report_published', appOrigin(url));
			await audit(d, admin, 'report.published', 'report', id, { report_no: values.report_no, notified_users: n }, ipOf(request));
		}
		redirect(303, `/admin/reports/${id}?created=1`);
	}
};
