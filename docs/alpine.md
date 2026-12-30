# تشغيل Layali Vision على Alpine Linux

> لم يُختبر على Alpine بعد. الاختبارات تمت على Ubuntu مع Node 24.24.0.

يحتاج Alpine 3.23 أو أحدث (مستودعاته فيها Node 24).

## 1. التثبيت (كـ root)
    apk update
    apk add nodejs npm unzip
    node -v            # لازم يبدأ بـ v24 أو أعلى

## 2. فك المشروع خارج /root
    mkdir -p /srv/layali /srv/project
    unzip layali-vision.zip -d /srv/layali
    cd /srv/layali
    npm ci
    npm test

## 3. الاستخدام
    echo "hello world" > /srv/project/a.txt
    export LAYALI_WORKSPACES=/srv/project
    node dist/cli/main.js list
    node dist/cli/main.js describe sample.text_stats
    node dist/cli/main.js invoke sample.text_stats '{"path":"/srv/project/a.txt"}'

## أخطاء شائعة
- `CONFIG`: مسار الـ workspace غير موجود أو ممنوع (مثل أي مسار داخل /root).
- `ACCESS_DENIED`: الملف خارج الـ workspace، أو اسمه يبدو سريًا، أو له أكثر من رابط.
- `INVALID_INPUT`: الـ JSON لا يطابق المدخلات المطلوبة.
