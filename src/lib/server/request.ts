/** Client IP as seen by Cloudflare (falls back for local dev). */
export const ipOf = (request: Request) =>
	request.headers.get('cf-connecting-ip') ?? request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ?? null;

export const isSecure = (url: URL) => url.protocol === 'https:';

/** Only allow redirects back into this app after sign-in. */
export function safeNext(next: string | null, fallback: string, prefix: string): string {
	if (!next || !next.startsWith(prefix) || next.startsWith('//')) return fallback;
	return next;
}

export const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;
