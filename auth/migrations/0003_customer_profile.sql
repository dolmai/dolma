-- Customer profile fields and verified email-change challenges.
ALTER TABLE customers ADD COLUMN gender TEXT CHECK(gender IN ('male','female'));
ALTER TABLE customers ADD COLUMN avatar_id TEXT NOT NULL DEFAULT 'avatar-01';
CREATE TABLE IF NOT EXISTS customer_email_change_challenges (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL REFERENCES customers(id) ON DELETE CASCADE,
  new_email TEXT NOT NULL,
  code_hash TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  attempts INTEGER NOT NULL DEFAULT 0,
  consumed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_email_change_customer ON customer_email_change_challenges(customer_id,created_at DESC);
