-- DRAFT ONLY — do not apply without a separate explicit production approval.
-- Target: dolma-orders (22eeaf29-a8b2-4d31-81ff-511c67278de0)
-- Adds the shared catalog schema required by Admin, Storefront, and Orders Worker.
-- This file intentionally creates NO categories or products. The official catalog
-- must be reconciled and approved before any production seed/data import.

CREATE TABLE IF NOT EXISTS categories (
  id TEXT PRIMARY KEY CHECK(length(id) BETWEEN 2 AND 60),
  label TEXT NOT NULL CHECK(length(label) BETWEEN 1 AND 80),
  title TEXT NOT NULL CHECK(length(title) BETWEEN 1 AND 120),
  description TEXT NOT NULL DEFAULT '' CHECK(length(description) <= 300),
  image_url TEXT NOT NULL DEFAULT '',
  image_alt TEXT NOT NULL DEFAULT '',
  ingredients_json TEXT NOT NULL DEFAULT '[]',
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 999 CHECK(sort_order >= 0 AND sort_order <= 100000),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_categories_active_order
  ON categories(active,sort_order,id);

CREATE TABLE IF NOT EXISTS products (
  product_id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  detail TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL,
  price INTEGER NOT NULL CHECK(price >= 100 AND price <= 10000000),
  active INTEGER NOT NULL DEFAULT 1 CHECK(active IN (0,1)),
  sort_order INTEGER NOT NULL DEFAULT 999,
  updated_at TEXT NOT NULL,
  image_url TEXT NOT NULL DEFAULT ''
);

CREATE INDEX IF NOT EXISTS idx_products_active_sort
  ON products(active,sort_order,product_id);
