-- Google sign-in identities and one-time nonce challenges. Do not apply until the matching preview auth Worker is approved.
CREATE TABLE IF NOT EXISTS customer_google_identities (
  google_sub TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL UNIQUE REFERENCES customers(id) ON DELETE CASCADE,
  email_at_link TEXT NOT NULL,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_google_identities_customer
  ON customer_google_identities(customer_id);

CREATE TABLE IF NOT EXISTS customer_google_nonce_challenges (
  id TEXT PRIMARY KEY,
  nonce_hash TEXT NOT NULL UNIQUE,
  expires_at INTEGER NOT NULL,
  consumed_at INTEGER,
  created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_google_nonce_expiry
  ON customer_google_nonce_challenges(expires_at, consumed_at);
