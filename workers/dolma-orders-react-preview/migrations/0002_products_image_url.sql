-- Preview catalog: persist a dedicated ImageKit image URL per product.
ALTER TABLE products ADD COLUMN image_url TEXT NOT NULL DEFAULT '';
