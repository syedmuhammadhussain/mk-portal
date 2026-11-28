-- MK Textile Service portal: initial schema.
-- IDs are random text (crypto.randomUUID). Times are ISO-8601 UTC strings.

-- Client companies. Each client user belongs to exactly one company and can
-- only ever see that company's published reports.
CREATE TABLE companies (
  id          TEXT PRIMARY KEY,
  name        TEXT NOT NULL,
  country     TEXT,
  contact_email TEXT,
  status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'archived')),
  notes       TEXT,
  created_at  TEXT NOT NULL,
  updated_at  TEXT NOT NULL
);

-- Users. Admin-side roles have no company; client users must have one.
-- No public registration: only admins create users.
CREATE TABLE users (
  id            TEXT PRIMARY KEY,
  company_id    TEXT REFERENCES companies(id),
  email         TEXT NOT NULL UNIQUE COLLATE NOCASE,
  name          TEXT NOT NULL,
  role          TEXT NOT NULL CHECK (role IN ('super_admin', 'admin', 'qa', 'client')),
  password_hash TEXT,
  status        TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'disabled')),
  notify_email  INTEGER NOT NULL DEFAULT 1,
  last_login_at TEXT,
  created_at    TEXT NOT NULL,
  updated_at    TEXT NOT NULL,
  CHECK ((role = 'client' AND company_id IS NOT NULL) OR (role <> 'client' AND company_id IS NULL))
);
CREATE INDEX users_company ON users(company_id);

-- Sessions: the cookie holds a random token; only its SHA-256 is stored.
CREATE TABLE sessions (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  portal      TEXT NOT NULL CHECK (portal IN ('client', 'admin')),
  expires_at  TEXT NOT NULL,
  created_at  TEXT NOT NULL,
  ip          TEXT,
  user_agent  TEXT
);
CREATE INDEX sessions_user ON sessions(user_id);

-- Password set / reset links (also used for new-account invitations).
CREATE TABLE password_tokens (
  id          TEXT PRIMARY KEY,           -- SHA-256 of the token sent by email
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  purpose     TEXT NOT NULL CHECK (purpose IN ('reset', 'invite')),
  expires_at  TEXT NOT NULL,
  used_at     TEXT,
  created_at  TEXT NOT NULL
);

-- Failed login attempts, for throttling.
CREATE TABLE login_attempts (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  email       TEXT NOT NULL COLLATE NOCASE,
  ip          TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX login_attempts_email ON login_attempts(email, created_at);

-- Inspection reports. Private until published; file lives in R2 (file_key).
CREATE TABLE reports (
  id              TEXT PRIMARY KEY,
  company_id      TEXT NOT NULL REFERENCES companies(id),
  report_no       TEXT NOT NULL UNIQUE COLLATE NOCASE,
  title           TEXT NOT NULL,
  service_key     TEXT NOT NULL,
  style_ref       TEXT,
  factory         TEXT,
  inspection_date TEXT,
  status          TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'published', 'archived')),
  file_key        TEXT NOT NULL,
  file_name       TEXT NOT NULL,
  file_size       INTEGER NOT NULL,
  version         INTEGER NOT NULL DEFAULT 1,
  published_at    TEXT,
  created_by      TEXT REFERENCES users(id),
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX reports_company ON reports(company_id, status, inspection_date);

-- In-portal notifications for client users.
CREATE TABLE notifications (
  id          TEXT PRIMARY KEY,
  user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  report_id   TEXT REFERENCES reports(id) ON DELETE CASCADE,
  kind        TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT,
  emailed     INTEGER NOT NULL DEFAULT 0,
  read_at     TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX notifications_user ON notifications(user_id, read_at);

-- Website enquiries and the quotation workflow.
CREATE TABLE enquiries (
  id              TEXT PRIMARY KEY,
  reference       TEXT NOT NULL UNIQUE,
  full_name       TEXT NOT NULL,
  company_name    TEXT NOT NULL,
  email           TEXT NOT NULL,
  country         TEXT NOT NULL,
  service_key     TEXT NOT NULL,
  city            TEXT NOT NULL,
  product_type    TEXT,
  order_ref       TEXT,
  quantity        TEXT,
  preferred_date  TEXT,
  duration        TEXT,
  message         TEXT,
  attachment_key  TEXT,
  attachment_name TEXT,
  status          TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'under_review', 'quotation_sent', 'confirmed', 'in_progress', 'completed', 'closed', 'cancelled', 'declined')),
  fingerprint     TEXT NOT NULL,
  company_id      TEXT REFERENCES companies(id),
  ip              TEXT,
  created_at      TEXT NOT NULL,
  updated_at      TEXT NOT NULL
);
CREATE INDEX enquiries_status ON enquiries(status, created_at);
CREATE INDEX enquiries_fingerprint ON enquiries(fingerprint, created_at);

CREATE TABLE enquiry_notes (
  id          TEXT PRIMARY KEY,
  enquiry_id  TEXT NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  author_id   TEXT REFERENCES users(id),
  body        TEXT NOT NULL,
  created_at  TEXT NOT NULL
);

CREATE TABLE quotations (
  id          TEXT PRIMARY KEY,
  enquiry_id  TEXT NOT NULL REFERENCES enquiries(id) ON DELETE CASCADE,
  man_days    REAL,
  amount_usd  REAL NOT NULL,
  details     TEXT,
  status      TEXT NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'sent')),
  created_by  TEXT REFERENCES users(id),
  created_at  TEXT NOT NULL,
  sent_at     TEXT
);

-- Every admin action and every sign-in is recorded here.
CREATE TABLE audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_id    TEXT,
  actor_email TEXT,
  action      TEXT NOT NULL,
  entity      TEXT,
  entity_id   TEXT,
  detail      TEXT,
  ip          TEXT,
  created_at  TEXT NOT NULL
);
CREATE INDEX audit_created ON audit_log(created_at);

-- Emails. Always stored here; sent through Resend only when RESEND_API_KEY is set.
-- In local development this table is the "inbox" for reset links and notifications.
CREATE TABLE email_outbox (
  id          TEXT PRIMARY KEY,
  to_email    TEXT NOT NULL,
  subject     TEXT NOT NULL,
  body_text   TEXT NOT NULL,
  status      TEXT NOT NULL CHECK (status IN ('stored', 'sent', 'failed')),
  error       TEXT,
  created_at  TEXT NOT NULL
);
