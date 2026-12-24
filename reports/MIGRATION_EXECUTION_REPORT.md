# AT SILVER — MIGRATION EXECUTION REPORT

Mission: AT SILVER — FINAL DATABASE MIGRATION EXECUTION PROTOCOL
Project executed on: Supabase `qkjdyblchfceelnroihe` (dashboard project name `at-silver-store`, displayed as **at-silver-store main PRODUCTION**)
Executor: agent, via the project owner's authenticated Supabase Dashboard session in the chat browser (SQL Editor, Role `postgres`, Source `Primary Database`).
Time window: 2026-12-24 22:25Z → 22:49Z (local date 2026-12-25). All results below are from actual tool output, not from assumptions.
Deployment: **NOT performed** (per protocol: «لا تنشر الإنتاج»). Production frontend remains commit `d28319a`; candidate `bceecc2` untouched.
No changes were made to stock, prices, or `show_prices`.

---

## 1. ما نُفِّذ (ملخص)

1. تم إثبات المشروع مرة أخرى من داخل لوحة Supabase (URL `/project/qkjdyblchfceelnroihe/...`، العنوان «at-silver-store | Supabase»، البطاقة العلوية `main PRODUCTION`).
2. **اكتشاف حرج قبل التنفيذ:** خطة Supabase هي **FREE** — لا توجد نسخ احتياطية سحابية مجدولة ولا PITR (الواجهة: «Free Plan does not include project backups»، و«Point in Time Recovery is a Pro Plan add-on»).
3. لذلك أُنشئت **نسخة احتياطية منطقية داخل قاعدة البيانات** (schema `ats_backup_premigration`) بنسخ جميع جداول `public` الـ15 + تعريفات 14 دالة + 1 trigger + 71 قيداً + 31 فهرساً + 25 سياسة + 2 sequences + 15 مجموعة أعمدة، ثم **تم التحقق من قابليتها للاستعادة** (تطابق md5 لكل الجداول الـ15 + إعادة تنفيذ تعريفات كل الدوال الـ14 داخل معاملة ثم rollback).
4. نُفِّذت الترحيلات الخمسة **واحداً واحداً** بالترتيب المحدد عبر SQL Editor، مع **فحص بعد كل ملف قبل الانتقال للذي يليه**؛ لم يفشل أي ترحيل.
5. بعد الخمسة: `notify pgrst, 'reload schema';` ثم تشغيل `verify-release-schema.sql` → **50 فحصاً، `total_fails = 0`** (بعد إصلاح صلاحية واحدة، تفاصيل §5).
6. أُعيدت اختبارات REST/RLS/RPC/حد المعدل/place_order/المخزون بعد الترحيل — كلها كما هو متوقع (§7).
7. لا نشر. الإنتاج ما زال `d28319a`، والمرشّح `bceecc2` بانتظار موافقة النشر الصريحة.

## 2. النسخة الاحتياطية والتحقق من الاستعادة

| البند | النتيجة |
|---|---|
| خطة المشروع | FREE — لا Backups سحابية، لا PITR |
| Snapshot داخل القاعدة | `ats_backup_premigration` قيد الإنشاء 2026-12-24 ~22:25Z |
| جداول منسوخة | 15 من 15 جدولاً في `public` (`create table … as table public.x`) |
| كائنات تعريفية محفوظة في `ats_backup_premigration._meta_objects` | 14 دالة (pg_get_functiondef)، 1 trigger، 71 قيداً، 31 فهرساً، 25 سياسة، 2 sequence، 15 مجموعة أعمدة |
| حماية النسخة | RLS مفعّل على الجداول الـ16، و`schema revoke from public, anon, authenticated` → `has_schema_privilege` للزوار = false |
| تحقق التطابق | md5 لكل جدول من الجداول الـ15 بين `public` و`ats_backup_premigration` = متطابق (15/15) — داخل DO block أعاد النتيجة `RESTORE_VERIFY_OK tables_checksum_match=15 functions_reapplied=14 (transaction rolled back)` |
| تحقق الاستعادة للتعريفات | إعادة تنفيذ تعريفات الدوال الـ14 داخل المعاملة نجحت ثم rollback (أي أن التعريفات قابلة لإعادة التطبيق) |
| ملاحظة | النسخة داخل نفس القاعدة (تحمي من أخطاء الترحيل، وليست نسخة خارجية ضد فقدان القاعدة — قيد خطة Free) |

## 3. نتيجة كل ترحيل (تنفيذ فعلي عبر SQL Editor)

