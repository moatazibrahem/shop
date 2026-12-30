/* تطبيع بيانات الأصناف — مشترك بين المتجر وصفحة الاستيراد
   بيقرا ملف التصدير من برنامج المحل (store-items-YYYY-MM-DD.json) ويحوّله لشكل واحد. */
(function (global) {
  'use strict';

  var DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;

  function text(v) {
    if (v === null || v === undefined) return '';
    return String(v).replace(/\s+/g, ' ').trim();
  }

  function norm(s) {
    return digits(text(s)).toLowerCase()
      .replace(DIACRITICS, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A')
      .replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648')
      .replace(/\u0626/g, '\u064A')
      .replace(/[\u200E\u200F]/g, '');
  }

  function digits(s) {
    return s.replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
            .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  function toPrice(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    var s = digits(text(v)).replace(/[^\d.,-]/g, '');
    if (!s) return 0;
    // 1,250.50  →  1250.5
    s = s.replace(/,/g, '');
    var n = parseFloat(s);
    return isFinite(n) ? n : 0;
  }

  function toQty(v) {
    if (typeof v === 'number') return isFinite(v) ? Math.max(0, Math.floor(v)) : 0;
    var n = parseFloat(digits(text(v)).replace(/[^\d.-]/g, ''));
    return isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }

  function toImg(v) {
    var s = text(v);
    if (!s) return '';
    if (/^(https?:|data:)/i.test(s)) return s;
    s = s.replace(/^\.?\//, '');
    if (/^images\//.test(s)) return s;
    return 'images/' + s.replace(/^images\//, '');
  }

  function slug(s) {
    var out = norm(s).replace(/[^\u0621-\u064Aa-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    return out || 'item';
  }

  function normalizeItem(raw, i) {
    if (!raw || typeof raw !== 'object') return null;
    var name = text(raw.name || raw.item || raw.title || raw.product);
    if (!name) return null;
    var code = text(raw.code || raw.barcode || raw.sku);
    var price = toPrice(raw.sell != null ? raw.sell : (raw.price != null ? raw.price : raw.sale));
    var item = {
      id: code || (slug(name) + '-' + i),
      name: name,
      price: price,
      qty: toQty(raw.qty != null ? raw.qty : raw.stock),
      unit: text(raw.unit || raw.unit_name) || 'قطعة',
      cat: text(raw.cat || raw.category || raw.group) || 'أصناف',
      code: code,
      img: toImg(raw.img || raw.image || raw.photo || raw.picture)
    };
    return item;
  }

  function normalizeCatalog(raw) {
    var arr = Array.isArray(raw) ? raw
      : (raw && Array.isArray(raw.items)) ? raw.items
      : (raw && Array.isArray(raw.products)) ? raw.products
      : [];
    var items = [], seen = {}, skippedNoPrice = [], dropped = 0;
    for (var i = 0; i < arr.length; i++) {
      var it = normalizeItem(arr[i], i);
      if (!it) { dropped++; continue; }
      if (it.price <= 0) { skippedNoPrice.push(it.name); continue; }
      var base = it.id, k = 2;
      while (seen[it.id]) { it.id = base + '-' + k; k++; }
      seen[it.id] = true;
      items.push(it);
    }
    return {
      updated_at: (raw && (raw.updated_at || raw.exported_at || raw.date)) || '',
      currency: 'EGP',
      items: items,
      stats: {
        total: arr.length,
        kept: items.length,
        dropped: dropped,
        noPrice: skippedNoPrice
      }
    };
  }

  global.Catalog = {
    norm: norm,
    text: text,
    toPrice: toPrice,
    normalizeItem: normalizeItem,
    normalizeCatalog: normalizeCatalog
  };
})(window);
