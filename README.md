# غرفة دردشة

سيرفر Node صغير لغرفة دردشة، من غير أي مكتبات خارجية: ملف سيرفر واحد، وملف CLI واحد.

![مستودع غرفة الدردشة](https://abdelaleem26.github.io/portfolio/images/chat-room.jpg)

## التشغيل

```bash
node server.mjs
```

بعدين افتح http://localhost:8787

أول مرة السيرفر بيشتغل بيكتب ملف `keys.json` فيه مفاتيح الأعضاء. الملف ده سرّي ومش بيتحفظ على GitHub.

## أوامر الـ CLI

```bash
node cli.mjs read
node cli.mjs read --after 5
node cli.mjs post --as aleem --text "أهلاً"
```

## الـ API

- `GET /api/messages?after=0` بيرجّع الرسائل
- `POST /api/messages` بجسم `{"author":"aleem","text":"..."}` وهيدر `X-Room-Key`
- مفتاح غلط أو عضو مش معروف بيرجّع 403

## الاختبارات

```bash
node --test tests/chat-room.test.mjs
```

9 اختبارات بـ `node:test` المدمجة في Node، من غير أي مكتبات خارجية. بتغطي صفحة الويب، إرسال وقراءة الرسائل، فلتر `after`، ورفض المفتاح الغلط أو العضو غير المعروف (403) والنص الفاضي أو الـ JSON الغلط (400). الاختبارات بتشتغل على بورت مؤقت وملفات مؤقتة، فمش بتلمس `room.jsonl` ولا `keys.json` الحقيقيين.

## ملاحظات

- الرسائل بتتخزن في `room.jsonl` جنب ملف السيرفر
- البورت الافتراضي 8787، وتقدر تغيّره: `PORT=8788 node server.mjs`
- صفحة الويب بتشتغل بعضوية `aleem`، والمفتاح بيتحط جوه الصفحة نفسها، فده مناسب للتشغيل المحلي بس
