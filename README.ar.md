# بوّاب (Bawwab)

[English](README.md) | **العربية**

[![CI](https://github.com/ahmad-thabet/bawwab/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmad-thabet/bawwab/actions/workflows/ci.yml)
[![Release](https://img.shields.io/github/v/release/ahmad-thabet/bawwab)](https://github.com/ahmad-thabet/bawwab/releases)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

بوّاب ("الحارس عند الباب") نظام دعوات رقمية مفتوح المصدر يمكنك استضافته بنفسك. ينشئ العملاء دعواتهم (أعراس، أعياد ميلاد، حفلات تخرج، مناسبات) من قوالب ويشاركونها برابط عام أو برابط شخصي لكل ضيف. انشره مرة واحدة وبعه لعملائك كخدمة عبر باقات لها حدود.

## المزايا

- **قوالب مع معاينة مباشرة**: قوالب برمجية بحقول محتوى مُتحقَّق منها وبلغتين.
- **روابط عامة وشخصية**: رابط عام لكل مناسبة (`/i/{slug}`) ورابط شخصي لكل ضيف (`/g/{code}`) مع تحية خاصة. يمكن إلغاء أي رابط أو إعادة إنشائه.
- **تتبع الفتح**: اعرف من فتح دعوته. روبوتات المعاينة (واتساب وتيليجرام وفيسبوك وسلاك وغيرها) لا تُحتسب أبداً، ولا يُتتبع شيء غير عدّادات الفتح: لا كوكيز ولا عناوين IP ولا بصمة جهاز.
- **العربية والإنجليزية** مع دعم كامل من اليمين إلى اليسار، بقاعدة شيفرة واحدة عبر CSS المنطقي.
- **باقات وحدود**: فئات بحدود للمناسبات والضيوف، وقوائم قوالب مسموحة، وخيارات مزايا، وكلها تُفرض من الخادم. الاشتراك المنتهي يُبقي الروابط تعمل (فترة سماح) لكنه يمنع المحتوى الجديد.
- **لوحة الإدارة**: إضافة العملاء، وإعادة ضبط كلمات المرور، وإدارة الباقات والقوالب، وإعدادات الموقع، ونظرة على الاستخدام، وسجل تدقيق.
- **الخصوصية بالتصميم**: أسماء الضيوف لا تظهر في الروابط ولا في البيانات الوصفية، والصفحات العامة بوسم `noindex` بلا سكربتات ولا خطوط من أطراف خارجية.

## التشغيل محلياً

تحتاج Node وpnpm وأي قاعدة بيانات Postgres.

```bash
pnpm install
cp .env.example .env   # اضبط DATABASE_URL وAUTH_SECRET وSETUP_TOKEN
pnpm db:migrate
pnpm dev
```

بعد ذلك:

```bash
pnpm db:seed       # بيانات تجريبية اختيارية (تطبع حسابات تجريبية ورابط دعوة حي)
```

أو أنشئ حساب المشرف من `/setup` باستخدام `SETUP_TOKEN` (تُقفل الصفحة نهائياً بعد ذلك)، أو عبر `pnpm create-admin`.

## النشر على Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/ahmad-thabet/bawwab)

الدليل الكامل (إعداد Neon ومتغيرات البيئة والترحيلات وأول مشرف، والإعداد الوحيد الذي يجب تغييره في Vercel وهو إيقاف Deployment Protection لأن روابط الضيوف عامة) في [docs/deploy.md](docs/deploy.md).

## التوثيق

- [دليل النشر](docs/deploy.md)
- [البريد الإلكتروني (اختياري ومطفأ افتراضياً)](docs/email.md)
- [النسخ الاحتياطي والاستعادة](docs/backup.md)
- [القوالب: كيف تعمل وكيف تضيف قالباً](docs/templates.md)
- [اللغات واليمين إلى اليسار](docs/i18n.md)
- [البنية](docs/architecture.md)
- [خطة البناء](docs/plan.md)
- [سجل التغييرات](CHANGELOG.md)

## الاختبارات

```bash
pnpm typecheck
pnpm lint
pnpm test               # اختبارات الوحدات
pnpm test:integration   # يحتاج DATABASE_URL لقاعدة Postgres
pnpm test:e2e           # Playwright
```

يشغّل CI هذه الأوامر عند كل طلب دمج وكل دفع إلى `main` ([ci.yml](.github/workflows/ci.yml)). الإصدارات في [صفحة الإصدارات](https://github.com/ahmad-thabet/bawwab/releases) وفي [سجل التغييرات](CHANGELOG.md).

## التقنيات

Next.js (App Router) وTypeScript، وPostgres (Neon في الإنتاج) عبر Drizzle ORM، وBetter Auth مع argon2id، وTailwind CSS وZod وVitest وpnpm.

## ملاحظات لمن يعيد البيع

رخصة MIT تسمح بالاستضافة التجارية وإعادة البيع. المشغّلون هم المتحكمون ببيانات الضيوف ويحتاجون سياسة خصوصية وشروط خدمة خاصة بهم. خطوط القوالب وصورها برخص تسمح بإعادة التوزيع والاستخدام التجاري (خطوط OFL وصور أصلية أو مرخصة). اسم "Bawwab" ليس علامة تجارية ممنوحة، وعلى النسخ المشتقة تغيير الاسم.

## المساهمة

انظر [CONTRIBUTING.md](CONTRIBUTING.md). نقاط البداية الجيدة موسومة بـ `good first issue`.

## الرخصة

[MIT](LICENSE)
