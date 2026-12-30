# ماب JSON إلى روبلوكس

الأداة `roblox.from_map` تقرأ ملف JSON داخل `LAYALI_WORKSPACES` وتنتج سكربت Luau.
من CLI (النتيجة تأتي base64). المثال يصنع ماب ثم يحوله (bash):

    export LAYALI_WORKSPACES=/srv/project
    npm run build
    node dist/cli/main.js invoke map.maze '{"width":5,"height":4,"seed":7}' | node -e 'process.stdout.write(Buffer.from(JSON.parse(require("fs").readFileSync(0)).outputs[1].base64,"base64"))' > /srv/project/map.json
    node dist/cli/main.js invoke roblox.from_map '{"path":"/srv/project/map.json"}' | node -e 'process.stdout.write(Buffer.from(JSON.parse(require("fs").readFileSync(0)).outputs[0].base64,"base64"))' > map.luau

ثم في Roblox Studio (وضع التعديل): View > Command Bar، الصق السكربت واضغط Enter.

- كل تشغيل يضيف Model جديدًا باسم `LayaliMap`، ولا يحذف شيئًا.
- يضيف أرضية ونقطة بداية (Start) ونهاية (Finish، علامة فقط بلا منطق فوز). احذف SpawnLocation الافتراضي، وإن تداخلت الأرضية مع Baseplate فاحذفه.
- خيارات: `theme` (stone أو brick أو neon)، `floor`، `spawn`.
- الجدران المتجاورة تُدمج. Ctrl+Z يتراجع عن البناء.
- الحدود: 5000 جزء، وسكربت أقل من 200000 حرف.
- لم يُختبر داخل Roblox Studio.
