# AT SILVER — PRODUCTION DATABASE RECOVERY REPORT

Mission: AT SILVER — PRODUCTION DATABASE BLOCKER ELIMINATION
Project checked: Supabase `qkjdyblchfceelnroihe` (production, linked to Vercel project `at.silver`)
Timestamps: UTC, from browser `new Date().toISOString()` during this session (2026-12-24T22:18Z – 22:24Z; local time 2026-12-25)
Mode: non-destructive diagnosis only. No SQL execution path exists for the agent (publishable key only, no DB/SQL credentials, no Supabase MCP), so nothing was executed on the database and nothing was deployed. Only report files were written locally (uncommitted; `origin/main` and SHA stay `bceecc2`).

---

## 1. ملخص المشكلة الأصلية

بعد إشعار المالك السابق بأن الترحيلات الخمسة «نُفِّذت الآن»، أظهر فحص REST على مشروع الإنتاج أن جميع كائنات الترحيلات غائبة (أعمدة 42703، جداول PGRST205)، وأن `check_coupon` ما زالت تعمل بالإصدار القديم. المهمة: تحديد السبب الجذري بدليل قابل لإعادة التحقق (وليس مجرد استنتاج من REST)، تجهيز الإصلاح الدقيق، والتحقق من السلامة قبل أي نشر.

الحالة المُثبتة في هذه المهمة (2026-12-24T22:21–22:24Z):

| الحقيقة | القيمة |
|---|---|
| الإنتاج (Vercel) | `d28319a` عبر `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` — لم يتغير |
| المرشح | `bceecc2` — معاينة `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif` READY، CI ناجح |
| `AT-BR-108` | المخزون 5، السعر 45,000 د.ع، نشط |
| `show_prices` | `false` — لم يتغير |
| الترحيلات الخمسة على PostgreSQL للإنتاج | غير مطبقة (أدلة أدناه) |
| `check_coupon` | الإصدار القديم (202612250001) |

## 2. السبب الجذري (Root Cause)

**السبب الجذري: الترحيلات الخمسة غير موجودة في قاعدة بيانات PostgreSQL لمشروع الإنتاج `qkjdyblchfceelnroihe` — وليست مشكلة PostgREST Schema Cache.**

الأدلة السلوكية المثبتة (تستهدف PostgreSQL مباشرة وليس طبقة الكاش):

1. **اختبار حد المعدل على `check_coupon` (2026-12-24T22:22:34Z):** 70 استدعاءً متزامناً لـ`rpc/check_coupon` بالرمز `AT-PROBE-NOEXIST` والهاتف `07712345678` والمجموع 1000 → **70/70** أعادت `{"valid": false, "message": "كود الخصم غير صالح"}` و**صفر** أخطاء حد معدل.
   - في إصدار 202612270003 تستدعي الدالة `enforce_rate_limit('check_coupon', phone, 60, 300)` قبل التحقق؛ الحد 60 في 300 ثانية، وكان يجب أن ترفض الاستدعاءات بعد الستين برسالة «محاولات كثيرة، حاولي مرة أخرى بعد قليل».
   - `CREATE OR REPLACE FUNCTION` يحافظ على OID الدالة؛ لذا لو كان الجسم الجديد مطبقاً في PostgreSQL لكان PostgREST ينفّذ الجسم الجديد حتى مع كاش مخطط قديم. عدم ظهور أي حد معدل يثبت أن **الجسم القديم (202612250001) هو المُنفَّذ فعلياً في القاعدة**.
2. **اختبار `place_order` (2026-12-24T22:22:34Z):** استدعاء `rpc/place_order` بمنتج `product_id: "not-a-uuid"` (وبقية الحقول صالحة) → استجابة 400 بالرمز `22P02` «invalid input syntax for type uuid: "not-a-uuid"».
   - إصدار 202612270001 يتحقق من صيغة UUID قبل أي تحويل ويرفع `P0001` بالرسالة العربية «إحدى القطع غير صالحة» (وكان سيستدعي `enforce_rate_limit` أولاً).
   - الخطأ `22P02` يطابق حرفياً الإصدار القديم 202612250001 (سطر 60: `where id=(v_item->>'product_id')::uuid`).
   - الاستدعاء فشل وتراجع بالكامل؛ لم يُنشأ أي صف (تحقق: المخزون بقي 5).
