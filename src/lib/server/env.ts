// Cloudflare bindings and vars from wrangler.jsonc. With adapter-cloudflare v9
// they come from `cloudflare:workers` (emulated locally in `vite dev`).
import { env as cfEnv } from 'cloudflare:workers';
import type { D1Database, R2Bucket } from '@cloudflare/workers-types';

export interface Env {
	DB: D1Database;
	REPORTS: R2Bucket;
	APP_NAME: string;
	APP_URL: string;
	WEBSITE_ORIGINS: string;
	MAIL_FROM: string;
	MK_NOTIFY_EMAIL: string;
	MK_WHATSAPP: string;
	/** Optional secret. When set, emails are sent through Resend; otherwise they are only stored in the outbox. */
	RESEND_API_KEY?: string;
}

export const env = cfEnv as unknown as Env;
