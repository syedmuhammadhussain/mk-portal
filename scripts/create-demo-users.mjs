// Creates demo accounts on a remote database for testing with the client:
// two client companies with one client user each, and two QA users.
//
//   node scripts/create-demo-users.mjs [env]     (env defaults to staging)
//
// Random passwords are written to .seed/<env>-users.txt (git-ignored), never printed.
// Safe to run once; it stops if any of the emails already exist.
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

const env = process.argv[2] ?? 'staging';
const dbName = `mk-portal-${env}`;

const companies = [
	{ id: randomUUID(), name: 'Demo Buyer GmbH (test)', country: 'Germany', email: 'client1@mk-portal.test' },
	{ id: randomUUID(), name: 'Demo Home Retail Ltd (test)', country: 'United Kingdom', email: 'client2@mk-portal.test' }
];
const users = [
	{ email: 'client1@mk-portal.test', name: 'Client One (test)', role: 'client', company: companies[0].id },
	{ email: 'client2@mk-portal.test', name: 'Client Two (test)', role: 'client', company: companies[1].id },
	{ email: 'qa1@mk-portal.test', name: 'QA Inspector One (test)', role: 'qa', company: null },
	{ email: 'qa2@mk-portal.test', name: 'QA Inspector Two (test)', role: 'qa', company: null }
];

const q = (v) => (v === null ? 'NULL' : `'${String(v).replace(/'/g, "''")}'`);
const hash = (pw) => {
	const salt = randomBytes(16);
	return `pbkdf2$100000$${salt.toString('base64')}$${pbkdf2Sync(pw, salt, 100000, 32, 'sha256').toString('base64')}`;
};
const now = new Date().toISOString();
const lines = [];
const sql = [];

for (const c of companies)
	sql.push(`INSERT INTO companies (id, name, country, contact_email, status, created_at, updated_at) VALUES (${q(c.id)}, ${q(c.name)}, ${q(c.country)}, ${q(c.email)}, 'active', ${q(now)}, ${q(now)});`);
for (const u of users) {
	const pw = randomBytes(9).toString('base64url');
	sql.push(`INSERT INTO users (id, company_id, email, name, role, password_hash, status, created_at, updated_at) VALUES (${q(randomUUID())}, ${q(u.company)}, ${q(u.email)}, ${q(u.name)}, ${q(u.role)}, ${q(hash(pw))}, 'active', ${q(now)}, ${q(now)});`);
	lines.push(`${u.role === 'qa' ? 'QA    ' : 'Client'}  ${u.email}  ${pw}  ${u.role === 'client' ? companies.find((c) => c.id === u.company).name : ''}`);
}

mkdirSync('.seed', { recursive: true });
const file = '.seed/demo-users.sql';
writeFileSync(file, sql.join('\n') + '\n');
try {
	execFileSync('npx', ['wrangler', 'd1', 'execute', dbName, '--remote', '--env', env, '--file', file], { stdio: 'inherit', shell: true });
} finally {
	rmSync(file, { force: true });
}

const out = `.seed/${env}-users.txt`;
writeFileSync(out, `${env} demo users (created ${now})\nEveryone signs in at /login.\n\n${lines.join('\n')}\n`);
console.log(`Created ${companies.length} companies and ${users.length} users on ${dbName}. Passwords saved to ${out}`);
