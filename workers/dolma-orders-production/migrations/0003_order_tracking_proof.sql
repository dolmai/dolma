ALTER TABLE orders ADD COLUMN tracking_token_hash TEXT;
ALTER TABLE orders ADD COLUMN tracking_token_expires_at INTEGER;

CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_tracking_token_hash
  ON orders(tracking_token_hash)
  WHERE tracking_token_hash IS NOT NULL;
