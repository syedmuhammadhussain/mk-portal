// Fill the LOCAL development database and bucket with dummy data.
// Run after `npm run db:migrate`:  npm run db:seed
//
// Staging (demo data, so the dashboards look full):  npm run db:seed:staging
//   Uses the existing super admin (info@) instead of creating admin@, and gives
//   the QA and client accounts random passwords, written to .seed/staging-seed-users.txt.
//   Run it once on an empty staging database. NEVER run it against production.
//
// Test accounts (local development only):
//   Admin portal  (/login):       admin@mk-portal.test        / DevAdmin-2026   (Super Admin)
//                                 qa@mk-portal.test           / DevQA-2026      (QA Inspector: upload and view reports)
//   Client portal (/login):       buyer@nordic-apparel.test   / DevClient-2026   (Nordic Apparel GmbH)
//                                 qa@nordic-apparel.test      / DevClient-2026   (Nordic Apparel GmbH, second user)
//                                 sourcing@atlas-home.test    / DevClient-2026   (Atlas Home Textiles BV)
//                                 old@nordic-apparel.test     (disabled user)

import { execSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { join } from 'node:path';

const STAGING = process.argv.includes('--staging');
const DB = STAGING ? 'mk-portal-staging' : 'mk-portal-local';
const BUCKET = STAGING ? 'mk-portal-reports-staging' : 'mk-portal-reports-local';
const D1_FLAGS = STAGING ? '--remote --env staging' : '--local';
const R2_FLAGS = STAGING ? '--remote' : '--local';
const STAFF_ADMIN = 'info@mktextileservice.com';
const OUT = join(process.cwd(), '.seed');
mkdirSync(OUT, { recursive: true });

const hash = (pw) => {
	const salt = randomBytes(16);
	const h = pbkdf2Sync(pw, salt, 100000, 32, 'sha256');
	return `pbkdf2$100000$${salt.toString('base64')}$${h.toString('base64')}`;
};
const q = (v) => (v === null || v === undefined ? 'NULL' : typeof v === 'number' ? String(v) : `'${String(v).replace(/'/g, "''")}'`);
const ts = (daysAgo = 0) => new Date(Date.now() - daysAgo * 86400e3).toISOString();
const day = (daysAgo) => ts(daysAgo).slice(0, 10);

// Minimal valid one-page PDF with a few lines of text.
function pdf(lines) {
	const esc = (s) => s.replace(/[\\()]/g, (m) => '\\' + m);
	const stream = ['BT /F1 20 Tf 60 760 Td', ...lines.map((l, i) => `${i ? '0 -30 Td /F1 13 Tf ' : ''}(${esc(l)}) Tj`), 'ET'].join('\n');
	const objs = [
		'<< /Type /Catalog /Pages 2 0 R >>',
		'<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
		'<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
		'<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
		`<< /Length ${Buffer.byteLength(stream)} >>\nstream\n${stream}\nendstream`
	];
	let body = '%PDF-1.4\n';
	const offsets = [];
	objs.forEach((o, i) => { offsets.push(Buffer.byteLength(body)); body += `${i + 1} 0 obj\n${o}\nendobj\n`; });
	const xref = Buffer.byteLength(body);
	body += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${offsets.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
	body += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
	return Buffer.from(body);
}

// Staging: random passwords (the dev ones above are in the repo).
const staged = [];
const password = (devPw, email) => {
	if (!STAGING) return devPw;
	const pw = randomBytes(12).toString('base64url');
	staged.push(`${email}  ${pw}`);
	return pw;
};

const now = ts();
const sql = [];
const admin = { id: randomUUID(), email: 'admin@mk-portal.test', name: 'MK Admin (test)', role: 'super_admin' };
if (STAGING) {
	const out = execSync(`npx wrangler d1 execute ${DB} ${D1_FLAGS} --json --command "SELECT id FROM users WHERE email='${STAFF_ADMIN}'"`, { encoding: 'utf8' });
	const id = JSON.parse(out.slice(out.indexOf('[')))[0]?.results?.[0]?.id;
	if (!id) throw new Error(`${STAFF_ADMIN} not found on staging: run scripts/create-admin.mjs first.`);
	Object.assign(admin, { id, email: STAFF_ADMIN });
}
const companies = [
	{ id: randomUUID(), name: 'Nordic Apparel GmbH (test)', country: 'Germany', email: 'buyer@nordic-apparel.test' },
	{ id: randomUUID(), name: 'Atlas Home Textiles BV (test)', country: 'Netherlands', email: 'sourcing@atlas-home.test' },
	{ id: randomUUID(), name: 'Sunrise Sportswear Ltd (test)', country: 'United Kingdom', email: null }
];
const [nordic, atlas, sunrise] = companies;
const clientPw = STAGING ? null : hash('DevClient-2026');
const users = [
	{ id: randomUUID(), company: nordic.id, email: 'buyer@nordic-apparel.test', name: 'Anna Becker (test)', status: 'active' },
	{ id: randomUUID(), company: nordic.id, email: 'qa@nordic-apparel.test', name: 'Jonas Weber (test)', status: 'active' },
	{ id: randomUUID(), company: nordic.id, email: 'old@nordic-apparel.test', name: 'Former User (test)', status: 'disabled' },
	{ id: randomUUID(), company: atlas.id, email: 'sourcing@atlas-home.test', name: 'Sanne de Vries (test)', status: 'active' }
];

if (!STAGING) sql.push(`INSERT INTO users (id, company_id, email, name, role, password_hash, status, created_at, updated_at) VALUES (${q(admin.id)}, NULL, ${q(admin.email)}, ${q(admin.name)}, 'super_admin', ${q(hash('DevAdmin-2026'))}, 'active', ${q(now)}, ${q(now)});`);
const qaUser = { id: randomUUID(), email: 'qa@mk-portal.test', name: 'Bilal Ahmed (QA, test)' };
sql.push(`INSERT INTO users (id, company_id, email, name, role, password_hash, status, created_at, updated_at) VALUES (${q(qaUser.id)}, NULL, ${q(qaUser.email)}, ${q(qaUser.name)}, 'qa', ${q(hash(password('DevQA-2026', qaUser.email)))}, 'active', ${q(now)}, ${q(now)});`);
for (const c of companies) sql.push(`INSERT INTO companies (id, name, country, contact_email, status, created_at, updated_at) VALUES (${q(c.id)}, ${q(c.name)}, ${q(c.country)}, ${q(c.email)}, 'active', ${q(now)}, ${q(now)});`);
for (const u of users) sql.push(`INSERT INTO users (id, company_id, email, name, role, password_hash, status, created_at, updated_at) VALUES (${q(u.id)}, ${q(u.company)}, ${q(u.email)}, ${q(u.name)}, 'client', ${q(clientPw ?? hash(password('', u.email)))}, ${q(u.status)}, ${q(now)}, ${q(now)});`);

const reports = [
	[nordic, 'MK-FI-2611-001', 'Final Inspection: Men’s Knit Polo', 'final-inspection', 'NA-POLO-2207', 'Karachi Knit Works (test)', 6, 'published'],
	[nordic, 'MK-DP-2611-002', 'During Production Inspection: Denim Jeans', 'during-production', 'NA-DNM-118', 'Indus Denim Mills (test)', 12, 'published'],
	[nordic, 'MK-PM-2610-003', 'Production Monitoring Visit 2: Sweatshirts', 'production-monitoring', 'NA-SWT-090', 'Karachi Knit Works (test)', 30, 'published'],
	[nordic, 'MK-FI-2611-004', 'Final Inspection: Children’s T-Shirts (draft)', 'final-inspection', 'NA-KID-310', 'Lahore Garments (test)', 2, 'draft'],
	[nordic, 'MK-SP-2609-005', 'Sample Picking: Lab Test Samples', 'sample-picking', 'NA-POLO-2207', 'Karachi Knit Works (test)', 70, 'archived'],
	[atlas, 'MK-FI-2611-006', 'Final Inspection: Bath Towels 500 GSM', 'final-inspection', 'AT-TWL-500', 'Faisal Terry Towels (test)', 4, 'published'],
	[atlas, 'MK-CL-2611-007', 'Container Loading: 40ft, Towels and Bathrobes', 'container', 'AT-PO-7781', 'Port Qasim Yard (test)', 3, 'published'],
	[atlas, 'MK-DS-2610-008', '100% Inspection & Defect Sorting: Duvet Covers', 'defect-sorting', 'AT-DUV-221', 'Hyderabad Home Linen (test)', 20, 'published'],
	[sunrise, 'MK-FA-2610-009', 'Factory Assessment: Sportswear Unit', 'factory-assessment', null, 'Sialkot Sports Wear (test)', 25, 'published']
];
// Extra dummy history (about six months) so the dashboard charts have data.
// A fixed seed keeps the output the same on every run.
let rnd = 20261128;
const rand = () => ((rnd = (rnd * 1103515245 + 12345) % 2147483648) / 2147483648);
const pick = (a) => a[Math.floor(rand() * a.length)];
const SVC = [['final-inspection', 'FI', 'Final Inspection'], ['during-production', 'DP', 'During Production Inspection'], ['production-monitoring', 'PM', 'Production Monitoring'],
	['defect-sorting', 'DS', '100% Inspection & Defect Sorting'], ['container', 'CL', 'Container Loading'], ['sample-picking', 'SP', 'Sample Picking'], ['factory-assessment', 'FA', 'Factory Assessment']];
const PRODUCTS = { [nordic.id]: ['Knit Polo', 'Denim Jeans', 'Hoodies', 'Chino Trousers', 'Crew-Neck T-Shirts'], [atlas.id]: ['Bath Towels', 'Bed Sheets', 'Duvet Covers', 'Kitchen Towels', 'Bathrobes'], [sunrise.id]: ['Training Jerseys', 'Track Pants', 'Football Shorts', 'Compression Tops'] };
const FACTORIES = ['Karachi Knit Works (test)', 'Indus Denim Mills (test)', 'Faisal Terry Towels (test)', 'Lahore Garments (test)', 'Hyderabad Home Linen (test)', 'Sialkot Sports Wear (test)', 'Faisalabad Weaving Co. (test)'];
for (let i = 0; i < 34; i++) {
	const c = pick([nordic, nordic, atlas, atlas, sunrise]);
	const [svc, code, label] = pick(SVC);
	const ago = 14 + Math.floor(rand() * 165);
	const dt = day(ago);
	const no = `MK-${code}-${dt.slice(2, 4)}${dt.slice(5, 7)}-${String(100 + i).padStart(3, '0')}`;
	const status = rand() < 0.08 ? 'archived' : 'published';
	reports.push([c, no, `${label}: ${pick(PRODUCTS[c.id])}`, svc, `${c === atlas ? 'AT' : c === nordic ? 'NA' : 'SS'}-${100 + Math.floor(rand() * 900)}`, pick(FACTORIES), ago, status]);
}
const files = [];
for (const [c, no, title, service, style, factory, ago, status] of reports) {
	const id = randomUUID();
	const key = `reports/${c.id}/${id}/v1.pdf`;
	const file = join(OUT, `${no}.pdf`);
	const bytes = pdf([`MK Textile Service — ${no}`, title, `Client: ${c.name}`, `Factory: ${factory}`, `Style: ${style ?? '-'}`, `Inspection date: ${day(ago)}`, 'DUMMY REPORT FOR TESTING ONLY']);
	writeFileSync(file, bytes);
	files.push({ key, file });
	sql.push(`INSERT INTO reports (id, company_id, report_no, title, service_key, style_ref, factory, inspection_date, status, file_key, file_name, file_size, version, published_at, created_by, created_at, updated_at) VALUES (${[id, c.id, no, title, service, style, factory, day(ago), status, key, `${no}.pdf`, bytes.length, 1, status === 'draft' ? null : ts(ago - 1), admin.id, ts(ago), ts(ago)].map(q).join(', ')});`);
	if (status === 'published' && ago < 10) {
		for (const u of users.filter((u) => u.company === c.id && u.status === 'active')) {
			sql.push(`INSERT INTO notifications (id, user_id, report_id, kind, title, body, emailed, created_at) VALUES (${[randomUUID(), u.id, id, 'report_published', `New report published: ${no}`, title, 1, ts(ago - 1)].map(q).join(', ')});`);
		}
	}
}

const enquiries = [
	['MK-261126-7QX2', 'Lena Fischer (test)', 'Rhein Mode AG (test)', 'lena@rhein-mode.test', 'Germany', 'final-inspection', 'Karachi', 'Knitwear', 'RM-4410', '6,000 pcs', 'new', 2],
	['MK-261124-K8PD', 'Omar Haddad (test)', 'Gulf Linen Trading (test)', 'omar@gulf-linen.test', 'United Arab Emirates', 'container', 'Karachi', 'Towels', 'GL-PO-88', '1 x 40ft', 'quotation_sent', 4],
	['MK-261120-3MNA', 'Sofia Rossi (test)', 'Milano Kids Srl (test)', 'sofia@milano-kids.test', 'Italy', 'production-monitoring', 'Lahore', 'Children’s wear', 'MK-SS27', '20,000 pcs', 'confirmed', 8]
];
const BUYERS = [['Emma Clarke', 'Brightline Retail (test)', 'United Kingdom'], ['Lucas Martin', 'Maison Textile (test)', 'France'], ['Carlos Ruiz', 'Iberia Moda (test)', 'Spain'],
	['Giulia Bianchi', 'Tessuti Nord (test)', 'Italy'], ['Noah Schmidt', 'Hansa Workwear (test)', 'Germany'], ['Aisha Rahman', 'Doha Home Store (test)', 'Qatar'], ['Wei Zhang', 'Pacific Sourcing (test)', 'China'],
	['Olivia Brown', 'Maple Kids Co. (test)', 'Canada'], ['Daniel Novak', 'Prague Outfitters (test)', 'Czech Republic'], ['Sara Lind', 'Nordvik Home (test)', 'Sweden']];
const FLOW = ['completed', 'completed', 'closed', 'completed', 'confirmed', 'in_progress', 'quotation_sent', 'under_review', 'declined', 'cancelled', 'closed', 'completed'];
for (let i = 0; i < 30; i++) {
	const [name, company, country] = pick(BUYERS);
	const ago = 6 + Math.floor(rand() * 172);
	const d = new Date(Date.now() - ago * 86400e3);
	const ref = `MK-${d.toISOString().slice(2, 10).replace(/-/g, '')}-${Math.floor(rand() * 1679616).toString(36).toUpperCase().padStart(4, '0')}`;
	const status = ago < 20 ? pick(['new', 'under_review', 'quotation_sent', 'confirmed']) : pick(FLOW);
	const [svc] = pick(SVC);
	enquiries.push([ref, `${name} (test)`, company, `${name.split(' ')[0].toLowerCase()}@${company.split(' ')[0].toLowerCase()}.test`, country, svc, pick(['Karachi', 'Lahore', 'Faisalabad', 'Sialkot']), pick(['Garments', 'Home textiles', 'Knitwear', 'Towels']), `PO-${1000 + i}`, `${(2 + Math.floor(rand() * 30)) * 1000} pcs`, status, ago]);
}
for (const [ref, name, company, email, country, service, city, product, order, qty, status, ago] of enquiries) {
	const id = randomUUID();
	sql.push(`INSERT INTO enquiries (id, reference, full_name, company_name, email, country, service_key, city, product_type, order_ref, quantity, message, status, fingerprint, created_at, updated_at) VALUES (${[id, ref, name, company, email, country, service, city, product, order, qty, 'Dummy enquiry for testing.', status, `seed-${ref}`, ts(ago), ts(ago)].map(q).join(', ')});`);
	if (status !== 'new') sql.push(`INSERT INTO enquiry_notes (id, enquiry_id, author_id, body, created_at) VALUES (${[randomUUID(), id, admin.id, 'Scope discussed by phone (test note).', ts(ago - 1)].map(q).join(', ')});`);
	if (status === 'quotation_sent' || status === 'confirmed') sql.push(`INSERT INTO quotations (id, enquiry_id, man_days, amount_usd, details, status, created_by, created_at, sent_at) VALUES (${[randomUUID(), id, 2, 400, '2 man-days at US$200 (test).', 'sent', admin.id, ts(ago - 1), ts(ago - 1)].map(q).join(', ')});`);
}
sql.push(`INSERT INTO audit_log (actor_id, actor_email, action, entity, detail, created_at) VALUES (${q(admin.id)}, ${q(admin.email)}, 'seed.loaded', 'system', '{"note":"dummy data"}', ${q(now)});`);

const sqlFile = join(OUT, 'seed.sql');
writeFileSync(sqlFile, sql.join('\n') + '\n');
// Save the passwords before anything is sent, so a failed upload cannot lose them.
if (STAGING) writeFileSync(join(OUT, 'staging-seed-users.txt'), [`Staging demo accounts from scripts/seed.mjs --staging (${now})`, ...staged, ''].join(String.fromCharCode(10)));
const sh = (cmd) => execSync(cmd, { stdio: 'inherit' });
console.log(`Loading ${sql.length} rows into ${DB}...`);
sh(`npx wrangler d1 execute ${DB} ${D1_FLAGS} --file "${sqlFile}"`);
console.log(`Uploading ${files.length} dummy PDFs to ${BUCKET}...`);
for (const f of files) sh(`npx wrangler r2 object put "${BUCKET}/${f.key}" --file "${f.file}" --content-type application/pdf ${R2_FLAGS}`);
if (STAGING) {
	console.log('Done. Passwords are in .seed/staging-seed-users.txt (git-ignored).');
} else console.log('Done. Test accounts are listed at the top of scripts/seed.mjs.');
