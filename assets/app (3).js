/* متجر جوجل — منطق الواجهة */
(function () {
  'use strict';

  var SHOP = { wa: '201118900863', name: 'متجر جوجل' };
  var LS = { cart: 'joojle.cart.v1', cat: 'joojle.catalog.v1' };
  var $ = function (s, r) { return (r || document).querySelector(s); };

  var state = {
    items: [],
    byId: new Map(),
    cat: 'all',
    q: '',
    cart: {},
    sheetId: null,
    sheetQty: 1,
    preview: false
  };

  var nf = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 });
  function money(n) { return nf.format(Math.round(n * 100) / 100); }
  function moneyHtml(n) { return '<bdi>' + money(n) + '</bdi>'; }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ── catalog ─────────────────────────────────────────── */

  function loadCatalog() {
    var published = null, local = null;
    return fetch('data/items.json', { cache: 'no-store' })
      .then(function (r) { return r.ok ? r.json() : null; })
      .catch(function () { return null; })
      .then(function (data) {
        published = data;
        try { local = JSON.parse(localStorage.getItem(LS.cat) || 'null'); } catch (e) { local = null; }
        var pub = published ? Catalog.normalizeCatalog(published) : { items: [] };
        var loc = local ? Catalog.normalizeCatalog(local) : { items: [] };
        var chosen = pub;
        if (pub.items.length === 0 && loc.items.length > 0) { chosen = loc; state.preview = true; }
        setItems(chosen.items);
      });
  }

  function setItems(items) {
    state.items = items;
    state.byId = new Map();
    items.forEach(function (it) { state.byId.set(it.id, it); });
    // امسح من السلة أي صنف مش موجود في الكتالوج
    Object.keys(state.cart).forEach(function (id) {
      if (!state.byId.has(id)) delete state.cart[id];
    });
    saveCart();
    renderCats();
    renderGrid();
    syncCart();
    $('#previewNote').hidden = !state.preview;
  }

  function categories() {
    var seen = {}, out = [];
    state.items.forEach(function (it) {
      if (!seen[it.cat]) { seen[it.cat] = true; out.push(it.cat); }
    });
    return out;
  }

  function filtered() {
    var q = Catalog.norm(state.q);
    return state.items.filter(function (it) {
      if (state.cat !== 'all' && it.cat !== state.cat) return false;
      if (!q) return true;
      var hay = Catalog.norm(it.name + ' ' + it.code + ' ' + it.cat + ' ' + it.unit);
      return q.split(' ').every(function (w) { return hay.indexOf(w) !== -1; });
    });
  }

  /* ── render ──────────────────────────────────────────── */

  function renderCats() {
    var box = $('#cats');
    var cats = categories();
    if (!cats.length) { box.innerHTML = ''; box.hidden = true; return; }
    box.hidden = false;
    var html = '<button class="chip" type="button" data-cat="all" aria-pressed="' + (state.cat === 'all') + '">الكل</button>';
    cats.forEach(function (c) {
      html += '<button class="chip" type="button" data-cat="' + esc(c) + '" aria-pressed="' + (state.cat === c) + '">' + esc(c) + '</button>';
    });
    box.innerHTML = html;
  }

  var CAT_ICONS = [
    [/كامير|camera/i, 'i-camera'],
    [/تسجيل|مسجل|dvr|recorder/i, 'i-dvr'],
    [/هارد|تخزين|hdd|storage/i, 'i-hdd'],
    [/كابل|سلك|cable|wire/i, 'i-cable'],
    [/اكسسوار|ادابتر|أدابتر|محول|بور|شاش|accessor|adapter/i, 'i-plug'],
    [/خدم|تركيب|معاين|صيان|service|install/i, 'i-tools']
  ];

  function catIcon(cat) {
    var s = String(cat || '');
    for (var i = 0; i < CAT_ICONS.length; i++) {
      if (CAT_ICONS[i][0].test(s)) return CAT_ICONS[i][1];
    }
    return 'i-box';
  }

  function phHtml(it, withCat) {
    return '<div class="ph">' +
      '<span class="ph__ic"><svg class="i" aria-hidden="true"><use href="#' + catIcon(it.cat) + '"/></svg></span>' +
      (withCat ? '<span class="ph__cat">' + esc(it.cat) + '</span>' : '') +
      '</div>';
  }

  function mediaHtml(it) {
    if (it.img) {
      return '<img src="' + esc(it.img) + '" alt="' + esc(it.name) + '" loading="lazy" decoding="async" onerror="this.remove()">';
    }
    return phHtml(it, false);
  }

  function cardHtml(it) {
    var out = it.qty <= 0;
    var inCart = state.cart[it.id] || 0;
    return '' +
      '<article class="card' + (out ? ' card--out' : '') + '" data-id="' + esc(it.id) + '">' +
        '<button class="card__main" type="button" data-open="' + esc(it.id) + '">' +
          '<div class="card__media">' + mediaHtml(it) +
            (out ? '<span class="card__flag">غير متوفر</span>' : '') +
            (inCart ? '<span class="card__in">' + inCart + '</span>' : '') +
          '</div>' +
          '<div class="card__body">' +
            '<h3 class="card__name">' + esc(it.name) + '</h3>' +
            '<div class="card__row">' +
              '<span class="card__price">' + moneyHtml(it.price) + ' <em>ج.م</em></span>' +
              (it.unit && it.unit !== 'قطعة' ? '<span class="card__unit">/ ' + esc(it.unit) + '</span>' : '') +
            '</div>' +
          '</div>' +
        '</button>' +
        '<button class="card__add" type="button" data-add="' + esc(it.id) + '"' + (out ? ' disabled' : '') +
          ' aria-label="ضيف ' + esc(it.name) + ' للسلة">' +
          '<svg class="i" aria-hidden="true"><use href="#i-plus"/></svg>' +
        '</button>' +
      '</article>';
  }

  function renderGrid() {
    var list = filtered();
    var grid = $('#grid');
    var emptyBox = $('#empty');
    var hasCatalog = state.items.length > 0;

    emptyBox.hidden = hasCatalog;
    $('#sectCount').textContent = hasCatalog
      ? (list.length + (list.length === 1 ? ' صنف' : ' صنف'))
      : '';
    $('#sectTitle').textContent = state.cat === 'all' ? 'كل الأصناف' : state.cat;

    if (!hasCatalog) {
      grid.innerHTML = '';
      return;
    }
    if (!list.length) {
      grid.innerHTML = '<div class="nores">مفيش صنف بالاسم ده. جرّب كلمة تانية أو اختار قسم تاني.</div>';
      return;
    }
    grid.innerHTML = list.map(cardHtml).join('');
  }

  /* ── cart ────────────────────────────────────────────── */

  function loadCart() {
    try { state.cart = JSON.parse(localStorage.getItem(LS.cart) || '{}') || {}; }
    catch (e) { state.cart = {}; }
  }
  function saveCart() {
    try { localStorage.setItem(LS.cart, JSON.stringify(state.cart)); } catch (e) {}
  }
  function entries() {
    return Object.keys(state.cart).map(function (id) {
      var item = state.byId.get(id);
      return item ? { item: item, qty: state.cart[id] } : null;
    }).filter(Boolean);
  }
  function count() { return entries().reduce(function (n, e) { return n + e.qty; }, 0); }
  function total() { return entries().reduce(function (n, e) { return n + e.qty * e.item.price; }, 0); }

  function syncCart() {
    var n = count(), t = total();
    var cc = $('#cartCount'), bar = $('#cartBar');
    if (n) { cc.hidden = false; cc.textContent = n; } else { cc.hidden = true; }
    bar.hidden = n === 0;
    document.body.classList.toggle('has-cart', n > 0);
    $('#cartBarCount').textContent = n;
    $('#cartBarTotal').innerHTML = moneyHtml(t) + ' ج.م';
    $('#cartTotal').innerHTML = moneyHtml(t) + ' ج.م';
    var send = $('#sendBtn');
    if (send) send.href = entries().length ? waLink(orderMessage()) : '#';
    renderCartList();
    syncBadges();
  }

  function syncBadges() {
    document.querySelectorAll('.card').forEach(function (card) {
      var id = card.getAttribute('data-id');
      var media = card.querySelector('.card__media');
      if (!media) return;
      var badge = media.querySelector('.card__in');
      var q = state.cart[id] || 0;
      if (q && !badge) {
        badge = document.createElement('span');
        badge.className = 'card__in';
        media.appendChild(badge);
      }
      if (badge) {
        if (q) { badge.textContent = q; } else { badge.remove(); }
      }
    });
  }

  function addToCart(id, qty) {
    var item = state.byId.get(id);
    if (!item) return;
    if (item.qty <= 0) { toast('الصنف ده مش متوفر دلوقتي'); return; }
    var next = (state.cart[id] || 0) + (qty || 1);
    if (next > item.qty) {
      next = item.qty;
      toast('الكمية المتاحة ' + item.qty + ' ' + item.unit);
    }
    state.cart[id] = next;
    saveCart();
    syncCart();
    toast('اتضاف للسلة: ' + item.name);
  }

  function setQty(id, qty) {
    var item = state.byId.get(id);
    if (!item) return;
    if (qty <= 0) { delete state.cart[id]; }
    else { state.cart[id] = Math.min(qty, item.qty); }
    saveCart();
    syncCart();
  }

  function renderCartList() {
    var list = entries();
    var box = $('#cartList');
    if (!list.length) {
      box.innerHTML = '<div class="cart-empty">' +
        '<svg class="i" aria-hidden="true"><use href="#i-cart"/></svg>' +
        '<div>السلة فاضية. اختار اللي محتاجه من المتجر.</div></div>';
      return;
    }
    box.innerHTML = list.map(function (e) {
      var it = e.item;
      return '<div class="citem" data-id="' + esc(it.id) + '">' +
        '<div class="citem__img">' + (it.img
          ? '<img src="' + esc(it.img) + '" alt="" loading="lazy">'
          : '<svg class="i" aria-hidden="true"><use href="#' + catIcon(it.cat) + '"/></svg>') + '</div>' +
        '<div>' +
          '<div class="citem__name">' + esc(it.name) + '</div>' +
          '<div class="citem__price">' + moneyHtml(it.price) + ' ج.م × ' + e.qty + ' = ' +
            moneyHtml(it.price * e.qty) + ' ج.م</div>' +
        '</div>' +
        '<div class="citem__right">' +
          '<div class="qty">' +
            '<button class="qty__b" type="button" data-dec="' + esc(it.id) + '" aria-label="تقليل">' +
              '<svg class="i" aria-hidden="true"><use href="#i-minus"/></svg></button>' +
            '<span class="qty__v">' + e.qty + '</span>' +
            '<button class="qty__b" type="button" data-inc="' + esc(it.id) + '" aria-label="زيادة">' +
              '<svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></button>' +
          '</div>' +
          '<button class="citem__del" type="button" data-del="' + esc(it.id) + '" aria-label="امسح">' +
            '<svg class="i" aria-hidden="true"><use href="#i-trash"/></svg></button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  function orderMessage() {
    var list = entries();
    var lines = ['طلب جديد من ' + SHOP.name, ''];
    list.forEach(function (e, i) {
      var it = e.item;
      lines.push((i + 1) + ') ' + it.name + (it.code ? ' · كود ' + it.code : ''));
      lines.push('   ' + e.qty + ' × ' + money(it.price) + ' = ' + money(it.price * e.qty) + ' ج.م');
      if (i < list.length - 1) lines.push('');
    });
    lines.push('');
    lines.push('الإجمالي: ' + money(total()) + ' ج.م');
    lines.push('');
    lines.push('الاسم:');
    lines.push('العنوان:');
    return lines.join('\n');
  }

  function waLink(msg) {
    return 'https://wa.me/' + SHOP.wa + '?text=' + encodeURIComponent(msg);
  }

  /* ── overlays ────────────────────────────────────────── */

  var scrim = $('#scrim'), drawer = $('#drawer'), sheet = $('#sheet');

  function openScrim() { scrim.hidden = false; void scrim.offsetWidth; scrim.classList.add('is-on'); }
  function closeScrim() {
    scrim.classList.remove('is-on');
    setTimeout(function () { if (!drawer.classList.contains('is-open') && !sheet.classList.contains('is-open')) scrim.hidden = true; }, 260);
  }
  function lock(on) { document.body.classList.toggle('locked', on); }

  function openCart() {
    openScrim();
    drawer.hidden = false;
    void drawer.offsetWidth;
    drawer.classList.add('is-open');
    lock(true);
    drawer.focus({ preventScroll: true });
  }
  function closeCart() {
    drawer.classList.remove('is-open');
    setTimeout(function () { drawer.hidden = true; }, 320);
    if (!sheet.classList.contains('is-open')) { closeScrim(); lock(false); }
  }

  function openSheet(id) {
    var it = state.byId.get(id);
    if (!it) return;
    state.sheetId = id;
    state.sheetQty = 1;
    var out = it.qty <= 0;
    var media = $('#sheetMedia');
    media.classList.toggle('sheet__media--ph', !it.img);
    media.innerHTML = it.img ? mediaHtml(it) : phHtml(it, true);
    $('#sheetCat').textContent = it.cat;
    $('#sheetName').textContent = it.name;
    $('#sheetCode').textContent = it.code ? ('كود: ' + it.code) : '';
    $('#sheetCode').hidden = !it.code;
    $('#sheetPrice').innerHTML = moneyHtml(it.price);
    $('#sheetUnit').textContent = it.unit ? ('/ ' + it.unit) : '';
    var stock = $('#sheetStock');
    stock.textContent = out ? 'غير متوفر حالياً — كلّمنا على واتساب' : 'متوفر في المحل';
    stock.classList.toggle('is-out', out);
    $('#sheetQtyVal').textContent = '1';
    var addBtn = $('#sheetAdd');
    addBtn.disabled = out;
    addBtn.textContent = out ? 'غير متوفر' : 'ضيف للسلة';
    openScrim();
    sheet.hidden = false;
    void sheet.offsetWidth;
    sheet.classList.add('is-open');
    lock(true);
    sheet.focus({ preventScroll: true });
  }
  function closeSheet() {
    sheet.classList.remove('is-open');
    setTimeout(function () { sheet.hidden = true; }, 340);
    if (!drawer.classList.contains('is-open')) { closeScrim(); lock(false); }
  }
  function closeAll() {
    if (drawer.classList.contains('is-open')) closeCart();
    if (sheet.classList.contains('is-open')) closeSheet();
  }

  /* ── toast ───────────────────────────────────────────── */

  var toastTimer = null;
  function toast(msg) {
    var el = $('#toast');
    el.textContent = msg;
    el.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.classList.remove('is-on'); }, 2200);
  }

  /* ── wiring ──────────────────────────────────────────── */

  function wire() {
    $('#q').addEventListener('input', function (e) {
      state.q = e.target.value;
      $('#qClear').hidden = !state.q;
      renderGrid();
    });
    $('#qClear').addEventListener('click', function () {
      state.q = ''; $('#q').value = ''; $('#qClear').hidden = true; renderGrid(); $('#q').focus();
    });

    $('#cats').addEventListener('click', function (e) {
      var chip = e.target.closest('.chip');
      if (!chip) return;
      state.cat = chip.getAttribute('data-cat');
      document.querySelectorAll('.chip').forEach(function (c) {
        c.setAttribute('aria-pressed', String(c === chip));
      });
      renderGrid();
    });

    $('#grid').addEventListener('click', function (e) {
      var add = e.target.closest('[data-add]');
      if (add) { addToCart(add.getAttribute('data-add'), 1); return; }
      var open = e.target.closest('[data-open]');
      if (open) openSheet(open.getAttribute('data-open'));
    });

    $('#cartList').addEventListener('click', function (e) {
      var inc = e.target.closest('[data-inc]');
      var dec = e.target.closest('[data-dec]');
      var del = e.target.closest('[data-del]');
      if (inc) { setQty(inc.getAttribute('data-inc'), (state.cart[inc.getAttribute('data-inc')] || 0) + 1); }
      if (dec) {
        var id = dec.getAttribute('data-dec');
        setQty(id, (state.cart[id] || 0) - 1);
      }
      if (del) setQty(del.getAttribute('data-del'), 0);
    });

    $('#cartBtn').addEventListener('click', openCart);
    $('#cartBarBtn').addEventListener('click', openCart);
    $('#drawerClose').addEventListener('click', closeCart);
    $('#sheetClose').addEventListener('click', closeSheet);
    scrim.addEventListener('click', closeAll);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeAll(); });

    $('#sheetQty').addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]');
      if (!b) return;
      var it = state.byId.get(state.sheetId);
      if (!it) return;
      var next = state.sheetQty + Number(b.getAttribute('data-step'));
      state.sheetQty = Math.max(1, Math.min(next, Math.max(1, it.qty)));
      $('#sheetQtyVal').textContent = state.sheetQty;
    });
    $('#sheetAdd').addEventListener('click', function () {
      var id = state.sheetId;
      closeSheet();
      setTimeout(function () { addToCart(id, state.sheetQty); }, 120);
    });

    $('#sendBtn').addEventListener('click', function (e) {
      if (!entries().length) { e.preventDefault(); return; }
      this.href = waLink(orderMessage());
    });

    $('#emptyWa').href = waLink('السلام عليكم، كنت عايز أعرف المتجر فيه إيه.');

    // dock shadow
    var dock = $('#dock');
    var onScroll = function () { dock.classList.toggle('dock--stuck', window.scrollY > 6); };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    $('#year').textContent = new Date().getFullYear();

    // PWA install
    var deferred = null;
    var installBtn = $('#installBtn');
    var standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    window.addEventListener('beforeinstallprompt', function (e) {
      e.preventDefault();
      deferred = e;
      if (!standalone) installBtn.hidden = false;
    });
    var isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
    if (isIOS && !standalone) installBtn.hidden = false;
    installBtn.addEventListener('click', function () {
      if (deferred) { deferred.prompt(); deferred = null; installBtn.hidden = true; return; }
      toast('من زر المشاركة في سفاري اختار «إضافة إلى الشاشة الرئيسية»');
    });
    window.addEventListener('appinstalled', function () { installBtn.hidden = true; });
  }

  /* ── boot ────────────────────────────────────────────── */

  loadCart();
  wire();
  loadCatalog();

  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
