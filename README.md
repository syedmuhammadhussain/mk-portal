# MK Textile Service — Client Portal and Admin Portal

Phase B of the MK Textile Service project. The public website lives in `../mk-textile` (static, Vercel).

- **Client Portal** (`/login`, `/portal`): each client user sees only their own company's published reports.
  - Search by report number, style, factory, service and date.
  - PDF preview and download.
  - Notifications.
  - Account and password settings.
- **Admin Portal** (`/admin/login`, `/admin`): MK staff only. Not linked from the public site.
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
| staging | `mk-portal-staging` / `mk-portal-reports-staging` | testing with the client |
| production | to be created after approval | live |

Staging setup (needs a free Cloudflare account; run once):

```bash
npx wrangler login
npx wrangler d1 create mk-portal-staging          # copy the database_id into wrangler.jsonc → env.staging
npx wrangler r2 bucket create mk-portal-reports-staging
npm run db:migrate:staging
npx wrangler secret put RESEND_API_KEY --env staging   # optional: real email sending
npm run deploy:staging
```

Then create the first admin on staging with a one-off SQL insert. Do not run `db:seed` against staging.

## Email

Set the `RESEND_API_KEY` secret to send real emails through Resend (free tier: 3,000 per month). The sender domain (`mktextileservice.com`) must be verified in Resend first.

## Not done yet

- **Website form:** the website still sends enquiries through FormSubmit. Point it at `/api/enquiries` once staging is live.
- **Content management in the admin:** not started.
- **Staging and production:** not deployed yet.