| # | الملف | نتيجة التنفيذ | نتيجة الفحص بعد التنفيذ |
|---|---|---|---|
| 1 | `202612260900_categories_coupons_audit.sql` | **Success. No rows returned** (ظهر تأكيد «destructive operations» بسبب `drop … if exists` المحروسة، وضُغط Run query) | `category_cols=5`، `coupon_cols=3`، `settings_col=1`، `categories_backfilled=6` (rings→Silver Rings، necklaces→Necklaces & Pendants، bracelets→Bracelets، earrings→Earrings، sets→Silver Sets، men→Men's Accessories)، `admin_activity_logs` موجود، `activity_triggers=5`، `functions=2`، `indexes=2`، `policies=1` |
| 2 | `202612270000_rate_limits_and_inventory.sql` | **Success. No rows returned** | `rpc_rate_limits` و`inventory_movements` موجودان؛ `enforce_fn=1`، `log_inv_fn=1`، `inv_trigger=1` (`products_inventory_log`)، `inv_indexes=2`، `inv_policies=1`، `rls_rate=true`، `rls_inv=true` |
| 3 | `202612270001_place_order_dedupe.sql` | **Success. No rows returned** (تأكيد «destructive operations» بسبب `drop function if exists` المحروسة، وضُغط Run query) | `place_order_count=1`؛ المعاملات كما هي (10 معاملات)؛ `anon_exec=true`؛ `auth_exec=true`؛ جسم الدالة يحتوي `enforce_rate_limit` و`v_line` (تجميع الأسطر المكررة) = true |
| 4 | `202612270002_order_lifecycle.sql` | **Success. No rows returned** (تأكيد «destructive operations» بسبب drop/add constraint، وضُغط Run query) | `orders_status_check` يشمل الآن `returned`؛ `transition_trigger=1` (`orders_status_transition`)؛ `validate_fn=1`؛ جسم `track_order_status` يحتوي `returned` + `inventory_reason` = true |
| 5 | `202612270003_rpc_rate_limits.sql` | **Success. No rows returned** | `check_coupon`: يحتوي `enforce_rate_limit` و`starts_at` = true؛ `track_order`: يحتوي `enforce_rate_limit` و`items` = true؛ صلاحيات execute لـ anon وauthenticated = true |

لم يفشل أي ترحيل، فلم يُوقَف التسلسل.

## 4. إعادة تحميل كاش PostgREST

نُفِّذ: `notify pgrst, 'reload schema';` → **Success. No rows returned**. ثم تأكد REST فوراً أن الكائنات الجديدة ظاهرة (§7).

## 5. سكربت التحقق الشامل verify-release-schema.sql

- التشغيل الأول: **50 فحصاً، `total_fails = 1`** — الفحص الفاشل الوحيد: `grants: log_admin_event executable by authenticated only`؛ السبب المثبت من الكتالوج: `anon` كان لديه EXECUTE مباشر على الدالة موروثاً من **default privileges الخاصة بـSupabase** لحظة إنشاء الدالة (`proacl = {postgres=X, anon=X, authenticated=X, service_role=X}`؛ `pg_default_acl` يمنح anon/authenticated/service_role)، وملف الترحيل 202612260900 استعمل `revoke … from public` فقط ثم `grant … to authenticated` فلم يزل منح anon المباشر.
- الإجراء: `revoke execute on function public.log_admin_event(text,text,text,jsonb) from anon;` → **Success** (أصرح وأضيق صلاحية، ومتوافق مع قصد الترحيل: للإدارة فقط؛ الاستدعاء كزائر كان أصلاً يفشل داخلياً برسالة «غير مصرح»).
- إعادة تشغيل السكربت: **50 فحصاً، `total_fails = 0`، `total_checks = 50`** — تظهر كل الصفوف PASS (أعمدة/جداول/دوال/triggers/فهارس/قيود/RLS/سياسات/صلاحيات/سلامة بيانات).
- ملاحظة توافق: هذا الـrevoke إجراء لاحق على القاعدة (ليس نصاً في ملف الترحيل 202612260900)؛ يُنصح مستقبلاً بإضافته لملف الترحيل في المستودع عند أول commit للتوثيق/الكود (لم يُعدَّل أي ملف في المستودع هذه المهمة).

## 6. Schema Diff — قبل/بعد (على المشروع نفسه)

| العنصر | قبل (22:21Z) | بعد (22:48Z) |
|---|---|---|
| `store_settings.delivery_note` | 42703 غير موجود | موجود، قيمته `''` (200) |
| `coupons.starts_at/max_discount_iqd/per_customer_limit` | 42703 | موجودة (200) |
| `categories.name_en/description_ar/description_en/image_url/updated_at` | 42703 | موجودة؛ `name_en` مُعبّأ للتصنيفات الستة |
| `admin_activity_logs` | 404 PGRST205 | موجود + RLS + سياسة قراءة مدير + فهرسان + 5 triggers |
| `inventory_movements` | 404 PGRST205 | موجود + RLS + سياسة + فهرسان + trigger | 
| `rpc_rate_limits` | 404 PGRST205 | موجود، ممنوع عن anon/authenticated (401 42501) |
| `check_coupon` | إصدار قديم بلا حد | إصدار 202612270003 مع `enforce_rate_limit(60/300ث)` وقواعد `starts_at/max_discount/per_customer_limit` |
| `place_order` | إصدار قديم (22P02) | إصدار 202612270001 (تحقق UUID/كمية قبل أي كتابة، تجميع الأسطر، حد 10/600ث) |
| `track_order_status` / `orders_status_check` / triggers | قديم / 6 حالات / trigger واحد | `returned` مضاف + trigger `orders_status_transition` + `track_order_status` مع إرجاع/إعادة حجز المخزون |
| `log_admin_event` | غير موجودة | موجودة؛ authenticated فقط (‏anon revoke) |
| `enforce_rate_limit` / `log_inventory_movement` / `validate_order_status_transition` / `log_admin_activity` | غير موجودة | موجودة |
| بيانات الجداول | products 133، orders 0، customers 1، coupons 0، settings 1، stock AT-BR-108=5، show_prices=false | **كما هي بالضبط** (plus backfill على عمود categories.name_en الجديد فقط) |

## 7. اختبارات ما بعد الترحيل (REST/سلوك) — 2026-12-24T22:48:39Z

| الاختبار | النتيجة |
|---|---|
| REST: الأعمدة الجديدة | `store_settings?select=delivery_note,show_prices,store_name` → 200 (`delivery_note=""`, `show_prices=false`, `store_name=AT SILVER`)؛ coupons ext → 200؛ categories ext → 200 (6 تصنيفات بأسماء إنجليزية) |
| REST: الجداول الجديدة للزائر | `admin_activity_logs` / `inventory_movements` / `rpc_rate_limits` → **401 / 42501 permission denied** (الجدول موجود والزائر محجوب) |
| RLS (جداول قديمة) | orders / customers / profiles / product_reviews كزائر → 0 صفوف (كما قبل) |
| RPC check_coupon | كود غير صالح → 200 `{valid:false,"كود الخصم غير صالح"}` (النص العربي سليم) |
| Rate Limiting فعلي | 70 استدعاء متزامنًا لنفس الهاتف → **59 نجاحاً + 11 رفضاً** برسالة `محاولات كثيرة، حاولي مرة أخرى بعد قليل` (P0001/400) — الحد 60/300ث يعمل |
| place_order (نسخة جديدة) | `product_id: "not-a-uuid"` → 400 `P0001: إحدى القطع غير صالحة` (بدلاً من 22P02 القديم)؛ `quantity:"0"` → 400 `P0001: كمية المنتج غير صالحة` — الفحص قبل أي كتابة؛ كلا الاستدعاءين تراجع (لا تغيير بيانات) |
| track_order | طلب وهمي → 400 `P0001: لم نعثر على طلب بهذه البيانات` (سلوك صحيح) |
| log_admin_event كزائر | 401 `42501 permission denied for function log_admin_event` (بعد الـrevoke) |
| منع الزائر من الكتابة | PATCH على المنتج لتعيين المخزون 999 → 200 `[]` (0 صف)؛ POST كوبون كزائر → 401 `42501 RLS violation` |
| المخزون | `AT-BR-108` = 5، السعر 45,000، نشط=true — قبل وبعد دون تغيير |
| سلامة البيانات (SQL) | products=133، orders=0، customers=1، coupons=0، settings=1، admin_activity_logs=0، inventory_movements=0، rpc_rate_limits=1 صف (أثر اختبار الحد للهاتف 07712345000 في bucket check_coupon — غير ضار) |
| show_prices | false — لم يتغير |

## 8. ملاحظات تنفيذ وشفافية

- **لم تُنفَّذ أي ترحيلات جزئية:** كل ملف نُفِّذ كاملاً في استعلام واحد وأعطى «Success. No rows returned»، وفحص الكائنات بعد كل ملف جاء مطابقاً.
- **رسالتا «Unable to run query: Connection string is missing»** ظهرتا مرتين عند فتح تبويب استعلام جديد وضغط Run فوراً (مشكلة عابرة في اللوحة قبل تهيئة الاتصال) — أُعيد الضغط ونُفِّذ الاستعلام بنجاح؛ لم يترتب على ذلك أي تنفيذ جزئي.
- انقطاع/عودة تبويب المتصفح إلى صفحته الرئيسية بين النداءات (سلوك أداة المتصفح) لم يؤثر على التنفيذ؛ كل استعلام أُعيد فتحه/تأكيده ونتيجته مقروءة من اللوحة.
- حوارا التأكيد «destructive operations» في الملفين 1 و3 (بسبب `drop … if exists` / `drop constraint` / `drop trigger` المحروسة) تم تأكيدهما بعد مراجعة أنهما ليسا حذف بيانات.
- **النسخة الاحتياطية داخل القاعدة باقية** باسم `ats_backup_premigration` (غير معرّضة عبر الـAPI: revoke + RLS)؛ يمكن للمالك إزالتها لاحقاً عند الرغبة.
- لم يُغيَّر أي ملف في المستودع في هذه المهمة (فقط هذا التقرير أُضيف في شجرة العمل، غير مُودَع، حفاظاً على `bceecc2` كـSHA قابل للنشر).
- لم يُنشر أي إصدار، ولم تُغيَّر بيانات المخزون/الأسعار/`show_prices`.

## 9. ما تبقى من شروط الإطلاق

| الشرط | الحالة |
|---|---|
| نسخة احتياطية موثّقة | ✅ تم (Snapshot داخل القاعدة + تحقق استعادة) — يُستحسن لاحقاً نسخة خارجية/خطة Pro (قيد خطة Free) |
| الترحيلات الخمس مطبقة | ✅ 5/5 |
| مخطط Supabase متحقق منه (SQL + REST + سلوك) | ✅ 50/50 PASS، `total_fails=0` |
| RLS سليمة | ✅ للقديم والجديد (الجدولان الإداريان للإدارة فقط؛ `rpc_rate_limits` مغلق تماماً للزوار) |
| الإنتاج على SHA المعتمد `bceecc2` | ⏳ **لم يُنشر** — بانتظار موافقة المالك الصريحة على النشر (طبقاً للسياسة: موافقة التشخيص/الإصلاح ليست موافقة نشر) |
| نشر + فحوص ما بعد النشر (Production SHA، CSP/ترويسات، login، admin CRUD، إدارة المنتجات/التصنيفات/المخزون/الكوبونات/الإعدادات) | ⏳ بعد النشر |
| اختبار الطلب الحقيقي المعتمد (`AT-BR-108`، «طلب اختبار — AT SILVER» 45,000 د.ع) + التحقق من orders/order_items/الإدارة/المخزون/التتبع/عدم التكرار | ⏳ بعد النشر (الموافقة عليه قائمة سابقاً) |
| الدومين `at-silver.store` وSSL | ⏳ DNS ما زال Hostinger parking (إجراء مالك) |
| تدوير كلمة مرور المدير + تنظيف `SEED_ADMIN_*` | ⏳ إجراء مالك |
| `show_prices` | بقي `false` (قرار منفصل لاحقاً) |

## 10. المخاطر المتبقية

1. خطة Free: لا نسخ سحابية/PITR؛ النسخة الحالية داخل القاعدة فقط (تحمي من أخطاء المخطط، لا من فقدان القاعدة).
2. فرق بسيط بين القاعدة والملفات: `revoke execute … from anon` على `log_admin_event` طُبِّق في القاعدة ولم يُضف لملف الترحيل بعد (يُنصح بإضافته في commit لاحق).
3. قيد معروف في حد المعدل: `place_order`/`track_order` الدالتان ترفعان استثناءً بعد `enforce_rate_limit`؛ الاستثناء يتراجع معاملة الإدراج فيُلغى عدّ المحاولة الفاشلة (يبقى الحد فعّالاً للمسارات الناجحة و`check_coupon`). موثق سابقاً.
4. صف أثر اختبار في `rpc_rate_limits` (bucket `check_coupon`، هاتف 07712345000) — غير ضار.
5. بعد الترحيل، لوحة الإدارة في الإنتاج الحالية (`d28319a`) يفترض أن حفظ الإعدادات/الكوبونات/التصنيفات صار يعمل الآن على المخطط الجديد — **لم يُختبر كتابةً بعد** (يتطلب كتابة إدارية/موافقة الاختبار بعد النشر).
6. الإنتاج ما زال على `d28319a` بلا CSP/ترويسات أمنية جديدة وبلا دومين رسمي حتى النشر وتعديل DNS.

## 11. الخلاصة

- **قاعدة البيانات: جاهزة ومتحقق منها بالكامل (50/50 PASS).**
- **الإنتاج: لم يُنشر بعد** (حسب التعليمات) — بانتظار موافقة المالك الصريحة على نشر `bceecc2` (Commit: `bceecc260da12e64abb878df2b57e7123d71c5c0`؛ Build/Preview ID: `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif`؛ خطة التراجع: إعادة نشر/ترويج `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` على `d28319a`).