3. **كل كائنات الترحيلات غائبة عن PostgREST** (تفاصيل §5) بما يتوافق مع الجسمين القديمين.

**نفي الفرضيات:**

| الفرضية | النتيجة | الدليل |
|---|---|---|
| مشكلة PostgREST schema cache فقط | **مرفوضة** | الجسمان القديمان يعملان في PostgreSQL (اختبار الحد + 22P02)؛ الكاش لا يفسّر السلوك القديم |
| الفحص يستهدف مشروعاً/بيئة خطأ | **مرفوضة لفحوصنا** | Vercel env `VITE_SUPABASE_URL` = `https://qkjdyblchfceelnroihe.supabase.co` (production+preview)؛ متصفح الإنتاج أجرى 20 طلباً فعلياً إلى `qkjdyblchfceelnroihe.supabase.co`؛ معاينة `bceecc2` أجرت 6 طلبات لنفس المضيف (§3) |
| نُفِّذت على مشروع Supabase آخر (خطأ بشري) | **محتملة ولا يمكن استبعادها من طرفي** | لا أستطيع سرد مشاريع حساب Supabase؛ تتطلب تأكيد المالك لـ Reference ID في لوحة التحكم |
| نُفِّذت لكن فشلت/تراجعت كدفعة واحدة في SQL Editor | **محتملة ومتوافقة** | لو ألصق المالك الملفات الخمسة في استعلام واحد وفشل أحدها، يتراجع كل شيء ولا يبقى أثر (وهو مطابق للمشاهدة) |
| نُفِّذت فعلاً ووُجدت في PG لكن REST قديم فقط | **مرفوضة** | نفس دليل الفرضية الأولى |
| تطبيق جزئي لبعض الملفات فقط | **غير مستبعد بالكامل بالـ REST/السلوك** | `place_order` (001) و`check_coupon` (003) مؤكد أنهما القديمان؛ 900/000/002 لا يمكن إثبات غيابهما عن pg_catalog إلا بتشغيل سكربت التحقق من SQL Editor؛ كل الملفات idempotent فخطة الإصلاح واحدة |

## 3. مشروع Supabase الذي تم فحصه (إثبات الهوية)

| البند | الدليل |
|---|---|
| Vercel project | `at.silver` — `prj_ElcZGlWAht6w0Y0SWD1As8T8Yjjp` — team `team_W8lMI3zdfMaOzq8MuvkP2aYB` |
| `VITE_SUPABASE_URL` | `plain`، target = production + preview، القيمة `https://qkjdyblchfceelnroihe.supabase.co` (id `dQT3c37hFlhGP2Mj`) |
| `VITE_SUPABASE_ANON_KEY` | `plain` (publishable — مفتاح المتصفح العام)، target = production + preview (id `fiuqyLC6zdjmGAsW`)؛ القيمة غير مسجلة في هذا التقرير |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | `sensitive`، القيمة فارغة، target = production، تعليق «Seed finished; value cleared» (المعرّفان `AF6hrUeNwb04xEXK` / `BO8ikkneVzyUECFX`) |
| متغيرات إضافية / مخفية / مرتبطة بفرع | لا شيء: `hiddenProductionEnvCount = 0`، ولا متغيرات preview/فرع مختلفة |
| سلوك الإنتاج الفعلي | صفحة `atsilver.vercel.app` أجرت 20 طلباً إلى `qkjdyblchfceelnroihe.supabase.co` (22:22:34Z)، وتعرض 133 منتجاً نشطاً مطابقة تماماً لـ REST من نفس المشروع |
| سلوك المعاينة `bceecc2` | أجرت 6 طلبات إلى `qkjdyblchfceelnroihe.supabase.co` (22:24:10Z)، 133 منتجاً |
| كل الفحوص في هذه المهمة | استهدفت base `https://qkjdyblchfceelnroihe.supabase.co/rest/v1/` فقط |

