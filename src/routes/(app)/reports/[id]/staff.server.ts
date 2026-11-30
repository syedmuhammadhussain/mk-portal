import { error, fail, redirect } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { appOrigin, notifyReport } from '#lib/server/admin.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, now, one, run } from '#lib/server/db.ts';
import { env } from '#lib/server/env.ts';
import { checkPdf, MAX_REPORT_BYTES } from '#lib/server/files.ts';
import type { ReportRow } from '#lib/server/reports.ts';
import { ipOf } from '#lib/server/request.ts';
import { SERVICE_KEYS } from '#lib/services.ts';
import type { Actions, PageServerLoad } from './$types';

async function getReport(d: ReturnType<typeof db>, id: string) {
	const r = await one<ReportRow>(d, 'SELECT r.*, c.name AS company_name FROM reports r JOIN companies c ON c.id = r.company_id WHERE r.id = ?', id);
	if (!r) error(404, 'Report not found');
	return r;
}

export const load = async ({ locals, url, params, platform }: Parameters<PageServerLoad>[0]) => {
	requireAdmin(locals, url, { allowQa: true });
	const d = db(platform);
	const report = await getReport(d, params.id);
	const [companies, history, notified] = await Promise.all([
		all<{ id: string; name: string }>(d, 'SELECT id, name FROM companies ORDER BY name'),
		all<{ action: string; actor_email: string | null; detail: string | null; created_at: string }>(d,
			"SELECT action, actor_email, detail, created_at FROM audit_log WHERE entity = 'report' AND entity_id = ? ORDER BY id DESC LIMIT 40", params.id),
		one<{ n: number; read: number }>(d, 'SELECT COUNT(*) AS n, SUM(CASE WHEN read_at IS NOT NULL THEN 1 ELSE 0 END) AS read FROM notifications WHERE report_id = ?', params.id)
	]);
	return { crumb: report.report_no, report, companies, history, notified: { total: notified?.n ?? 0, read: notified?.read ?? 0 }, created: url.searchParams.has('created') };
};

export const actions: Actions = {
	update: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url, { allowQa: true });
		const d = db(platform);
		const r = await getReport(d, params.id);
		if (admin.role === 'qa' && r.status !== 'draft') return fail(403, { error: 'QA accounts can edit draft reports only.' });
		const form = await request.formData();
		const title = field(form, 'title', 200);
		const service = field(form, 'service_key', 40);
		const style = field(form, 'style_ref', 120);
		const factory = field(form, 'factory', 160);
		const date = field(form, 'inspection_date', 10);
		const companyId = field(form, 'company_id', 60);
		if (!title) return fail(400, { error: 'Enter a title.' });
		if (!service || !SERVICE_KEYS.includes(service)) return fail(400, { error: 'Choose the service.' });
		if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail(400, { error: 'The inspection date is not valid.' });
		if (!companyId || !(await one(d, 'SELECT id FROM companies WHERE id = ?', companyId))) return fail(400, { error: 'Choose the client company.' });
		// Moving a published report to another company could expose it to the wrong client: require a draft first.
		if (companyId !== r.company_id && r.status === 'published') return fail(400, { error: 'Unpublish the report before assigning it to another company.' });
		await run(d, 'UPDATE reports SET title = ?, service_key = ?, style_ref = ?, factory = ?, inspection_date = ?, company_id = ?, updated_at = ? WHERE id = ?',
			title, service, style, factory, date, companyId, now(), r.id);
		await audit(d, admin, companyId !== r.company_id ? 'report.reassigned' : 'report.updated', 'report', r.id,
			{ report_no: r.report_no, ...(companyId !== r.company_id ? { from_company: r.company_id, to_company: companyId } : {}) }, ipOf(request));
		return { ok: 'Details saved.' };
	},

	publish: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const r = await getReport(d, params.id);
		if (r.status === 'published') return { ok: 'Already published.' };
		const company = await one<{ status: string }>(d, 'SELECT status FROM companies WHERE id = ?', r.company_id);
		if (company?.status !== 'active') return fail(400, { error: 'The company is archived. Restore it before publishing.' });
		await run(d, "UPDATE reports SET status = 'published', published_at = ?, updated_at = ? WHERE id = ?", now(), now(), r.id);
		const n = await notifyReport(d, r.id, 'report_published', appOrigin(url));
		await audit(d, admin, 'report.published', 'report', r.id, { report_no: r.report_no, notified_users: n }, ipOf(request));
		return { ok: `Published. ${n} user${n === 1 ? '' : 's'} notified.` };
	},

	unpublish: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const r = await getReport(d, params.id);
		await run(d, "UPDATE reports SET status = 'draft', updated_at = ? WHERE id = ?", now(), r.id);
		await audit(d, admin, 'report.unpublished', 'report', r.id, { report_no: r.report_no }, ipOf(request));
		return { ok: 'The report is a draft again and no longer visible to the client.' };
	},

	archive: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const r = await getReport(d, params.id);
		await run(d, "UPDATE reports SET status = 'archived', updated_at = ? WHERE id = ?", now(), r.id);
		await audit(d, admin, 'report.archived', 'report', r.id, { report_no: r.report_no }, ipOf(request));
		return { ok: 'Archived. The client can no longer see it.' };
	},

	replace: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url, { allowQa: true });
		const d = db(platform);
		const r = await getReport(d, params.id);
		if (admin.role === 'qa' && r.status !== 'draft') return fail(403, { error: 'QA accounts can replace the file of draft reports only.' });
		const form = await request.formData();
		const file = form.get('file');
		if (!(file instanceof File)) return fail(400, { error: 'Choose the new PDF.' });
		const problem = await checkPdf(file, MAX_REPORT_BYTES);
		if (problem) return fail(400, { error: problem });
		const version = r.version + 1;
		const key = `reports/${r.company_id}/${r.id}/v${version}.pdf`;
		await env.REPORTS.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: 'application/pdf' } });
		// Earlier versions stay in storage for the record; only the current one is served.
		await run(d, 'UPDATE reports SET file_key = ?, file_name = ?, file_size = ?, version = ?, updated_at = ? WHERE id = ?',
			key, file.name.slice(0, 200) || `${r.report_no}.pdf`, file.size, version, now(), r.id);
		let n = 0;
		if (r.status === 'published' && form.get('notify') === 'on') n = await notifyReport(d, r.id, 'report_updated', appOrigin(url));
		await audit(d, admin, 'report.replaced', 'report', r.id, { report_no: r.report_no, version, notified_users: n }, ipOf(request));
		return { ok: `File replaced (version ${version}).${n ? ` ${n} user${n === 1 ? '' : 's'} notified.` : ''}` };
	},

	delete: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const r = await getReport(d, params.id);
		const confirmNo = (field(await request.formData(), 'confirm', 60) ?? '').toUpperCase();
		if (confirmNo !== r.report_no.toUpperCase()) return fail(400, { deleteError: `Type ${r.report_no} to confirm deletion.` });
		const listed = await env.REPORTS.list({ prefix: `reports/${r.company_id}/${r.id}/` });
		const keys = new Set([r.file_key, ...listed.objects.map((o) => o.key)]);
		await env.REPORTS.delete([...keys]);
		await run(d, 'DELETE FROM reports WHERE id = ?', r.id);
		await audit(d, admin, 'report.deleted', 'report', r.id, { report_no: r.report_no, company_id: r.company_id, files: keys.size }, ipOf(request));
		redirect(303, '/reports?deleted=1');
	}
};
