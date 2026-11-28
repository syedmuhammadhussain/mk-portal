import type { D1Database } from '@cloudflare/workers-types';
import { all } from './db';

export interface Month { key: string; label: string }

/** The last `n` calendar months (UTC), oldest first: { key: '2026-11', label: 'Nov' }. */
export function lastMonths(n = 6): Month[] {
	const now = new Date();
	return Array.from({ length: n }, (_, i) => {
		const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - (n - 1 - i), 1));
		return { key: d.toISOString().slice(0, 7), label: d.toLocaleDateString('en-GB', { month: 'short', timeZone: 'UTC' }) };
	});
}

/**
 * Count rows per month. `table`, `column` and `extra` are trusted SQL written
 * in this codebase; values for `extra` are passed in `params`.
 */
export async function perMonth(d: D1Database, table: string, column: string, months: Month[], extra = '', ...params: unknown[]): Promise<number[]> {
	const rows = await all<{ m: string; n: number }>(d,
		`SELECT substr(${column}, 1, 7) AS m, COUNT(*) AS n FROM ${table} WHERE ${column} >= ? ${extra ? 'AND ' + extra : ''} GROUP BY m`,
		months[0].key + '-01', ...params);
	const map = new Map(rows.map((r) => [r.m, r.n]));
	return months.map((m) => map.get(m.key) ?? 0);
}
