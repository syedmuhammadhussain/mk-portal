import { json } from '@sveltejs/kit';
import { db, now, one, run } from '#lib/server/db.ts';
import { createReport } from '#lib/server/report-upload.ts';
import { ipOf } from '#lib/server/request.ts';
import type { RequestHandler } from './$types';

/**
 * Receives reports saved offline on a device (PWA upload queue).
 * - Same session cookie and same rules as the upload page (createReport).
 * - X-Upload-Id makes it safe to retry: an upload id that already created a
 *   report returns that report instead of making a second one.
 * - Responses tell the device what to do: 200 done, 401 sign in again,
 *   400/409 fix and resend (kept on the device), 5xx try again later.
 */
export const POST: RequestHandler = async ({ locals, platform, request, url }) => {
	const user = locals.user;
	if (!user) return json({ ok: false, signin: true, message: 'Sign in again to send this report.' }, { status: 401 });
	if (user.portal !== 'admin') return json({ ok: false, message: 'Only MK staff can upload reports.' }, { status: 403 });

	const uploadId = (request.headers.get('x-upload-id') ?? '').trim();
	if (!/^[0-9a-f-]{36}$/i.test(uploadId)) return json({ ok: false, message: 'Missing upload id.' }, { status: 400 });

	const d = db(platform);
	const seen = await one<{ report_id: string }>(d, 'SELECT report_id FROM upload_receipts WHERE id = ?', uploadId);
	if (seen) return json({ ok: true, id: seen.report_id, repeat: true });

	const r = await createReport(d, user, await request.formData(), url, ipOf(request), 'offline');
	if (!r.ok) return json({ ok: false, message: r.message }, { status: r.duplicate ? 409 : 400 });
	await run(d, 'INSERT INTO upload_receipts (id, report_id, user_id, created_at) VALUES (?, ?, ?, ?)', uploadId, r.id, user.id, now());
	return json({ ok: true, id: r.id });
};
