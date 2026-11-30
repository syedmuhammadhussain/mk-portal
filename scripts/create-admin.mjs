// Creates the first super admin on a remote database (staging or production).
//
//   node scripts/create-admin.mjs <email> "<full name>" [env]     (env defaults to staging)
//
// A random password is generated and written to .seed/<env>-admin.txt, which
// git ignores. It is never printed. Sign in with it, then change it under My Account.
import { pbkdf2Sync, randomBytes, randomUUID } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, rmSync } from 'node:fs';

const [email, name, env = 'staging'] = process.argv.slice(2);
if (!email || !name || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
	console.error('Usage: node scripts/create-admin.mjs <email> "<full name>" [env]');
	process.exit(1);
}
const dbName = `mk-portal-${env}`;

const password = randomBytes(12).toString('base64url');
const salt = randomBytes(16);
const hash = `pbkdf2$100000$${salt.toString('base64')}$${pbkdf2Sync(password, salt, 100000, 32, 'sha256').toString('base64')}`;
const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
const now = new Date().toISOString();

const sqlFile = '.seed/create-admin.sql';
mkdirSync('.seed', { recursive: true });
writeFileSync(sqlFile, `INSERT INTO users (id, company_id, email, name, role, password_hash, status, created_at, updated_at) VALUES (${q(randomUUID())}, NULL, ${q(email.toLowerCase())}, ${q(name)}, 'super_admin', ${q(hash)}, 'active', ${q(now)}, ${q(now)});\n`);
try {
	execFileSync('npx', ['wrangler', 'd1', 'execute', dbName, '--remote', '--env', env, '--file', sqlFile], { stdio: 'inherit', shell: true });
} finally {
	rmSync(sqlFile, { force: true });
}

const out = `.seed/${env}-admin.txt`;
writeFileSync(out, `${env} super admin\nEmail: ${email.toLowerCase()}\nPassword: ${password}\nCreated: ${now}\nChange this password after the first sign-in (My Account).\n`);
console.log(`Super admin ${email} created on ${dbName}. Password saved to ${out}`);
