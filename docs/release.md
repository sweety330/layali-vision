# خطوات إصدار 1.0.0

1. ارفع المشروع إلى مستودع GitHub خاص. لا ترفع `.layali` ولا ملفات env.
2. انتظر CI (تبويب Actions): يجب أن ينجح على Linux وWindows وmacOS.
3. جرّب خادم MCP مع عميل حقيقي، وسكربت روبلوكس في Studio.
4. فعّل Private vulnerability reporting من إعدادات Security.
5. غيّر `1.0.0-rc.1` إلى `1.0.0` في package.json وpackage-lock.json (موضعان) وserver.ts وREADME وCHANGELOG، واحذف سطر Release candidate.
6. اجعل المستودع عامًا، وأنشئ tag `v1.0.0` وRelease.

إن فشلت منصة، أصلحها أو اذكر أنها غير مدعومة قبل الإصدار.
