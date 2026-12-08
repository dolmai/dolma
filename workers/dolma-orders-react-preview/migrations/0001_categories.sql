-- Shared category catalog for the admin and React storefront preview.
-- Categories and products intentionally live in the same D1 database.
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
  ON categories(active, sort_order, id);

-- Seed only the six existing storefront categories. Existing product rows remain untouched.
INSERT OR IGNORE INTO categories
  (id,label,title,description,image_url,image_alt,ingredients_json,active,sort_order,created_at,updated_at)
VALUES
  ('dolma','دولمة','أسعار الدولمة','أنواع الدولمة المختلفة','https://ik.imagekit.io/fxkqibl4l/D3AD99D1-9CA1-48AE-98F6-3B6A9D8DE5D0.png','دولمة عراقية مشكلة','["أرز (العنبر)","لحم (فريش وليس مجمد)","بصل","طماطم","مقدوس","بهارات","محاشي (اختياري حسب الطلب)"]',1,10,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('lahanah','دولمة لهانة','دولمة لهانة','عرض القسم','https://ik.imagekit.io/fxkqibl4l/BA131DB9-94BB-4068-A382-6CCA82599328.png','دولمة لهانة','["لهانة","أرز (العنبر)","لحم (فريش وليس مجمد)","بصل","طماطم","مقدوس","بهارات","محاشي (اختياري حسب الطلب)"]',1,20,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('grape','ورق عنب','ورق العنب – كلاسيك','أنواع ورق العنب','https://ik.imagekit.io/fxkqibl4l/FBE48382-445D-401C-B113-BAA60531307A.png','ورق عنب','["أرز (العنبر)","زيت الزيتون (الأصلي)","نعناع","طماطم","ليمون","دبس الرمان","الحموضة مع الرمان (حسب الطلب)"]',1,30,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('pastries','فطائر','أسعار الفطائر','أشهى أنواع الفطائر','https://ik.imagekit.io/fxkqibl4l/F0BAE711-6028-4661-8316-08A2A5C725A7.png','فطائر','[]',1,40,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('cakes','كيك','أسعار الكيك','أنواع الكيك المختلفة','https://ik.imagekit.io/fxkqibl4l/CE4BF778-58F8-46A4-A006-15F36668AD29.png','كيك','["طحين","بيض","زيت","حليب"]',1,50,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
  ('basbousa','بسبوسة','أسعار البسبوسة','أنواع البسبوسة','https://ik.imagekit.io/fxkqibl4l/EE7F65E7-CED1-490D-9269-3DFE8F96ADFB.png','بسبوسة','["حليب جوز الهند","سميد","زيت","فانيلا"]',1,60,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));
