// Password hashing and tokens with the Web Crypto API (available in Workers).
// PBKDF2-SHA256 with 100,000 iterations (the Workers maximum) and a 16-byte salt.
// Stored format: pbkdf2$<iterations>$<salt b64>$<hash b64>

const ITERATIONS = 100_000;
const enc = new TextEncoder();

const b64 = (buf: ArrayBuffer | Uint8Array) => {
	const bytes = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
	let s = '';
	for (const b of bytes) s += String.fromCharCode(b);
	return btoa(s);
};
const unb64 = (s: string) => new Uint8Array(Array.from(atob(s), (c) => c.charCodeAt(0)));

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
	const key = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveBits']);
	return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations }, key, 256);
}

export async function hashPassword(password: string): Promise<string> {
	const salt = crypto.getRandomValues(new Uint8Array(new ArrayBuffer(16)));
	const hash = await derive(password, salt, ITERATIONS);
	return `pbkdf2$${ITERATIONS}$${b64(salt)}$${b64(hash)}`;
}

export async function verifyPassword(password: string, stored: string | null): Promise<boolean> {
	if (!stored) return false;
	const [scheme, iter, saltB64, hashB64] = stored.split('$');
	if (scheme !== 'pbkdf2' || !iter || !saltB64 || !hashB64) return false;
	const actual = new Uint8Array(await derive(password, unb64(saltB64), Number(iter)));
	const expected = unb64(hashB64);
	if (actual.length !== expected.length) return false;
	let diff = 0;
	for (let i = 0; i < actual.length; i++) diff |= actual[i] ^ expected[i];
	return diff === 0;
}

/** URL-safe random token (32 bytes). */
export function randomToken(): string {
	return b64(crypto.getRandomValues(new Uint8Array(32))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export async function sha256(text: string): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', enc.encode(text));
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Password rule shown to users: at least 10 characters with a letter and a number. */
export function passwordProblem(pw: string): string | null {
	if (pw.length < 10) return 'Use at least 10 characters.';
	if (pw.length > 200) return 'Use at most 200 characters.';
	if (!/[A-Za-z]/.test(pw) || !/\d/.test(pw)) return 'Use at least one letter and one number.';
	return null;
}
