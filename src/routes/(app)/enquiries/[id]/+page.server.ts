import { error, fail } from '@sveltejs/kit';
import { requireAdmin } from '#lib/server/auth.ts';
import { audit } from '#lib/server/audit.ts';
import { all, db, field, newId, now, one, run } from '#lib/server/db.ts';
import { env } from '#lib/server/env.ts';
import { sendMail, signature } from '#lib/server/mail.ts';
import { ipOf } from '#lib/server/request.ts';
import { ENQUIRY_STATUS_KEYS, enquiryStatusLabel, serviceName } from '#lib/services.ts';
import type { Actions, PageServerLoad } from './$types';

type Enquiry = Record<string, string | null> & { id: string; reference: string; status: string; email: string; full_name: string; service_key: string };

export const load: PageServerLoad = async ({ locals, url, params, platform }) => {
	requireAdmin(locals, url);
	const d = db(platform);
	const enquiry = await one<Enquiry>(d, 'SELECT e.*, c.name AS linked_company FROM enquiries e LEFT JOIN companies c ON c.id = e.company_id WHERE e.id = ?', params.id);
	if (!enquiry) error(404, 'Enquiry not found');
	const [notes, quotes, companies, history] = await Promise.all([
		all<{ id: string; body: string; created_at: string; author: string | null }>(d,
			'SELECT n.id, n.body, n.created_at, u.name AS author FROM enquiry_notes n LEFT JOIN users u ON u.id = n.author_id WHERE n.enquiry_id = ? ORDER BY n.created_at DESC', params.id),
		all<{ id: string; man_days: number | null; amount_usd: number; details: string | null; status: string; created_at: string; sent_at: string | null }>(d,
			'SELECT id, man_days, amount_usd, details, status, created_at, sent_at FROM quotations WHERE enquiry_id = ? ORDER BY created_at DESC', params.id),
		all<{ id: string; name: string }>(d, "SELECT id, name FROM companies WHERE status = 'active' ORDER BY name"),
		all<{ action: string; actor_email: string | null; detail: string | null; created_at: string }>(d,
			"SELECT action, actor_email, detail, created_at FROM audit_log WHERE entity = 'enquiry' AND entity_id = ? ORDER BY id DESC LIMIT 30", params.id)
	]);
	return { crumb: enquiry.reference, enquiry, notes, quotes, companies, history };
};

async function getEnquiry(d: ReturnType<typeof db>, id: string) {
	const e = await one<Enquiry>(d, 'SELECT * FROM enquiries WHERE id = ?', id);
	if (!e) error(404, 'Enquiry not found');
	return e;
}

export const actions: Actions = {
	status: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const e = await getEnquiry(d, params.id);
		const form = await request.formData();
		const status = field(form, 'status', 30) ?? '';
		if (!ENQUIRY_STATUS_KEYS.includes(status)) return fail(400, { statusError: 'Choose a valid status.' });
		if (status === e.status) return { statusOk: true };
		await run(d, 'UPDATE enquiries SET status = ?, updated_at = ? WHERE id = ?', status, now(), e.id);
		await audit(d, admin, 'enquiry.status', 'enquiry', e.id, { from: e.status, to: status }, ipOf(request));
		return { statusOk: true };
	},

	note: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const e = await getEnquiry(d, params.id);
		const body = field(await request.formData(), 'body', 4000);
		if (!body) return fail(400, { noteError: 'Write a note first.' });
		await run(d, 'INSERT INTO enquiry_notes (id, enquiry_id, author_id, body, created_at) VALUES (?, ?, ?, ?, ?)', newId(), e.id, admin.id, body, now());
		await audit(d, admin, 'enquiry.note', 'enquiry', e.id, null, ipOf(request));
		return { noteOk: true };
	},

	link: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const e = await getEnquiry(d, params.id);
		const companyId = field(await request.formData(), 'company_id', 60);
		if (companyId && !(await one(d, 'SELECT id FROM companies WHERE id = ?', companyId))) return fail(400, { linkError: 'Unknown company.' });
		await run(d, 'UPDATE enquiries SET company_id = ?, updated_at = ? WHERE id = ?', companyId, now(), e.id);
		await audit(d, admin, 'enquiry.linked', 'enquiry', e.id, { company_id: companyId }, ipOf(request));
		return { linkOk: true };
	},

	quote: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const e = await getEnquiry(d, params.id);
		const form = await request.formData();
		const amount = Number(field(form, 'amount_usd', 20));
		const manDays = field(form, 'man_days', 10);
		const details = field(form, 'details', 4000);
		if (!Number.isFinite(amount) || amount <= 0) return fail(400, { quoteError: 'Enter the quotation amount in US$.' });
		const days = manDays ? Number(manDays) : null;
		if (days !== null && (!Number.isFinite(days) || days <= 0)) return fail(400, { quoteError: 'Man-days must be a positive number.' });
		const id = newId();
		await run(d, 'INSERT INTO quotations (id, enquiry_id, man_days, amount_usd, details, status, created_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
			id, e.id, days, amount, details, 'draft', admin.id, now());
		await audit(d, admin, 'quotation.created', 'enquiry', e.id, { quotation_id: id, amount_usd: amount, man_days: days }, ipOf(request));
		return { quoteOk: true };
	},

	sendQuote: async ({ locals, url, params, platform, request }) => {
		const admin = requireAdmin(locals, url);
		const d = db(platform);
		const e = await getEnquiry(d, params.id);
		const qid = field(await request.formData(), 'quotation_id', 60);
		const q = await one<{ id: string; man_days: number | null; amount_usd: number; details: string | null; status: string }>(d,
			'SELECT id, man_days, amount_usd, details, status FROM quotations WHERE id = ? AND enquiry_id = ?', qid, e.id);
		if (!q) return fail(404, { quoteError: 'Quotation not found.' });
		const status = await sendMail(platform, {
			to: e.email,
			subject: `Quotation for enquiry ${e.reference} | MK Textile Service`,
			text: `Dear ${e.full_name},\n\nThank you for your enquiry ${e.reference} (${serviceName(e.service_key)}).\n\nQuotation: US$${q.amount_usd.toFixed(2)}${q.man_days ? ` for ${q.man_days} man-day${q.man_days === 1 ? '' : 's'}` : ''}\n${q.details ? `\n${q.details}\n` : ''}\nStandard rates apply to services conducted within Karachi. For cities apart from Karachi, charges may vary.\n\nPlease reply to confirm. The inspection is booked once you have confirmed this quotation.${signature(env)}`
		});
		// Locally the outbox is the inbox, so 'stored' counts as sent there.
		const local = url.hostname === 'localhost' || url.hostname === '127.0.0.1';
		if (status === 'failed' || (status === 'stored' && !local)) return fail(502, { quoteError: status === 'stored' ? 'Email sending is not set up yet (no Resend key), so the quotation was not sent. It is saved under Notifications & Emails.' : 'The email could not be sent. Check the email settings and try again.' });
		await run(d, "UPDATE quotations SET status = 'sent', sent_at = ? WHERE id = ?", now(), q.id);
		if (['new', 'under_review'].includes(e.status)) await run(d, "UPDATE enquiries SET status = 'quotation_sent', updated_at = ? WHERE id = ?", now(), e.id);
		await audit(d, admin, 'quotation.sent', 'enquiry', e.id, { quotation_id: q.id, to: e.email, status: enquiryStatusLabel('quotation_sent') }, ipOf(request));
		return { quoteOk: true, quoteSent: true };
	}
};
