import type { Handle } from '@sveltejs/kit/hooks';
import { loadSession, portalForPath } from '#lib/server/auth.ts';
import { env } from '#lib/server/env.ts';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = null;
	event.locals.sessionId = null;

	const d = env.DB;
	if (d && !event.url.pathname.startsWith('/api/')) {
		const s = await loadSession(d, event.cookies, portalForPath(event.url.pathname));
		if (s) {
			event.locals.user = s.user;
			event.locals.sessionId = s.sessionId;
		}
	}

	const response = await resolve(event);
	response.headers.set('X-Frame-Options', 'SAMEORIGIN');
	response.headers.set('X-Content-Type-Options', 'nosniff');
	response.headers.set('Referrer-Policy', 'same-origin');
	response.headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
	// Pages behind a login must never be cached by the browser or a proxy.
	if (event.locals.user) response.headers.set('Cache-Control', 'private, no-store');
	return response;
};
