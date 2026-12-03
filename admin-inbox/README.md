# مركز خدمة الزبائن — Mini App

## حالة التطوير
- الواجهة موجودة على فرع `feature/admin-inbox-miniapp` فقط.
- لا يوجد أي تعديل على `main` أو نشر على موقع الزبائن الأساسي.
- نسخة المعاينة تستخدم `?demo=1` وبيانات وهمية فقط.
- الاتصال الفعلي غير مفعّل إلى أن تُدمج API routes في إصدار جديد من Worker `dolma-orders` ويُختبر قبل النشر.

## المعاينة
افتح:
`https://abdd31ce.dollma.pages.dev/admin-inbox/?demo=1`

## البنية المعتمدة
- نفس قاعدة D1 الحالية: `dolma-orders`.
- الجداول الحالية: `conversations`, `messages`, `outbound_deliveries`.
- لا توجد حاجة لإنشاء قاعدة بيانات مكررة.\n- يلزم تطبيق migration `migrations/0001-needs-admin.sql` قبل دمج API؛ هذا يضيف علامة مستقلة لطلبات تدخل الإدارة ولا يخلطها مع عدّاد الرسائل غير المقروءة.
- الواجهة تعرض 30 محادثة بالصفحة، وتحمّل المزيد باستخدام cursor.
- سجل المحادثة يعرض آخر 50 رسالة.
- البحث يشمل الاسم، اسم المستخدم، معرف المحادثة، كود الطلب ورقم الهاتف، من دون إظهار رقم الهاتف في القائمة.
- تحديث صامت لصندوق الوارد كل 15 ثانية من دون إزعاج بتنبيه لكل رسالة.

## الأمان
- لا يُقبل أي طلب API من دون التحقق من Telegram Mini App `initData` بتوقيع HMAC.
- يجب أن يكون Telegram user ID ضمن `TELEGRAM_ADMIN_IDS`.
- لا تُرسل أسرار البوت إلى المتصفح ولا تحفظ في هذا المستودع.
- كل رد مرتبط بمعرف المحادثة الثابت، وليس بآخر رسالة أو محادثة مفتوحة.
- `outbound_deliveries` يحمي من إعادة إرسال الرسالة عند تكرار نفس request ID، ويمنع إعادة إرسال الحالة غير المحسومة.\n- `needs_admin` يظل مفعّلاً حتى يرد المسؤول أو يغلق المحادثة؛ فتح المحادثة وحده لا يمسح طلب المساعدة.

## API contract
- `GET /admin-inbox/api/summary`
- `GET /admin-inbox/api/conversations?filter=needs_reply|open|closed|all&search=&cursor=`
- `GET /admin-inbox/api/conversations/:id`
- `POST /admin-inbox/api/conversations/:id/reply`
- `POST /admin-inbox/api/conversations/:id/status`

تُرسل قيمة `Telegram.WebApp.initData` في ترويسة `X-Telegram-Init-Data`.

## متطلبات دمج Worker قبل التفعيل
1. إضافة `worker-api.js` إلى Worker الحالي وإضافة مسار `/admin-inbox/api/*` قبل مسار الطلبات.
2. توسيع CORS للسماح بـ `X-Telegram-Init-Data` وطرق GET/POST/OPTIONS لمصدر الموقع المعتمد.
3. عند وصول رسالة زبون جديدة، إعادة فتح المحادثة المغلقة وتصفير `acknowledged_at` مع زيادة `unread_count`.
4. اختبار التوقيع، منع المسؤول غير المصرح، البحث، التصفح cursor، الردود المتزامنة، حالات الفشل وعدم تكرار الإرسال.
5. إضافة زر Web App في بوت الإدارة بعد نجاح الاختبارات.
6. أي تعديل على Worker يبدأ من الإصدار الإنتاجي الحالي، ولا يُنشر إلى الإنتاج إلا بموافقة صريحة.