**الخلاصة:** هوية المشروع مثبتة: التطبيق (إنتاجاً ومعاينة) وكل الفحوص تستهدف `qkjdyblchfceelnroihe`؛ لا توجد بيئة بديلة أو مشروع آخر مرتبط بـ Vercel.

## 4. حالة كل ترحيل

| # | الملف | الغرض والكائنات | الاعتماديات | هل سبق تنفيذه؟ | آمن لإعادة التنفيذ؟ | مدمر؟ | تعارض مع المخطط الحالي؟ |
|---|---|---|---|---|---|---|---|
| 1 | `202612260900_categories_coupons_audit.sql` | أعمدة: `categories` (name_en, description_ar, description_en, image_url, updated_at + backfill أسماء إنجليزية للتصنيفات الستة)، `coupons` (starts_at, max_discount_iqd, per_customer_limit)، `store_settings.delivery_note`؛ جدول `admin_activity_logs` + فهرسان + RLS (قراءة مدير) + revoke/grant؛ دالتا `log_admin_activity` و`log_admin_event`؛ 5 triggers `admin_activity_*` | الجداول الأساسية من 202612200001 | **لا** — الكائنات غائبة عن REST؛ و`place_order`/`check_coupon` القديمتان تعملان في PG (لا يمكن وجود هذه الملفات كاملة) | نعم — كل العبارات محمية (`if not exists` / `create or replace` / `drop … if exists`) والـbackfill محصور بـ`where name_en is null` | لا — لا DROP TABLE/COLUMN/DELETE/TRUNCATE | لا — الكائنات غير موجودة؛ أسماء/تواقيع غير متعارضة |
| 2 | `202612270000_rate_limits_and_inventory.sql` | جدول `rpc_rate_limits` (revoke من anon/authenticated)؛ `enforce_rate_limit(text,text,integer,integer)` (revoke از anon/auth)؛ جدول `inventory_movements` + فهرسان + RLS قراءة مدير؛ `log_inventory_movement`؛ trigger `products_inventory_log` على `products` | جداول أساسية | **لا** (لا يوجد الجدولان في REST؛ والسلوك القديم) | نعم (idempotent) | لا | لا |
| 3 | `202612270001_place_order_dedupe.sql` | `drop function if exists` ثم `create or replace place_order(...)` — تجميع الأسطر المكررة، تحقق UUID/كمية، قفل مرتب، رقم صحيح للهاتف/المحافظة، حد معدل 10/600ث، قواعد الكوبون الكاملة (starts_at, max_discount, per_customer_limit, once_per_customer, min_order, free shipping)، سبب حركة المخزون؛ revoke/grant | `enforce_rate_limit` و`inventory_movements` (270000)، أعمدة `coupons` (900) | **لا** — الدليل: `place_order` في PG هو القديم (22P02) | نعم (الملف نفسه يبدأ بـdrop if exists ثم create؛ لا يمسّ بيانات) | لا يمسّ بيانات؛ يزيل/يعيد تعريف الدالة فقط داخل الملف | لا |
| 4 | `202612270002_order_lifecycle.sql` | استبدال قيد `orders_status_check` ليشمل `returned`؛ دالة+trigger `orders_status_transition` (مصفوفة انتقالات صارمة)؛ استبدال `track_order_status` (إرجاع/إعادة حجز المخزون عند cancel/return + سجل الحالات) | يستفيد من `app.inventory_reason` (270000) للسجل | **لا (مرجّح جداً)** — القيد القديم غير قابل للاستعلام عبر REST؛ التأكيد النهائي بسكربت التحقق؛ عدم وجود أي كائن آخر من السلسلة يدعم غيابه | نعم — بشرط ألا توجد صفوف `orders` بحالة خارج القائمة الجديدة؛ لوحة الإدارة (قراءة فقط) أظهرت 0 طلبات | لا (استبدال قيد فقط) | لا — مصفوفة الحالات الحالية `new/confirmed/processing/shipped/delivered/cancelled` ضمن القائمة الجديدة |
| 5 | `202612270003_rpc_rate_limits.sql` | استبدال `check_coupon` (حد معدل 60/300ث + قواعد starts_at/max_discount/per_customer_limit/once_per_customer) واستبدال `track_order` (حد 20/300ث + إرجاع `items`)؛ revoke/grant | `enforce_rate_limit` (270000) وأعمدة `coupons` (900) | **لا** — الدليل القاطع: 70 استدعاء `check_coupon` بلا حد معدل | نعم (`create or replace`) | لا | لا |

