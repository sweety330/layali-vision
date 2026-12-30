# العين (سكرين شوت)
> اختُبرت بأداة adb وهمية فقط، وليس على جهاز حقيقي.

على الجهاز الذي يشغّل الخادم اضبط `LAYALI_SCREEN` في إعدادات MCP:
- `adb` لموبايل Android: فعّل USB أو Wireless debugging ثم تأكد من `adb devices`. (Alpine: `apk add android-tools`)
- `wayland`: ثبّت `grim` (لا يعمل مع كل الأنظمة).
- `x11`: ثبّت ImageMagick.

الخطوات: يطلب الـ AI `vision.screenshot`، توافق من terminal:

    export LAYALI_DATA=/srv/layali-data
    node dist/cli/main.js pending
    node dist/cli/main.js approve <id>

ثم يستدعي الـ AI `get_job` و`get_artifact` فيرى الصورة.

تنبيه: الصور تُحفظ في `LAYALI_DATA/artifacts` ولا تُحذف تلقائيًا، وقد تحتوي بيانات خاصة.
