-- DRAFT ONLY — apply only after backup and explicit production approval.
-- Target: dolma-orders (22eeaf29-a8b2-4d31-81ff-511c67278de0).
-- Required by the Admin API customer-orders query. Existing guest orders remain valid
-- and keep customer_id NULL; this adds the optional link for account-associated orders.
-- The inspected production orders table did not contain customer_id on 2026-12-08.
-- Re-check PRAGMA table_info(orders) immediately before applying.

ALTER TABLE orders ADD COLUMN customer_id TEXT;

CREATE INDEX IF NOT EXISTS idx_orders_customer_created
  ON orders(customer_id,created_at DESC);
