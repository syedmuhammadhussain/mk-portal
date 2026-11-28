import type { D1Database } from '@cloudflare/workers-types';
import { error } from '@sveltejs/kit';
import { env } from './env';

export const now = () => new Date().toISOString();
export const newId = () => crypto.randomUUID();

/** The D1 binding (the argument is accepted for call-site compatibility and ignored). */
export function db(_platform?: unknown): D1Database {
	const d = env.DB;
	if (!d) error(500, 'Database is not available');
	return d;
}

export async function one<T>(d: D1Database, sql: string, ...params: unknown[]): Promise<T | null> {
	return (await d.prepare(sql).bind(...params).first<T>()) ?? null;
}

export async function all<T>(d: D1Database, sql: string, ...params: unknown[]): Promise<T[]> {
	const r = await d.prepare(sql).bind(...params).all<T>();
	return r.results ?? [];
}

export async function run(d: D1Database, sql: string, ...params: unknown[]) {
	return d.prepare(sql).bind(...params).run();
}

/** Trimmed string from a form field, or null when empty. */
export function field(form: FormData, name: string, max = 500): string | null {
	const v = form.get(name);
	if (typeof v !== 'string') return null;
	const t = v.trim();
	return t ? t.slice(0, max) : null;
}
