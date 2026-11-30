-- Offline uploads (PWA): each queued upload carries an id from the device.
-- A retried upload with the same id returns the report it already created.
CREATE TABLE upload_receipts (
  id         TEXT PRIMARY KEY,
  report_id  TEXT NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
  user_id    TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