ملاحظة تنفيذ: الترحيل 3 و5 يستخدمان `create or replace` فوق دالة موجودة؛ يجب الالتزام بالترتيب 1→2→3→4→5 لأن 3/5 يعتمدان على كائنات 2 و1 (PL/pgSQL ينشئ الدالة حتى لو كان الجسم يشير لدالة مفقودة، لذا الخطأ قد يظهر لاحقاً في وقت التشغيل — لذلك الترتيب إلزامي).

## 5. Schema Diff (المتوقع مقابل المرصود)

مصادر المقارنة:
- **ملفات SQL في المستودع** (على `bceecc2`) — قُرئت كاملة.
- **REST/PostgREST schema cache** عبر مفتاح publishable (22:21:47Z) — كل الجداول/الأعمدة/الدوال المستدعاة.
- **PostgreSQL الفعلي**: غير قابل للاستعلام المباشر من الطرفية المتاحة (لا مفاتيح قاعدة بيانات ولا CLI؛ وحتى OpenAPI root لـPostgREST يرفض المفتاح المنشور: 401 «Secret API key required»). تم الاستدلال عليه باختبارات سلوكية (حد المعدل و22P02) وبمقارنة رسائل الأخطاء؛ التحقق الكامل من pg_catalog عبر `/scratchpad/verify-release-schema.sql` من SQL Editor.
- **سجل الترحيلات** (`supabase_migrations.schema_migrations`): غير متاح؛ كما أن التنفيذ من SQL Editor لا يُسجَّل فيه أصلاً.

| العنصر | المتوقع (ملفات المستودع) | المرصود عبر REST | الدليل على PostgreSQL | التصنيف |
|---|---|---|---|---|
| `store_settings.delivery_note` | عمود text not null default '' | 400 / 42703 «column does not exist» | — | **MISSING** |
| `coupons.starts_at` | timestamptz | 400 / 42703 | — | **MISSING** |
| `coupons.max_discount_iqd` / `per_customer_limit` | bigint/int + check | 400 / 42703 (نفس الاستعلام) | — | **MISSING** |
| `categories.name_en` (+ description_ar, description_en, image_url, updated_at) | أعمدة + backfill | 400 / 42703 | — | **MISSING** |
| `admin_activity_logs` | جدول + RLS + فهارس | 404 / PGRST205 «not in schema cache» | لا كائن يعتمد عليه ظهر؛ SQL catalog عبر السكربت | **MISSING** |
| `inventory_movements` | جدول + RLS + trigger `products_inventory_log` | 404 / PGRST205 | نفس ما سبق | **MISSING** |
| `rpc_rate_limits` | جدول بلا صلاحيات للزوار | 404 / PGRST205 | لو كان الجدول موجوداً لكان `enforce_rate_limit` موجوداً؛ و`check_coupon` القديمة لا تستدعيه | **MISSING** |
| `check_coupon` | إصدار 202612270003 (حد 60/300ث + قواعد جديدة) | 200 قديم السلوك | **70 استدعاء متزامناً بلا أي حد معدل** → الجسم القديم هو المُنفَّذ | **CONFLICT (إصدار قديم)** |
| `place_order` (عنصر إضافي) | إصدار 202612270001 (تحقق UUID برسالة «إحدى القطع غير صالحة») | — | استجابة `22P02` على `not-a-uuid` = الجسم القديم | **CONFLICT (إصدار قديم)** |
| `orders_status_check` يشمل `returned` | قيد جديد | لا يُستعلم عبر REST | — | **UNKNOWN** (سكربت التحقق) |
| Triggers/Policies/Grants الجديدة | `admin_activity_*`، `products_inventory_log`، `orders_status_transition`، سياسات الجدولين، revoke/grant | — | تابعة لجداول/دوال غائبة | **MISSING** |
| عناصر الأساس (حتى 202612260001) | موجودة | 200: `orders` (gift_wrap, admin_note, coupon_code…)، `product_reviews.admin_reply`، `coupons` (once_per_customer, min_order_iqd, usage_limit, used_count)، `products` (weight_g, size, compare_at_iqd)، `order_status_history` | — | **PRESENT** |

