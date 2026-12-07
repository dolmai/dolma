-- Customer account access controls. Apply only to the matching auth database after backup.
CREATE TABLE IF NOT EXISTS customer_access_controls (
  customer_id TEXT PRIMARY KEY REFERENCES customers(id) ON DELETE CASCADE,
  status TEXT NOT NULL CHECK(status IN ('banned','restricted')),
  reason TEXT NOT NULL,
  actor TEXT NOT NULL DEFAULT 'owner',
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_customer_access_controls_status
  ON customer_access_controls(status);
