import type { D1Database } from '@cloudflare/workers-types';
import { now, run } from './db';

/** Record an action in the audit log. Never throws: auditing must not break the action itself. */
export async function audit(
	d: D1Database,
	actor: { id: string; email: string } | null,
	action: string,
	entity: string | null = null,
	entityId: string | null = null,
	detail: Record<string, unknown> | null = null,
	ip: string | null = null
) {
	try {
		await run(d, 'INSERT INTO audit_log (actor_id, actor_email, action, entity, entity_id, detail, ip, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
			actor?.id ?? null, actor?.email ?? null, action, entity, entityId, detail ? JSON.stringify(detail) : null, ip, now());
	} catch (e) {
		console.error('audit failed', e);
	}
}
