import type { D1Database } from '@cloudflare/workers-types';
import { appOrigin, notifyReport } from './admin';
import { audit } from './audit';
import type { SessionUser } from './auth';
import { field, newId, now, one, run } from './db';
import { env } from './env';
import { checkPdf, MAX_REPORT_BYTES } from './files';
import { SERVICE_KEYS } from '#lib/services.ts';

export type UploadValues = { company_id: string | null; report_no: string | null; title: string | null; service_key: string | null; style_ref: string | null; factory: string | null; inspection_date: string | null };
export type UploadResult =
	| { ok: true; id: string }
	| { ok: false; message: string; values: UploadValues; publish: boolean; duplicate?: boolean };

/**
 * Validates and saves a new report from the upload form. Used by the upload page
 * and by the offline sync endpoint, so both apply exactly the same rules.
 * QA uploads are always drafts; an admin publishes them.
 */
export async function createReport(d: D1Database, user: SessionUser, form: FormData, url: URL, ip: string | null, via: 'form' | 'offline' = 'form'): Promise<UploadResult> {
	const values: UploadValues = {
		company_id: field(form, 'company_id', 60),
		report_no: field(form, 'report_no', 60)?.toUpperCase() ?? null,
		title: field(form, 'title', 200),
		service_key: field(form, 'service_key', 40),
		style_ref: field(form, 'style_ref', 120),
		factory: field(form, 'factory', 160),
		inspection_date: field(form, 'inspection_date', 10)
	};
	const publish = form.get('publish') === 'on' && user.role !== 'qa';
	const bad = (message: string, duplicate = false): UploadResult => ({ ok: false, message, values, publish, duplicate });

	if (!values.company_id || !(await one(d, "SELECT id FROM companies WHERE id = ? AND status = 'active'", values.company_id))) return bad('Choose the client company.');
	if (!values.report_no || !/^[A-Z0-9][A-Z0-9\-\/]{2,59}$/.test(values.report_no)) return bad('Enter a report number (letters, numbers, - and /).');
	if (!values.title) return bad('Enter a title.');
	if (!values.service_key || !SERVICE_KEYS.includes(values.service_key)) return bad('Choose the service.');
	if (values.inspection_date && !/^\d{4}-\d{2}-\d{2}$/.test(values.inspection_date)) return bad('The inspection date is not valid.');
	if (await one(d, 'SELECT id FROM reports WHERE report_no = ?', values.report_no)) return bad('A report with this number already exists.', true);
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
		publish ? 'published' : 'draft', key, file.name.slice(0, 200) || `${values.report_no}.pdf`, file.size, publish ? ts : null, user.id, ts, ts);
	await audit(d, user, 'report.uploaded', 'report', id, { report_no: values.report_no, company_id: values.company_id, published: publish, via }, ip);
	if (publish) {
		const n = await notifyReport(d, id, 'report_published', appOrigin(url));
		await audit(d, user, 'report.published', 'report', id, { report_no: values.report_no, notified_users: n }, ip);
	}
	return { ok: true, id };
}

export { MAX_REPORT_BYTES };
