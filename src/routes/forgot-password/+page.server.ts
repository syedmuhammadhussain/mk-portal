import { fail } from '@sveltejs/kit';
import { createPasswordToken } from '#lib/server/auth.ts';
import { audit } from '#lib/server/audit.ts';
import { db, field, one } from '#lib/server/db.ts';
import { sendMail, signature } from '#lib/server/mail.ts';
import { ipOf, isEmail } from '#lib/server/request.ts';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = ({ url }) => ({ admin: url.searchParams.get('portal') === 'admin' });

export const actions: Actions = {
	default: async (event) => {
		const d = db(event.platform);
		const form = await event.request.formData();
		const email = (field(form, 'email', 200) ?? '').toLowerCase();
		if (!isEmail(email)) return fail(400, { email, message: 'Enter a valid email address.' });

		// Same answer whether or not the account exists, so the form cannot be used to find accounts.
		const user = await one<{ id: string; name: string; email: string }>(d, "SELECT id, name, email FROM users WHERE email = ? AND status = 'active'", email);
		if (user) {
			const token = await createPasswordToken(d, user.id, 'reset');
			const link = `${event.url.origin}/reset-password?token=${token}`;
			await sendMail(event.platform, {
				to: user.email,
				subject: 'Reset your MK Textile Service portal password',
				text: `Dear ${user.name},\n\nA password reset was requested for your MK Textile Service portal account.\n\nSet a new password here (the link works for 1 hour):\n${link}\n\nIf you did not ask for this, you can ignore this email.${signature()}`
			});
			await audit(d, { id: user.id, email: user.email }, 'password.reset_requested', 'user', user.id, null, ipOf(event.request));
		}
		return { sent: true, email };
	}
};
