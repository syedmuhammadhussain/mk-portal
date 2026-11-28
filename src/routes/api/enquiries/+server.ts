import { json } from '@sveltejs/kit';
import { audit } from '#lib/server/audit.ts';
import { sha256 } from '#lib/server/crypto.ts';
import { db, newId, now, one, run } from '#lib/server/db.ts';
import { env } from '#lib/server/env.ts';
import { sendMail, signature } from '#lib/server/mail.ts';
import { ipOf, isEmail } from '#lib/server/request.ts';
import { SERVICE_KEYS, serviceName } from '#lib/services.ts';
import type { RequestHandler } from './$types';

// Public endpoint for the website enquiry form (multipart/form-data).
// Saves the enquiry, gives it a unique reference, emails MK and the customer,
// and blocks accidental duplicates. It never books anything.

const MAX_FILE = 10 * 1024 * 1024;
const ALLOWED_EXT = /\.(pdf|docx?|xlsx?|csv|jpe?g|png|webp|zip)$/i;

const allowedOrigins = () => (env.WEBSITE_ORIGINS ?? '').split(',').map((s) => s.trim()).filter(Boolean);
function cors(request: Request): Record<string, string> {
	const origin = request.headers.get('origin');
	return origin && allowedOrigins().includes(origin)
		? { 'Access-Control-Allow-Origin': origin, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', Vary: 'Origin' }
		: {};
}

export const OPTIONS: RequestHandler = ({ request }) => new Response(null, { status: 204, headers: cors(request) });

const str = (f: FormData, k: string, max: number) => {
	const v = f.get(k);
	return typeof v === 'string' && v.trim() ? v.trim().slice(0, max) : null;
};

function makeReference() {
	const d = new Date();
	const p = (n: number) => String(n).padStart(2, '0');
	const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
	const rnd = crypto.getRandomValues(new Uint8Array(4));
	return `MK-${String(d.getUTCFullYear()).slice(2)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}-${[...rnd].map((b) => chars[b % chars.length]).join('')}`;
}

export const POST: RequestHandler = async ({ request }) => {
	const headers = cors(request);
	const origin = request.headers.get('origin');
	if (origin && !headers['Access-Control-Allow-Origin'] && origin !== new URL(request.url).origin) {
		return json({ ok: false, error: 'Origin not allowed.' }, { status: 403 });
	}
	const reply = (status: number, body: Record<string, unknown>) => json(body, { status, headers });
	const d = db();

	let form: FormData;
	try { form = await request.formData(); } catch { return reply(400, { ok: false, error: 'Invalid form data.' }); }
	if (str(form, '_honey', 100)) return reply(200, { ok: true, reference: null }); // bots

	const e = {
		full_name: str(form, 'full_name', 120),
		company_name: str(form, 'company_name', 160),
		email: str(form, 'email', 200)?.toLowerCase() ?? null,
		country: str(form, 'country', 80),
		service_key: str(form, 'service_key', 40),
		city: str(form, 'city', 120),
		product_type: str(form, 'product_type', 160),
		order_ref: str(form, 'order_ref', 160),
		quantity: str(form, 'quantity', 80),
		preferred_date: str(form, 'preferred_date', 10),
		duration: str(form, 'duration', 80),
		message: str(form, 'message', 5000)
	};
	const missing = (['full_name', 'company_name', 'email', 'country', 'service_key', 'city'] as const).filter((k) => !e[k]);
	if (missing.length) return reply(400, { ok: false, error: 'Please complete the required fields.', fields: missing });
	if (!isEmail(e.email!)) return reply(400, { ok: false, error: 'Please enter a valid email address.', fields: ['email'] });
	if (!SERVICE_KEYS.includes(e.service_key!)) return reply(400, { ok: false, error: 'Please choose a service.', fields: ['service_key'] });
	if (e.preferred_date && !/^\d{4}-\d{2}-\d{2}$/.test(e.preferred_date)) e.preferred_date = null;

	const ip = ipOf(request);
	const hourAgo = new Date(Date.now() - 3600e3).toISOString();
	const recent = await one<{ n: number }>(d, 'SELECT COUNT(*) AS n FROM enquiries WHERE ip = ? AND created_at > ?', ip, hourAgo);
	if (ip && (recent?.n ?? 0) >= 10) return reply(429, { ok: false, error: 'Too many enquiries from this connection. Please email us instead.' });

	// The same enquiry within 10 minutes returns the first reference instead of creating a duplicate.
	const fingerprint = await sha256([e.email, e.service_key, e.city, e.order_ref, e.message].join('|').toLowerCase().replace(/\s+/g, ' '));
	const tenMin = new Date(Date.now() - 10 * 60e3).toISOString();
	const dup = await one<{ reference: string }>(d, 'SELECT reference FROM enquiries WHERE fingerprint = ? AND created_at > ?', fingerprint, tenMin);
	if (dup) return reply(200, { ok: true, reference: dup.reference, duplicate: true });

	const file = form.get('attachment');
	let attachment: File | null = null;
	if (file instanceof File && file.size > 0) {
		if (file.size > MAX_FILE) return reply(400, { ok: false, error: 'The attached file is larger than 10 MB.', fields: ['attachment'] });
		if (!ALLOWED_EXT.test(file.name)) return reply(400, { ok: false, error: 'This file type is not accepted.', fields: ['attachment'] });
		attachment = file;
	}

	const id = newId();
	let reference = makeReference();
	for (let i = 0; i < 5 && (await one(d, 'SELECT id FROM enquiries WHERE reference = ?', reference)); i++) reference = makeReference();
	let attachmentKey: string | null = null;
	if (attachment) {
		attachmentKey = `enquiries/${id}/${attachment.name.replace(/[^\w.\- ]+/g, '_').slice(0, 120)}`;
		await env.REPORTS.put(attachmentKey, await attachment.arrayBuffer());
	}
	const ts = now();
	await run(d, `INSERT INTO enquiries (id, reference, full_name, company_name, email, country, service_key, city, product_type, order_ref, quantity, preferred_date, duration, message, attachment_key, attachment_name, status, fingerprint, ip, created_at, updated_at)
	              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'new', ?, ?, ?, ?)`,
		id, reference, e.full_name, e.company_name, e.email, e.country, e.service_key, e.city, e.product_type, e.order_ref, e.quantity, e.preferred_date, e.duration, e.message,
		attachmentKey, attachment?.name.slice(0, 200) ?? null, fingerprint, ip, ts, ts);
	await audit(d, null, 'enquiry.received', 'enquiry', id, { reference, service: e.service_key }, ip);

	const service = serviceName(e.service_key!);
	const lines = [
		`Reference: ${reference}`, `Service: ${service}`, `Name: ${e.full_name}`, `Company: ${e.company_name}`, `Email: ${e.email}`, `Country: ${e.country}`,
		`Factory / city: ${e.city}`, e.product_type && `Product type: ${e.product_type}`, e.order_ref && `Style / order ref.: ${e.order_ref}`, e.quantity && `Quantity: ${e.quantity}`,
		e.preferred_date && `Preferred date: ${e.preferred_date}`, e.duration && `Expected duration: ${e.duration}`, attachment && `Attachment: ${attachment.name}`,
		e.message && `\nRequirements:\n${e.message}`
	].filter(Boolean).join('\n');
	await sendMail(null, { to: env.MK_NOTIFY_EMAIL, subject: `Enquiry ${reference}: ${service} - ${e.full_name}`, text: `New website enquiry.\n\n${lines}\n\nOpen in the Admin Portal: ${env.APP_URL}/admin/enquiries/${id}` });
	await sendMail(null, {
		to: e.email!,
		subject: `We received your enquiry ${reference} | MK Textile Service`,
		text: `Dear ${e.full_name},\n\nThank you for your enquiry to MK Textile Service.\n\nEnquiry reference: ${reference}\nService required: ${service}\n\nWe will review your requirements and reply with a quotation. This is an acknowledgement only; the inspection is booked after you confirm our quotation.${signature()}`
	});

	return reply(201, { ok: true, reference });
};