## 6. الإصلاحات المنفذة

**لا شيء على قاعدة البيانات.** لا أملك وسيلة تنفيذ SQL على Supabase (مفتاح publishable فقط؛ لا CLI ولا صلاحيات قاعدة بيانات ولا Supabase MCP). لم أنفّذ `NOTIFY pgrst, 'reload schema';` لأنه (أ) يحتاج SQL Editor، و(ب) غير مُجدي الآن لأن الكائنات غير موجودة أصلاً في PostgreSQL.

لم يُنشر أي إصدار، ولم تُعدَّل أي بيانات أو إعدادات إنتاجية. التغيير الوحيد: هذا التقرير (ملف جديد في شجرة العمل، غير مُودَع).

**خطة الإصلاح الدقيقة (للمالك، بعد نسخة احتياطية موثّقة الاستعادة):**

1. **نسخة احتياطية + اختبار استعادة** (Supabase Dashboard → Database → Backups، أو `pg_dump` يدوي، ثم استعادة إلى مشروع/قاعدة اختبار والتأكد من الجداول والصفوف). لا تنفيذ بدون استعادة ناجحة.
2. **تأكيد المشروع:** في Supabase Dashboard، Project Settings → General → Reference ID يجب أن يكون `qkjdyblchfceelnroihe` (وليس مشروعاً آخر).
3. **تشغيل الملفات الخمسة واحداً واحداً** بالترتيب من SQL Editor (نسخ كامل محتوى الملف لكل استعلام والضغط على Run وانتظار «Success. No rows returned»؛ لا تلصق الخمسة في استعلام واحد حتى لا يتراجع كل شيء عند أي خطأ):
   `202612260900` → `202612270000` → `202612270001` → `202612270002` → `202612270003`
   إن ظهر أي خطأ: توقفي وأرسلي رسالة الخطأ حرفياً (نفس الملف — محتواه على GitHub: https://github.com/aldaeny/AT-Silver/tree/main/supabase/migrations).
4. **تحديث كاش المخطط:** `notify pgrst, 'reload schema';` (آمن وغير مدمر).
5. **سكربت التحقق:** تشغيل `/scratchpad/verify-release-schema.sql` كاملاً؛ يجب أن يعيد `total_fails = 0` وكل الصفوف PASS. أي FAIL يوقف المتابعة.
6. **إشعاري بالنتيجة** → أتحقق من جانب REST/السلوك (تفاصيل §7) ثم أُعدّ تقرير GO للنشر مع طلب موافقة صريحة على النشر.

## 7. الاختبارات ونتائجها

| الاختبار | النتيجة | الدليل / الوقت (UTC) |
|---|---|---|
| SQL Schema Verification | **BLOCKED** (يتطلب SQL Editor) | السكربت جاهز: `/scratchpad/verify-release-schema.sql` |
| REST API Verification | **FAIL** | 22:21:47Z: delivery_note/starts_at/name_en = 42703؛ admin_activity_logs/inventory_movements/rpc_rate_limits = 404 PGRST205 |
| RPC Function Verification | **FAIL** | 22:22:34Z: `check_coupon` قديمة (70/70 بلا حد معدل)؛ `place_order` قديمة (22P02)؛ `track_order` تعمل بالنسخة القديمة (P0001 متوقع في فحص سابق) |
| RLS Verification (الجداول الحالية) | **PASS** | 22:21:47Z: anon على orders/customers/coupons/profiles/product_reviews/stock_alerts/customer_addresses/customer_carts = 0 صفوف؛ products = 133؛ store_settings = صف |
| Anonymous Access Verification | **PASS** | 22:22:34Z: محاولة anon لتعديل مخزون المنتج إلى 999 → 200 مع `[]` (0 صف مُعدَّل) والمخزون بقي 5؛ إدخال كوبون كزائر → 401 42501 RLS violation؛ إدخال طلب كزائر → 401 42501 |
| Admin Permissions Verification | **BLOCKED** | تحتاج بيانات دخول المدير (لا أدخل كلمات مرور هنا)؛ اختبار الكتابة الإدارية عملية محمية على بيانات الإنتاج |
| Inventory Integrity | **PASS لحالة المخزون الحالية** | `AT-BR-108` = 5 (قبل وبعد فحوص الكتابة الفاشلة)، 45,000 د.ع، نشط — لم يتغير؛ فحص `stock_quantity < 0` ضمن سكربت SQL |
| Coupon Validation | **PASS للسلوك القديم / FAIL للإصدار الجديد** | كود غير صالح → `{valid:false,"كود الخصم غير صالح"}`؛ حد المعدل الجديد غير موجود |
| Database Error Verification | **PASS** | الأخطاء أعادت رموزاً صحيحة متوقعة: 42703 (عمود مفقود)، PGRST205 (جدول غير موجود)، 42501 (RLS)، 22P02 (ترويسة UUID)، P0001 (استثناء RPC) — أي أن قفزات REST ليست «نجاحاً كاذباً» بل فشلاً واضحاً |
| CI على `bceecc2` | **PASS** | فحص Vercel (Deployment completed) |
| Build | **PASS** | معاينة `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif` READY؛ بناء FreeMilk للمرشح ناجح (32 اختباراً + tsc + vite) |
| اختبارات التطبيق على معاينة `bceecc2` | **PASS لما هو متاح** | 22:24:10Z: `lang=ar` `dir=rtl`، 133 بطاقة، 138 صورة بلا صور مكسورة، بلا تجاوز أفقي، شريط الأسعار «السعر عند الطلب» (show_prices=false)، اتصال بـ`qkjdyblchfceelnroihe.supabase.co`؛ صفحة `/admin` تعرض بوابة الدخول (بريد/كلمة مرور/دخول) — حماية الدخول سليمة |
| تسجيل الدخول/الخروج وإدارة المنتجات/التصنيفات/المخزون/الكوبونات على المرشح | **BLOCKED** | لا بيانات دخول مدير متاحة لي، وأي كتابة إدارية من المعاينة تمسّ قاعدة الإنتاج المحمية — تتطلب جلسة المالك/موافقة |
| Console/Network errors capture | **NOT RUN متعذر آلياً** | لا أداة لالتقاط console في هذا المتصفح؛ الفحص البصري/الشبكي للصفحة سليم (0 صور مكسورة، 0 تجاوز) |
| ESLint / Playwright / Lighthouse / npm audit | **NOT RUN** | غير متوفرة في هذه البيئة |

نتائج اختبار الحد المعدل مطلوب إعادة تأكيدها بعد الإصلاح (سيصبح 60 نجاحاً ثم رفض عند 61 خلال 300 ثانية).

## 8. حالة RLS

- **الجداول الحالية (PASS):** anon يحصل على 0 صفوف من orders، customers، coupons، profiles، product_reviews، stock_alerts، customer_addresses، customer_carts؛ products = 133 صفاً عاماً؛ store_settings = صف واحد. محاولات الكتابة كزائر مرفوضة (42501) أو تُحدِّث 0 صف (PATCH على products، والمخزون بقي 5).
- **الجداول الجديدة (غير مُقيَّمة بعد):** `admin_activity_logs` — RLS مفعّل + سياسة select لـ authenticated بشرط `is_store_admin()` + revoke anon؛ `inventory_movements` — نفس النمط؛ `rpc_rate_limits` — revoke كامل من anon/authenticated. ستتحقق آلياً عبر سكربت SQL (فحوص `pg_policies`/`pg_class.relrowsecurity`/`has_table_privilege`/`has_function_privilege`) ثم عبر REST.
- لا تعطيل أو تخفيف لأي سياسة.

## 9. حالة المخزون

| العنصر | القيمة | الدليل |
|---|---|---|
| `AT-BR-108` («سوار أطفال فضة») | المخزون 5، السعر 45,000 د.ع، نشط | REST 22:21:47Z و22:22:34Z (بعد محاولات الكتابة الفاشلة) |
| أي تعديل على المخزون | لا شيء | لا توجد صلاحية كتابة مستخدمة؛ محاولة anon لتعديل المنتج أُلغيت بـRLS؛ استدعاء `place_order` التشخيصي فشل وتراجع |

## 10. حالة show_prices

`false` — لم يتغير (REST 22:21:47Z: `{"show_prices":false,"store_name":"AT SILVER"}`). لا تعديل مقصود ولا غير مقصود.

## 11. نسخة الإنتاج الحالية

- Commit: `d28319af78c1b7f9e3b2cb4dd8607f57c26fd38b`
- Deployment: `dpl_GbzuyNorcSYPh8dbrBUnzki7dKZj` (production، READY)
- Alias: https://atsilver.vercel.app
- لم يُنشر شيء في هذه المهمة؛ لا يوجد أي إصدار إنتاجي جديد.

## 12. النسخة المرشحة

- Commit: `bceecc260da12e64abb878df2b57e7123d71c5c0` (`origin/main`، CI ناجح)
- Build/Deployment ID (Preview، READY): `dpl_FBYnEJvfXR7j6qXVhPdKHWFLtCif` — https://atsilver-aa9ir0k9m-zaid-e374.vercel.app
- Vercel inspector: https://vercel.com/zaid-e374/at.silver/FBYnEJvfXR7j6qXVhPdKHWFLtCif

## 13. المخاطر المتبقية

1. **عاجل:** الترحيلات الخمسة غير مطبقة → حفظ الإعدادات/الكوبونات/التصنيفات في لوحة الإدارة يفشل في الإنتاج حالياً (الواجهة المنشورة تكتب أعمدة مفقودة).
2. لا نسخة احتياطية مؤكدة الاستعادة قبل أي تغيير بنيوي (شرط إلزامي قبل التنفيذ).
3. النشر مؤجل بانتظار اكتمال البوابة + موافقة مالك صريحة منفصلة على النشر (سياسة هذه المهمة).
4. الدومين الرسمي `at-silver.store` ما زال Hostinger Parked؛ لا SSL لـVercel بعد.
5. كلمة مرور المدير لم تُدوَّر؛ مفتاحا `SEED_ADMIN_*` الفارغان ما زالا موجودين.
6. تحقق pg_catalog الكامل (triggers/indexes/constraints/policies) يتطلب تشغيل سكربت التحقق من SQL Editor — لا أستطيع تنفيذه من الطرفية المتاحة.
7. `delivery_fees` لكل المحافظات = 0 حالياً (إعداد مالك، يؤثر على إجماليات الطلب).
8. أدوات غير متاحة هنا: ESLint، Playwright، Lighthouse، npm audit، التقاط Console آلي.

## 14. قرار GO/NO-GO

**NO-GO** (بوابة الإطلاق غير مجتازة).

| شرط §8 | الحالة |
|---|---|
| 1. تطابق مشروع Supabase الإنتاجي | PASS — `qkjdyblchfceelnroihe` مثبت (Vercel + حركة الشبكة) |
| 2. نجاح جميع الترحيلات المطلوبة | **FAIL** — 0/5 مطبقة على PostgreSQL |
| 3. نجاح اختبارات Schema وREST وRPC | **FAIL** — REST 42703/PGRST205، RPC قديمة |
| 4. سلامة RLS | PASS للجداول الحالية؛ الجداول الجديدة BLOCKED |
| 5. نجاح اختبارات الوظائف الحرجة | **FAIL/BLOCKED** — كتابة لوحة الإدارة معطلة قبل الترحيلات؛ اختبارات دخول/CRUD محجوبة |
| 6. سلامة المخزون والبيانات | PASS (المخزون 5 والسعر 45,000 دون تغيير؛ RLS تمنع الزائر) |
| 7. نجاح CI | PASS (`bceecc2`) |
| 8. نجاح Build | PASS (معاينة `bceecc2` READY + بناء الاختبارات) |
| 9. عدم وجود أخطاء P0/P1 | **P1 مفتوح** — فجوة المخطط تُعطّل حفظ لوحة الإدارة |
| 10. نسخة احتياطية قابلة للتحقق | **FAIL/BLOCKED** — لم تُنشأ/تُتحقق بعد |

## 15. الخطوة الوحيدة المتبقية

**إجراء المالك (وحيد ومحدد):** في مشروع Supabase `qkjdyblchfceelnroihe` (بعد تأكيد Reference ID): نسخة احتياطية + اختبار استعادة → تشغيل الملفات الخمسة **واحداً واحداً** بالترتيب `202612260900` → `202612270000` → `202612270001` → `202612270002` → `202612270003` → ثم `notify pgrst, 'reload schema';` → ثم تشغيل `/scratchpad/verify-release-schema.sql` وإرسال `total_fails` (يجب 0) وإخباري.

بعد ذلك (من طرفي، بلا حاجة لعمل إضافي من المالك في التشخيص): أُعيد فحوص REST والسلوك (ظهور الأعمدة/الجداول، اختبار حد `check_coupon` بعد 61 استدعاءً، اختبار `place_order` برسالة UUID الجديدة)، أُصدر تقرير GO مع SHA `bceecc2` وBuild ID وخطة النشر والتراجع، وأنتظر **موافقة المالك الصريحة المنفصلة على نشر الإنتاج**، ثم أنشر وأتحقق من Production SHA الفعلي.

---

### روابط وأدلة إضافية

- تقرير المهمة السابق: `reports/PRODUCTION_RELEASE_MISSION.md` (§9–§11)
- سكربت التحقق: `/scratchpad/verify-release-schema.sql`
- ملفات الترحيلات: `supabase/migrations/` على `bceecc2`
- قاعدة الفحص: `https://qkjdyblchfceelnroihe.supabase.co/rest/v1/` (مفتاح publishable العام فقط؛ لا أسرار في هذا التقرير)
- Vercel env proof: `vercel__filter_project_envs` على `prj_ElcZGlWAht6w0Y0SWD1As8T8Yjjp` (22:21Z)


---

## 16. تحديث (2026-12-24 22:25Z–22:49Z) — أُزيل العائق ونُفِّذت الترحيلات الخمسة

نُفِّذت الترحيلات الخمسة فعلياً على `qkjdyblchfceelnroihe` عبر SQL Editor (بجلسة المالك في المتصفح) واحداً واحداً بالترتيب، مع فحص بعد كل ترحيل، ثم `notify pgrst, 'reload schema'`، ثم `verify-release-schema.sql` → **50 فحصاً، `total_fails = 0`**. أُنشئت نسخة احتياطية داخل القاعدة (`ats_backup_premigration`) وتم التحقق من قابليتها للاستعادة. لم يُنشر أي إصدار (الإنتاج ما زال `d28319a`) ولم تُغيَّر بيانات المخزون/الأسعار/`show_prices`.

التفاصيل الكاملة والأدلة: `reports/MIGRATION_EXECUTION_REPORT.md`.
