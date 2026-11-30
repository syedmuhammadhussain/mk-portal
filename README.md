# MK Textile Service — Client Portal and Admin Portal

Phase B of the MK Textile Service project. The public website lives in `../mk-textile` (static, Vercel).

- **One app, one sign-in:** everyone signs in at `/login` and lands on `/dashboard`. Shared pages (`/dashboard`, `/reports`, `/reports/<id>`, `/notifications`, `/account`) show the view for the user's role; MK staff pages (`/enquiries`, `/companies`, `/users`, `/audit`, `/reports/new`) return 404 to clients. Every page checks the role on the server. Old `/admin/...` and `/portal/...` addresses redirect.
- **Client view:** each client user sees only their own company's published reports.
  - Search by report number, style, factory, service and date.
  - PDF preview and download.
  - Notifications.
  - Account and password settings.
- **MK staff view:** MK staff only. Not linked from the public site.
  - **Enquiries:** statuses, internal notes and quotations.
  - **Client companies and users**, with invitations and password links.
  - **Reports:** upload, publish, replace, archive and delete.
  - **Notifications and emails.**
  - **Audit log.**
- **Enquiry API** (`POST /api/enquiries`) for the website form.
  - Saves the enquiry and gives it a unique reference.
  - Emails MK and sends the customer an acknowledgement.
  - Blocks duplicate submissions.

## Stack

SvelteKit 3 (Svelte 5), `@sveltejs/adapter-cloudflare` v9, Cloudflare Workers, D1 (SQLite) and R2 (files).

| Concern | How it works |
|---|---|
| Bindings | Read from `cloudflare:workers` in `src/lib/server/env.ts`. In `npm run dev`, D1 and R2 are emulated on this machine in `.wrangler/state`. |
| Passwords | PBKDF2-SHA256, 100,000 iterations. |
| Sessions | Random token in an httpOnly cookie, stored only as a SHA-256 hash. Client and admin sessions use separate cookies. |
| Access control | Server-side in every load, action and file endpoint (`requireClient` / `requireAdmin`, with company-scoped SQL). |

## Local development

```bash
npm install
npm run db:migrate      # create the tables in the local database
npm run db:seed         # dummy companies, users, reports (PDFs) and enquiries
npm run dev             # http://localhost:5173
```

The test accounts are listed at the top of `scripts/seed.mjs`. They work locally only.

No email service is configured locally. Emails are stored in the `email_outbox` table and shown under **Admin → Notifications & Emails**. Password links and invitations can be opened from there.

Roles: **Super Admin** and **Admin** manage everything in the Admin Portal. **QA Inspector** (MK staff) signs in to the Admin Portal and can upload reports (always as drafts), view reports, and edit or replace drafts. Publishing, archiving, deleting, enquiries, companies, users and the audit log stay with admins, and the server enforces this.

Querying the local database:

```bash
npx wrangler d1 execute mk-portal-local --local --command "SELECT reference, status FROM enquiries ORDER BY created_at DESC LIMIT 10"
```

The file itself is `.wrangler/state/v3/d1/miniflare-D1DatabaseObject/<hash>.sqlite` and can be opened read-only in any SQLite viewer (for example DB Browser for SQLite). Stop `npm run dev` before writing to it with another tool.

Other commands:

- `npm run check`: type check.
- To start again with an empty local database, delete `.wrangler/state`, then run migrate and seed again.

## Environments

| Environment | Database / bucket | Purpose |
|---|---|---|
| local | `mk-portal-local` / `mk-portal-reports-local`, on this machine only | development |
| staging | `mk-portal-staging` / `mk-portal-reports-staging` | testing with the client: https://mk-portal-staging.mk-portal.workers.dev |
| production | to be created after approval | live |

Staging was set up on 30 Nov 2026. To redeploy after a change: `npm run deploy:staging` (builds with `.env.staging`, which selects `env.staging`; do not pass `--env` to `wrangler deploy`). New migrations: `npm run db:migrate:staging`.

Setup steps, for reference (run once):

```bash
npx wrangler login
npx wrangler d1 create mk-portal-staging          # copy the database_id into wrangler.jsonc → env.staging
npx wrangler r2 bucket create mk-portal-reports-staging
npm run db:migrate:staging
npx wrangler secret put RESEND_API_KEY --env staging   # optional: real email sending
npm run deploy:staging
```

Create a super admin with `node scripts/create-admin.mjs <email> "<name>" staging`. The generated password goes to `.seed/staging-admin.txt` (git-ignored) and is never printed. Do not run `db:seed` against staging.

## Email

Set the `RESEND_API_KEY` secret to send real emails through Resend (free tier: 3,000 per month). The sender domain (`mktextileservice.com`) must be verified in Resend first.

## Not done yet

- **Website form:** the website still sends enquiries through FormSubmit. Point it at `/api/enquiries` once staging is live.
- **Content management in the admin:** not started.
- **Production:** not deployed yet. Staging is live (no Resend key yet, so it sends no email).

## Offline report upload (PWA)

The portal is installable ("Add to Home Screen"; `static/manifest.webmanifest`). The service worker (`src/service-worker/`) caches the app and the Upload Report page.

- **Offline:** on `/reports/new`, a report saved without a connection is kept on the device in IndexedDB (form fields and the PDF), see `src/lib/offline/queue.ts`. The page lists these under "Saved on this device".
- **Sync:** waiting reports go to `POST /reports/upload` when the connection returns: through Background Sync on Chrome/Android (even with the app closed), or when the page is open / comes back online (Safari/iPhone).
- **Safe retries:** each saved report has its own id (`X-Upload-Id`, table `upload_receipts`, migration `0002`); sending it twice returns the first report.
- **Rules:** same checks as the upload form (`src/lib/server/report-upload.ts`). QA uploads stay drafts. Expired session: the item waits as "Sign in needed". Duplicate report number: the item stays on the device as "Needs attention".
- **Sign out** clears the cached pages; reports not yet sent stay on the device until sent or removed.
- The staff member must have signed in online once on that device.
