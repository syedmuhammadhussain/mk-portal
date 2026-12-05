import type { D1Database } from '@cloudflare/workers-types';
import { clientUsersOf, createPasswordToken, type SessionUser } from './auth';
import { audit } from './audit';
import { newId, now, one, run } from './db';
import { env } from './env';
import { sendMail, signature, type MailStatus } from './mail';
import { serviceName } from '../services';

/** Publish (or re-announce) a report: notify every active user of the company in the portal and by email. */
export async function notifyReport(d: D1Database, reportId: string, kind: 'report_published' | 'report_updated', origin: string) {
	const r = await one<{ id: string; company_id: string; report_no: string; title: string; service_key: string }>(d,
		'SELECT id, company_id, report_no, title, service_key FROM reports WHERE id = ?', reportId);
	if (!r) return 0;
	const users = await clientUsersOf(d, r.company_id);
	const title = kind === 'report_published' ? `New report published: ${r.report_no}` : `Report updated: ${r.report_no}`;
	for (const u of users) {
		await run(d, 'INSERT INTO notifications (id, user_id, report_id, kind, title, body, emailed, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
			newId(), u.id, r.id, kind, title, r.title, u.notify_email, now());
		if (u.notify_email) {
			await sendMail(null, {
				to: u.email,
				subject: `${title} | MK Textile Service`,
				text: `Dear ${u.name},\n\n${kind === 'report_published' ? 'A new inspection report has been published' : 'An inspection report has been updated'} in your MK Textile Service Client Portal.\n\nReport: ${r.report_no}\n${r.title}\nService: ${serviceName(r.service_key)}\n\nView it here: ${origin}/reports/${r.id}\n\nYou can turn these emails off under Account in the portal.${signature()}`
			});
		}
	}
	return users.length;
}

/** Create a user and email an invitation link to set the password. */
export async function inviteUser(d: D1Database, actor: SessionUser, origin: string, data: { email: string; name: string; role: 'client' | 'admin' | 'qa' | 'super_admin'; companyId: string | null }) {
	const id = newId();
	await run(d, 'INSERT INTO users (id, company_id, email, name, role, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
		id, data.role === 'client' ? data.companyId : null, data.email, data.name, data.role, 'active', now(), now());
	const mail = await sendInvite(d, id, origin);
	await audit(d, actor, 'user.created', 'user', id, { email: data.email, role: data.role, company_id: data.companyId });
	return { id, ...mail };
}

export interface InviteResult {
	status: MailStatus;
	/** The set-password link. Only returned to the admin when the email did not go out, so they can send it themselves. */
	link: string | null;
	hours: number;
}

/** Flash text for the admin after an invite or password link, honest about whether the email went out. */
export function inviteMessage(email: string, r: InviteResult, created: boolean): { ok?: string; error?: string } {
	const lead = created ? 'User created. ' : '';
	if (r.status === 'sent') return { ok: `${lead}${created ? 'An invitation' : 'A password link'} was emailed to ${email}.` };
	if (r.status === 'stored') return { ok: `${lead}Email sending is not set up yet, so nothing was emailed to ${email}. Copy the link below and send it to them yourself. It works for ${r.hours === 1 ? "1 hour" : `${r.hours} hours`}.` };
	return { error: `${lead}The email to ${email} could not be sent (details under Notifications & Emails). Copy the link below and send it to them yourself. It works for ${r.hours === 1 ? "1 hour" : `${r.hours} hours`}.` };
}

export async function sendInvite(d: D1Database, userId: string, origin: string): Promise<InviteResult> {
	const u = await one<{ email: string; name: string; role: string; password_hash: string | null }>(d, 'SELECT email, name, role, password_hash FROM users WHERE id = ?', userId);
	if (!u) return { status: 'failed', link: null, hours: 0 };
	const first = !u.password_hash;
	const hours = first ? 72 : 1;
	const token = await createPasswordToken(d, userId, first ? 'invite' : 'reset');
	const link = `${origin}/reset-password?token=${token}`;
	const portal = u.role === 'client' ? 'Client Portal' : 'Admin Portal';
	const status = await sendMail(null, {
		to: u.email,
		subject: first ? `Your MK Textile Service ${portal} account` : `Set a new password for the MK Textile Service ${portal}`,
		text: `Dear ${u.name},\n\n${first ? `An account has been created for you in the MK Textile Service ${portal}.` : `MK Textile Service has sent you a link to set a new password for the ${portal}.`}\n\nSet your password here (the link works for ${first ? '72 hours' : '1 hour'}):\n${link}\n\nSign in afterwards at ${origin}/login with ${u.email}.${signature()}`
	});
	return { status, link: status === 'sent' ? null : link, hours };
}

export const appOrigin = (url: URL) => (url.hostname === 'localhost' || url.hostname === '127.0.0.1' ? url.origin : env.APP_URL || url.origin);
