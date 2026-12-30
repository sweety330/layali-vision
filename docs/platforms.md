# التشغيل على كل نظام
> تم الاختبار على Linux (Ubuntu) فقط. Windows وmacOS وTermux لم تُجرَّب بعد.

بعد التثبيت، في كل الأنظمة: فك الضغط، ثم `npm ci` ثم `npm test`. لازم `node -v` يكون 24 أو أعلى.

## Linux
ثبّت Node 24 (Alpine: انظر alpine.md).
    export LAYALI_WORKSPACES=/home/you/project

## Windows (PowerShell)
    winget install OpenJS.NodeJS.LTS
    $env:LAYALI_WORKSPACES="C:\Users\you\project"
أكثر من مجلد يُفصل بـ `;` (باقي الأنظمة `:`).

## macOS
    brew install node@24
    export LAYALI_WORKSPACES=/Users/you/project
`brew` قد يطلب إضافة node@24 إلى PATH، اتبع تعليماته.

## Android (Termux)
    pkg update && pkg install nodejs-lts unzip android-tools
    export LAYALI_WORKSPACES=$HOME/project
للعين: `LAYALI_SCREEN=adb` مع Wireless debugging (`adb pair` ثم `adb connect`).

## إعداد MCP
نفس المثال في README بمسارات جهازك. في JSON على Windows استخدم `/` بدل `\`.

## على GitHub
ملف `.github/workflows/test.yml` يشغّل الاختبارات تلقائيًا على Linux وWindows وmacOS بعد رفع المشروع.
