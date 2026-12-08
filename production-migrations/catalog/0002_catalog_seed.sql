-- DRAFT ONLY — do not apply without explicit production D1 approval.
-- Source: approved six-category React storefront catalog on branch admin/owner-control-center-live.
-- Target: dolma-orders (22eeaf29-a8b2-4d31-81ff-511c67278de0).
-- Intended only after 0001_catalog_schema.sql has been reviewed and applied.
-- Uses INSERT OR IGNORE to avoid overwriting any existing product/category row.
-- Owner confirmed on 2026-12-08 that "بوكس 55 حبة" is a real, active kitchen menu item.
-- Keep grape-5 / 55 pieces as a distinct product alongside grape-4 / 40 pieces.
-- Keep the current catalog's grape-2 / 20 piece item unchanged.

INSERT OR IGNORE INTO categories
(id,label,title,description,image_url,image_alt,ingredients_json,active,sort_order,created_at,updated_at)
VALUES
('dolma','دولمة','أسعار الدولمة','أنواع الدولمة المختلفة','https://ik.imagekit.io/fxkqibl4l/D3AD99D1-9CA1-48AE-98F6-3B6A9D8DE5D0.png','دولمة عراقية مشكلة','["أرز (العنبر)","لحم (فريش وليس مجمد)","بصل","طماطم","مقدوس","بهارات","محاشي (اختياري حسب الطلب)"]',1,10,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('lahanah','دولمة لهانة','دولمة لهانة','عرض القسم','https://ik.imagekit.io/fxkqibl4l/BA131DB9-94BB-4068-A382-6CCA82599328.png','دولمة لهانة','["لهانة","أرز (العنبر)","لحم (فريش وليس مجمد)","بصل","طماطم","مقدوس","بهارات","محاشي (اختياري حسب الطلب)"]',1,20,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('grape','ورق عنب','ورق العنب – كلاسيك','أنواع ورق العنب','https://ik.imagekit.io/fxkqibl4l/FBE48382-445D-401C-B113-BAA60531307A.png','ورق عنب','["أرز (العنبر)","زيت الزيتون (الأصلي)","نعناع","طماطم","ليمون","دبس الرمان","الحموضة مع الرمان (حسب الطلب)"]',1,30,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('pastries','فطائر','أسعار الفطائر','أشهى أنواع الفطائر','https://ik.imagekit.io/fxkqibl4l/F0BAE711-6028-4661-8316-08A2A5C725A7.png','فطائر','[]',1,40,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('cakes','كيك','أسعار الكيك','أنواع الكيك المختلفة','https://ik.imagekit.io/fxkqibl4l/CE4BF778-58F8-46A4-A006-15F36668AD29.png','كيك','["طحين","بيض","زيت","حليب"]',1,50,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now')),
('basbousa','بسبوسة','أسعار البسبوسة','أنواع البسبوسة','https://ik.imagekit.io/fxkqibl4l/EE7F65E7-CED1-490D-9269-3DFE8F96ADFB.png','بسبوسة','["حليب جوز الهند","سميد","زيت","فانيلا"]',1,60,strftime('%Y-%m-%dT%H:%M:%fZ','now'),strftime('%Y-%m-%dT%H:%M:%fZ','now'));

INSERT OR IGNORE INTO products
(product_id,name,detail,category,price,active,sort_order,updated_at,image_url)
VALUES
('dolma-0','نفر دولمة','يكفي لشخص','dolma',5000,1,10,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/166E2ADD-DFE9-48A5-9821-0104CBDDE841.png'),
('dolma-1','كيلو دولمة','','dolma',8000,1,20,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/AFB2A967-DB49-4FC4-A28C-3203D543427F.png'),
('dolma-2','جدر صغير','يكفي لشخصين','dolma',10000,1,30,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/8654454F-9E31-414B-AFDE-B4CE74F015CA.png'),
('dolma-3','جدر وسط','يكفي 3 أشخاص','dolma',15000,1,40,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/BEF64745-0D87-49C4-9625-5C975570DB37.png'),
('dolma-4','جدر كبير – حجم عائلي','يكفي 5 إلى 6 أشخاص','dolma',25000,1,50,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/3618024C-7FCB-46D7-B4F2-8B963C9B83BB.png'),
('lahanah-0','نفر لهانة','يكفي لشخص','lahanah',5000,1,60,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/BB951FD0-C89B-44DF-90A4-BBC16453C1E4.png'),
('lahanah-1','كيلو لهانة','','lahanah',8000,1,70,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/9FA34AB8-B207-4160-8663-8F254F68F638.png'),
('lahanah-2','جدر صغير لهانة','يكفي لشخصين','lahanah',10000,1,80,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/1669F3BE-F9AD-4798-8EDC-A9498B58525F.png'),
('lahanah-3','جدر وسط لهانة','يكفي 3 أشخاص','lahanah',15000,1,90,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/BC6480A6-F43E-4FA4-88A4-77E0C6AF8F7B.png'),
('lahanah-4','جدر كبير لهانة – حجم عائلي','يكفي 5 إلى 6 أشخاص','lahanah',25000,1,100,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/03ECEE53-1C72-40C1-BC24-55476E84CD36.png'),
('grape-0','بوكس 10 حبات','','grape',5000,1,110,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/FEB516C4-DDC7-4990-8454-4385C5CDE2B6.png'),
('grape-1','بوكس 15 حبة','','grape',8000,1,120,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/E5FE94F7-8CFE-4C4A-94F9-1FCB06C97E3D.png'),
('grape-2','بوكس 20 حبة','','grape',10000,1,130,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/63A6A5B9-9A98-42D4-8EC0-BE448774D951.png'),
('grape-3','بوكس 30 حبة','','grape',15000,1,140,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/F02E3DC5-CA51-426F-9515-D8546A0AB7A1.png'),
('grape-4','بوكس 40 حبة','','grape',20000,1,150,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C.png'),
('grape-5','بوكس 55 حبة','','grape',25000,1,155,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/936211A7-CD4D-4DC7-A8A3-7A61DCEDC48C.png'),
('grape-6','بوكس 100 حبة','','grape',55000,1,160,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'https://ik.imagekit.io/fxkqibl4l/89C49B83-2EDE-4E2C-BF40-6BE807F9499C.png'),
('pastries-0','فطائر الدجاج','5 قطع','pastries',3000,1,170,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('pastries-1','فطائر الجبن','5 قطع','pastries',3000,1,180,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('pastries-2','لحم بعجين','5 قطع','pastries',3000,1,190,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('pastries-3','ميني بيتزا','5 قطع','pastries',3000,1,200,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('pastries-4','فطائر نوتيلا','5 قطع','pastries',3500,1,210,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-0','طبق كيك مقطع','','cakes',3500,1,220,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-1','ميني كيك بركاني','','cakes',4000,1,230,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-2','كيكة الدسباسيتو','','cakes',5000,1,240,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-3','كيك شاي – قالب','','cakes',7000,1,250,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-4','كيك اللوتس','','cakes',13000,1,260,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('cakes-5','كيك بالنوتيلا','','cakes',13000,1,270,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('basbousa-0','بسبوسة بالقشطة – قالب','','basbousa',10000,1,280,strftime('%Y-%m-%dT%H:%M:%fZ','now'),''),
('basbousa-1','طبق بسبوسة – حجم صغير','','basbousa',1000,1,290,strftime('%Y-%m-%dT%H:%M:%fZ','now'),'');
