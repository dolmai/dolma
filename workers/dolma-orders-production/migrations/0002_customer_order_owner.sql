-- Associate each order with at most one authenticated customer account.
-- Apply to the dolma-orders D1 database before deploying the Workers.
ALTER TABLE orders ADD COLUMN customer_id TEXT;
CREATE INDEX IF NOT EXISTS idx_orders_customer_id_created_at
  ON orders(customer_id, created_at DESC);
