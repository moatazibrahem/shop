# متجر جوجل — متجر أونلاين للمحل

موقع ثابت (HTML/CSS/JS) من غير أي framework، عربي RTL، مصمّم للموبايل الأول،
بيتثبّت على الشاشة الرئيسية ويشتغل من غير نت بعد أول زيارة.

## الملفات

```
index.html            صفحة المتجر
import.html           صفحة استيراد ملف الأصناف (للتجربة على الموبايل)
manifest.webmanifest  إعدادات التطبيق (PWA)
sw.js                 service worker: كاش للتشغيل أوفلاين
data/items.json       الأصناف المنشورة — دي اللي المتجر بيعرضها
images/               صور الأصناف
assets/style.css      التصميم
assets/app.js         منطق المتجر (بحث، أقسام، سلة، رسالة واتساب)
assets/catalog.js     تطبيع بيانات الأصناف (مشترك مع صفحة الاستيراد)
assets/fonts/         Noto Kufi Arabic + Noto Naskh Arabic (محليّة، مش من جوجل)
icons/                أيقونات التطبيق
tools/build_catalog.py  سكربت بيحوّل ملف تصدير البرنامج لـ data/items.json
```

## تحديث الأصناف

1. من برنامج المحل: تصدير الأصناف ← ملف `store-items-YYYY-MM-DD.json`.
2. لو الصور أسماء ملفات، حطّها في مجلد ومرّره بـ `--images`.
3. شغّل:

```
python3 tools/build_catalog.py store-items-2026-12-31.json --images /path/to/images --out data/items.json
```

السكربت بيطبع ملخص: كام صنف دخل، كام اتشال (بدون سعر)، وكام صورة اتنسخت لـ `images/`.
الأصناف اللي سعرها صفر أو أقل مش بتتعرض في المتجر.

## النشر (GitHub Pages)

- المستودع تحت حساب `moatazibrahem`، واللينك بيبقى `https://moatazibrahem.github.io/<repo>/`.
- ارفع محتويات المجلد ده زي ما هي في جذر المستودع.
- من Settings ← Pages: Source = Deploy from a branch، Branch = main، Folder = / (root).
- الموقع بيشتغل من أول لحظة، وأي تعديل على `data/items.json` بيظهر بعد رفع الملف (الـ service worker بيجيب الملف من الشبكة الأول).

## ملاحظات

- رقم واتساب المحل في `assets/app.js` و`index.html` و`import.html`: `201118900863`.
- العملة: جنيه مصري. الأرقام باللاتيني (1,950) وواجهة عربية.
- السلة بتتحفظ على جهاز العميل (localStorage) ومفيش دفع أونلاين؛ الطلب بيتبعت رسالة واحدة على واتساب فيها الأصناف والكميات والإجمالي.
- صور الأصناف بتتعرض `object-fit: contain` على خلفية بيضا، فالأحسن صور مربعة بخلفية بيضا.
- لو حبيت تغيّر نسخة الكاش بعد تحديث التصميم، غيّر `V` في `sw.js`.
