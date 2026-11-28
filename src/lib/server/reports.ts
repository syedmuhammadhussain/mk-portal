import type { D1Database } from '@cloudflare/workers-types';
import { all, one } from './db';

export interface ReportRow {
	id: string;
	company_id: string;
	company_name?: string;
	report_no: string;
	title: string;
	service_key: string;
	style_ref: string | null;
	factory: string | null;
	inspection_date: string | null;
	status: string;
	file_key: string;
	file_name: string;
	file_size: number;
	version: number;
	published_at: string | null;
	created_at: string;
	updated_at: string;
}

export interface ReportFilter {
	q?: string | null;
	service?: string | null;
	from?: string | null;
	to?: string | null;
	status?: string | null;
	companyId?: string | null;
}

export function readFilter(url: URL): ReportFilter {
	const g = (k: string) => (url.searchParams.get(k) ?? '').trim().slice(0, 100) || null;
	const date = (k: string) => { const v = g(k); return v && /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : null; };
	return { q: g('q'), service: g('service'), from: date('from'), to: date('to'), status: g('status'), companyId: g('company') };
}

function whereOf(f: ReportFilter, scopeCompanyId: string | null) {
	const where: string[] = [];
	const params: unknown[] = [];
	if (scopeCompanyId) {
		where.push("r.company_id = ? AND r.status = 'published'");
		params.push(scopeCompanyId);
	} else {
		if (f.companyId) { where.push('r.company_id = ?'); params.push(f.companyId); }
		if (f.status) { where.push('r.status = ?'); params.push(f.status); }
	}
	if (f.q) {
		where.push("(r.report_no LIKE ? ESCAPE '!' OR r.title LIKE ? ESCAPE '!' OR r.style_ref LIKE ? ESCAPE '!' OR r.factory LIKE ? ESCAPE '!')");
		const like = `%${f.q.replace(/[%_!]/g, (m) => '!' + m)}%`;
		params.push(like, like, like, like);
	}
	if (f.service) { where.push('r.service_key = ?'); params.push(f.service); }
	if (f.from) { where.push('r.inspection_date >= ?'); params.push(f.from); }
	if (f.to) { where.push('r.inspection_date <= ?'); params.push(f.to); }
	return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', params };
}

/**
 * Search reports. `scopeCompanyId` is the hard access boundary for client
 * users: when set, only that company's PUBLISHED reports can be returned,
 * whatever the filter says.
 */
export async function searchReports(d: D1Database, f: ReportFilter, scopeCompanyId: string | null, limit = 200, offset = 0): Promise<Omit<ReportRow, 'file_key'>[]> {
	const w = whereOf(f, scopeCompanyId);
	return all<Omit<ReportRow, 'file_key'>>(d,
		`SELECT r.id, r.company_id, r.report_no, r.title, r.service_key, r.style_ref, r.factory, r.inspection_date, r.status, r.file_name, r.file_size, r.version, r.published_at, r.created_at, r.updated_at, c.name AS company_name
		   FROM reports r JOIN companies c ON c.id = r.company_id ${w.sql}
		  ORDER BY COALESCE(r.inspection_date, r.created_at) DESC, r.created_at DESC LIMIT ${Math.floor(limit)} OFFSET ${Math.floor(offset)}`, ...w.params);
}

export async function countReports(d: D1Database, f: ReportFilter, scopeCompanyId: string | null): Promise<number> {
	const w = whereOf(f, scopeCompanyId);
	return (await one<{ n: number }>(d, `SELECT COUNT(*) AS n FROM reports r ${w.sql}`, ...w.params))?.n ?? 0;
}
