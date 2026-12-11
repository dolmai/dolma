CREATE TABLE IF NOT EXISTS preview_reorder_drafts (
  id TEXT PRIMARY KEY,
  customer_id TEXT NOT NULL,
  source_order_id TEXT NOT NULL,
  draft_json TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending','confirming','confirmed','cancelled','expired')),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_preview_reorder_drafts_customer
  ON preview_reorder_drafts(customer_id, created_at DESC);