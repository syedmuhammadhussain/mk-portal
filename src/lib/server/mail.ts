import { newId, now, run } from './db';
import { env, type Env } from './env';

export interface Mail {
	to: string;
	subject: string;
	text: string;
}

/**
 * Store every email in email_outbox and, when RESEND_API_KEY is configured,
 * send it through Resend. Without a key (local development) the outbox is
 * the inbox: reset links and notifications can be read under Notifications & Emails.
 */
export async function sendMail(_platform: unknown, mail: Mail): Promise<boolean> {
	let status: 'stored' | 'sent' | 'failed' = 'stored';
	let err: string | null = null;
	if (env.RESEND_API_KEY) {
		try {
			const res = await fetch('https://api.resend.com/emails', {
				method: 'POST',
				headers: { Authorization: `Bearer ${env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
				body: JSON.stringify({ from: env.MAIL_FROM, to: [mail.to], subject: mail.subject, text: mail.text })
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
	return status !== 'failed';
}

export const signature = (e: Env = env) =>
	`\n\n${e.APP_NAME}\n${e.MK_NOTIFY_EMAIL}\nWhatsApp: ${e.MK_WHATSAPP}\nmktextileservice.com`;
