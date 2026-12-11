CREATE TABLE IF NOT EXISTS order_reorder_drafts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  source_order_id TEXT NOT NULL,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  area TEXT NOT NULL DEFAULT '',
  draft_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','confirming','confirmed','cancelled','expired','notification_uncertain')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_order_reorder_drafts_customer
  ON order_reorder_drafts(customer_id, created_at DESC);