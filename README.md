# Afrah - نظام حجز قاعات الأفراح

نظام ويب لإدارة حجز قاعة أفراح: العميل يحجز يومه من الموقع، والأدمن يتابع الطلبات والدفعات والتقارير من لوحة التحكم. الواجهة عربية بالكامل (RTL) والعملة شيكل (₪).

## التقنيات
- الواجهة: React + TypeScript + Vite
- الخادم: NestJS (مع Swagger و JWT و Socket.IO)
- قاعدة البيانات: PostgreSQL (Prisma) للحجوزات والعملاء والمدفوعات، و MongoDB (Mongoose) للإشعارات والتفضيلات
- Docker Compose لتشغيل القواعد

## المتطلبات
- Git
- Node.js 22
- Docker Desktop (لازم يكون شغّال)
- Windows و PowerShell

## التشغيل
```powershell
git clone https://github.com/WaseemPro19/Afrah.git
cd Afrah
powershell -ExecutionPolicy Bypass -File .\scripts\setup-windows.ps1
powershell -ExecutionPolicy Bypass -File .\scripts\run-windows.ps1
```
- `setup-windows.ps1` مرة واحدة فقط. بيسألك عن إيميل وكلمة مرور الأدمن (10 أحرف أو أكثر، بدون مسافات ولا `# $ \ " '`)، وبينشئ ملف `.env` ويشغّل القواعد ويثبّت الحزم ويجهّز الجداول.
- `run-windows.ps1` كل مرة بدك تشتغل.

الروابط بعد التشغيل:
- الموقع: http://localhost:5173
- لوحة التحكم: http://localhost:5173/admin/login
- توثيق الـ API: http://localhost:3000/api/docs
- فحص الخادم: http://localhost:3000/api/health

### اذا بدك تشغل يدوي (بدون السكربتات)
```powershell
copy .env.example .env      # عبّي القيم داخله
docker compose up -d postgres mongo

cd backend
npm install --legacy-peer-deps
npx prisma migrate deploy
npm run seed
npm run start:dev

# نافذة ثانية
cd frontend
npm install --legacy-peer-deps
npm run dev
```

## الأدوار
| الدور | الصلاحيات |
|---|---|
| ADMIN | كل شيء، ومنها إدارة المستخدمين |
| HALL_MANAGER | الحجوزات والعملاء والتقارير والإعدادات |
| CUSTOMER | حجز يوم ومتابعة حجوزاته ودفعاته |

الصلاحيات مفحوصة في الخادم، مش في الواجهة فقط. أول أدمن بيتنشأ من `ADMIN_EMAIL` و `ADMIN_PASSWORD` في `.env`.

## أهم الميزات
- حجز العميل مع منع الحجز المزدوج، وحساب السعر والعربون
- لوحة تحكم: طلبات معلّقة، حجوزات نشطة، بحث وفلترة وترتيب وترقيم صفحات
- معالجة جماعية للحجوزات وإغلاق أيام بالجملة
- أسعار الأيام الخاصة وأنواع المناسبات والعملاء
- تقارير شهرية من البيانات الفعلية مع تصدير PDF
- إشعارات داخلية فورية (جرس الإشعارات)
- وضع فاتح/داكن، وزر واتساب عائم لصفحات العميل
- اسم القاعة ورقم واتساب والعنوان من الإعدادات

## الخدمات الخارجية
1. **العطل الرسمية (Nager.Date):** بتظهر على التقويم. إذا ما اشتغلت الخدمة بيُستخدم تقويم محسوب محلياً، وهو تقريبي وممكن يختلف يوم عن الإعلان الرسمي.
2. **الطقس (Open-Meteo):** بتظهر توقعات يوم المناسبة (الحرارة، حالة الطقس، احتمال المطر، سرعة الرياح) في نموذج الحجز.
   - لازم الأدمن يدخل إحداثيات القاعة من الإعدادات (خط العرض وخط الطول). بدونها بطاقة الطقس ما بتظهر.
   - التوقعات متوفرة لليوم و16 يوم قدّام فقط.
   - إذا الخدمة فشلت بتظهر ملاحظة فقط والحجز بيكمل عادي.
   - النسخة المجانية للاستخدام غير التجاري فقط.

ما في إرسال إيميلات في النظام. الإشعارات داخلية فقط.

## مشاكل شائعة
| المشكلة | الحل |
|---|---|
| Docker غير شغّال | شغّله وانتظر لين يصير Running |
| المنفذ 5432 أو 27017 مشغول | أوقف PostgreSQL أو MongoDB المثبّتين على الجهاز |
| `vite is not recognized` | ما انعمل `npm install`، شغّل سكربت الإعداد |
| فشل المصادقة مع قاعدة البيانات (P1000) | في قاعدة قديمة بكلمة مرور مختلفة: `docker compose down -v` ثم شغّل الإعداد من جديد (بتنمسح البيانات) |
| `/api/health` بيرجع `"mongo":"down"` | تأكد إن حاوية mongo شغّالة (`docker compose ps`) |
| نسيت كلمة مرور الأدمن | `docker compose down -v` ثم الإعداد من جديد، أو حط إيميل جديد في `.env` وشغّل `npm run seed` |
| غيّرت `.env` وما صار شي | أعد تشغيل الـ backend |
| `ERESOLVE` عند `npm install` | استخدم `--legacy-peer-deps` |

## الاختبارات
داخل مجلد `backend`:
```powershell
npm test         # اختبارات الوحدة (Vitest)
npm run lint     # Oxlint
npm run build
```
وداخل `frontend`: `npm run lint` و `npm run build`.

## ملاحظات
- ملف الوضع الداكن `frontend/src/styles/dark.css` مولّد تلقائياً. بعد أي تعديل على ألوان الـ CSS شغّل `npm run gen:styles` داخل `frontend`.
- ملف `.env` فيه كلمات سر وهيك ولازم ما يتم رفعه على GitHub (هو مستثنى في `.gitignore`).
