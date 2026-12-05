import { newId, now, run } from './db';
import { env, type Env } from './env';

export interface Mail {
	to: string;
	subject: string;
	text: string;
	/** Where replies go. Defaults to MK_NOTIFY_EMAIL, because the From address (no-reply@) has no inbox. */
	replyTo?: string;
}

/** sent: handed to Resend. stored: no RESEND_API_KEY, so only kept in email_outbox. failed: Resend refused or was unreachable. */
export type MailStatus = 'sent' | 'stored' | 'failed';

/**
 * Store every email in email_outbox and, when RESEND_API_KEY is configured,
 * send it through Resend. Without a key (local development) the outbox is
 * the inbox: reset links and notifications can be read under Notifications & Emails.
 * Callers must not treat 'stored' as delivered.
 */
export async function sendMail(_platform: unknown, mail: Mail): Promise<MailStatus> {
	let status: MailStatus = 'stored';
	let err: string | null = null;
	if (env.RESEND_API_KEY) {
		try {
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ from: env.MAIL_FROM, to: [mail.to], reply_to: mail.replyTo || env.MK_NOTIFY_EMAIL, subject: mail.subject, text: mail.text })
			});
			status = res.ok ? 'sent' : 'failed';
			if (!res.ok) err = `HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`;
		} catch (e) {
			status = 'failed';
			err = String(e).slice(0, 300);
		}
	}
	await run(env.DB, 'INSERT INTO email_outbox (id, to_email, subject, body_text, status, error, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
		newId(), mail.to, mail.subject, mail.text, status, err, now());
	if (status === 'failed') console.error('email failed', mail.to, err);
	return status;
}

export const signature = (e: Env = env) =>
	`\n\n${e.APP_NAME}\n${e.MK_NOTIFY_EMAIL}\nWhatsApp: ${e.MK_WHATSAPP}\nmktextileservice.com`;
