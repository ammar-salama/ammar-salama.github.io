/* ==========================================================================
   Ammar Salama — site engine
   Reads every piece of content from data/content.json. No libraries.
   ========================================================================== */
(function () {
  'use strict';

  var html = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
  var LANG_KEY = 'ammar-lang';

  // ?lang=ar / ?lang=en يفتحان النسخة مباشرة، والتبديل يحدّث الرابط
  function urlLang() {
    try { return (new URLSearchParams(location.search).get('lang') || '').toLowerCase(); } catch (e) { return ''; }
  }
  function syncUrl() {
    try {
      var u = new URL(location.href);
      u.searchParams.set('lang', state.lang);
      history.replaceState(null, '', u.toString());
    } catch (e) {}
  }
  // الخطوط العربية تُحمَّل في العربية وحدها
  var fontsLoaded = false;
  function loadArabicFonts() {
    if (state.lang !== 'ar' || fontsLoaded) return;
    fontsLoaded = true;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = 'assets/css/arabic-fonts.css?v=3';
    document.head.appendChild(l);
  }

  var state = { c: null, lang: 'en', filter: 'all', openCard: null, slides: [], slideIndex: 0, slideTimer: null, heroInterval: 6000 };
  // معرّفات الأعمال الرأسية، منقولة من بيانات ما قبل حذف الحقل
  var VERTICAL_IDS = { '5yKMbRx7dQQ':1, '7WoM2gn54_M':1, '8WD98ytNai4':1, 'BaiTRVzlOn0':1,
                       'SdR2_h8hg3s':1, 'dRVALBk0ioo':1, 'mMR5mbvYcjs':1, 'reNuDa-4h-s':1 };

  /* ---------- helpers ---------- */
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function both(obj) {
    var frag = document.createDocumentFragment();
    frag.appendChild(el('span', 'ar', obj && obj.ar ? obj.ar : ''));
    frag.appendChild(el('span', 'en', obj && obj.en ? obj.en : ''));
    return frag;
  }
  function bothText(node, obj) { node.innerHTML = ''; node.appendChild(both(obj)); return node; }
  function pick(obj) { return obj ? (obj[state.lang] || obj.en || obj.ar || '') : ''; }
  function pad2(n) { return n < 10 ? '0' + n : String(n); }
  function stripName(value) {
    var t = String(value == null ? '' : value);
    return t.replace(/\s*[|•·\u2013\u2014-]\s*(Ammar\s+Salama|عمار\s+سلامة)\s*$/i, '').trim();
  }
  function cleanTitle(obj) {
    if (!obj) return obj;
    return { en: stripName(obj.en), ar: stripName(obj.ar) };
  }
  function digits(s) { return String(s || '').replace(/[^0-9]/g, ''); }

  /* ---------- language ---------- */
  /* وسوم المشاركة تتبع لغة الرابط والعمل المفتوح: العنوان والوصف والرابط الأساسي */
  function applyMeta(c, workId) {
    if (!c) return;
    var lang = state.lang;
    var name = pick(c.hero.name);
    var video = null;
    if (workId) {
      (c.works.videos || []).forEach(function (v) { if (v.id === workId) video = v; });
    }
    var title = video ? ((video.title && video.title.en) || '') + ' — ' + name : (name + ' — ' + pick(c.hero.role));
    var desc = video ? ((video.title && video.title.en) || '') + ' · ' + name : pick(c.hero.line);
    function setMeta(sel, val) {
      var n = document.querySelector(sel);
      if (n) n.setAttribute('content', val);
    }
    var url = new URL(location.href);
    url.search = '';
    url.searchParams.set('lang', lang);
    if (video) url.searchParams.set('work', video.id);
    url.hash = '';
    var abs = url.toString();
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', desc);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', desc);
    setMeta('meta[property="og:url"]', abs);
    setMeta('meta[property="og:locale"]', lang === 'ar' ? 'ar_AR' : 'en_US');
    setMeta('meta[property="og:locale:alternate"]', lang === 'ar' ? 'en_US' : 'ar_AR');
    var canon = document.querySelector('link[rel="canonical"]');
    if (canon) canon.setAttribute('href', abs);
  }

  function applyLang(lang, save) {
    state.lang = lang === 'ar' ? 'ar' : 'en';
    html.setAttribute('data-lang', state.lang);
    html.setAttribute('lang', state.lang);
    html.setAttribute('dir', state.lang === 'ar' ? 'rtl' : 'ltr');
    if (save) {
      try { localStorage.setItem(LANG_KEY, state.lang); } catch (e) {}
      syncUrl();
    }
    loadArabicFonts();
    var c = state.c;
    if (!c) return;
    // قوائم المهارات لكل لغة على حدة، فتُعاد عندما تتغيّر اللغة
    setTimeout(alignHeroText, 0); setTimeout(fitHeroLine, 0); setTimeout(alignHeroEyes, 0);
    var skNow = document.getElementById('skills');
    if (skNow && skNow.parentNode) { skNow.parentNode.replaceChild(buildSkills(c), skNow); }
    document.title = pick(c.hero.name) + ' — ' + pick(c.hero.role);
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', pick(c.summary.text).slice(0, 180));
    applyMeta(c, new URLSearchParams(location.search).get('work'));
    var about = document.getElementById('summary');
    if (about) about.setAttribute('aria-label', pick(c.summary.title));
    var nav = document.getElementById('siteNav');
    if (nav) nav.setAttribute('aria-label', pick(c.ui.nav));
    var mnav = document.getElementById('mobileNav');
    if (mnav) mnav.setAttribute('aria-label', pick(c.ui.nav));
    var mbtn = document.getElementById('menuBtn');
    if (mbtn) mbtn.setAttribute('aria-label', (c.ui && c.ui.menu && pick(c.ui.menu)) || 'Menu');
    var toggle = document.getElementById('langToggle');
    if (toggle) toggle.setAttribute('aria-label', pick(c.ui.langSwitch));
    var skip = document.getElementById('skip');
    if (skip) { skip.textContent = pick(c.ui.skip); skip.setAttribute('aria-label', pick(c.ui.skip)); }
    var wa = document.getElementById('waFab');
    if (wa) wa.setAttribute('aria-label', pick(c.ui.whatsapp));
    var cl = document.getElementById('cursorLabel');
    if (cl) bothText(cl, c.ui.watch);
  }

  /* ---------- reveal ---------- */
  function watchReveal(nodes) {
    var pending = nodes.slice();
    if (!pending.length) return;
    function check() {
      var vh = window.innerHeight || 800;
      pending = pending.filter(function (n) {
        var r = n.getBoundingClientRect();
        if (r.top < vh * 0.92 && r.bottom > -40) { n.classList.add('in'); return false; }
        return true;
      });
      if (!pending.length) {
        window.removeEventListener('scroll', check);
        window.removeEventListener('resize', check);
      }
    }
    window.addEventListener('scroll', check, { passive: true });
    window.addEventListener('resize', check);
    requestAnimationFrame(check);
    setTimeout(check, 150);
  }

  /* ---------- magnetic ---------- */
  function magneticIn(scope) {
    if (!finePointer.matches || reduce.matches) return;
    scope.querySelectorAll('.mag').forEach(function (item) {
      if (item.dataset.mag) return;
      item.dataset.mag = '1';
      item.addEventListener('pointermove', function (e) {
        var r = item.getBoundingClientRect();
        var dx = (e.clientX - (r.left + r.width / 2)) / (r.width / 2);
        var dy = (e.clientY - (r.top + r.height / 2)) / (r.height / 2);
        // شريط القوائم يجذب 10px، وبقية العناصر تبقى على 16px
        var amp = (item.closest && item.closest('.site-nav')) ? 10 : 16;
        item.style.transform = 'translate(' + (dx * amp).toFixed(2) + 'px,' + (dy * amp).toFixed(2) + 'px)';
      });
      item.addEventListener('pointerleave', function () { item.style.transform = ''; });
    });
  }

  /* ---------- cursor ---------- */
  function initCursor() {
    if (!finePointer.matches || reduce.matches) return;
    html.classList.add('has-cursor');
    var cur = document.getElementById('cursor');
    if (!cur) return;
    var x = -100, y = -100;
    function paint() { cur.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0) translate3d(-50%,-50%,0)'; }
    function evaluate() {
      var t = document.elementFromPoint(x, y);
      if (!t) { cur.classList.remove('is-on', 'is-card', 'is-link'); return; }
      var card = t.closest('.card-btn');
      var link = t.closest('a,button');
      cur.classList.add('is-on');
      cur.classList.toggle('is-card', !!card);
      cur.classList.toggle('is-link', !card && !!link);
    }
    window.addEventListener('pointermove', function (e) {
      x = e.clientX; y = e.clientY; paint(); evaluate();
    }, { passive: true });
    window.addEventListener('scroll', function () { if (cur.classList.contains('is-on')) evaluate(); }, { passive: true });
    document.addEventListener('pointerleave', function () { cur.classList.remove('is-on'); });
  }

  /* ---------- toast ---------- */
  var toastEl = null, toastTimer = null;
  function toast(msg) {
    if (!toastEl) { toastEl = el('div', 'toast'); toastEl.setAttribute('role', 'status'); document.body.appendChild(toastEl); }
    toastEl.textContent = msg;
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 3200);
  }

  /* ---------- head ---------- */
  function initHead() {
    var head = document.getElementById('siteHead');
    if (!head) return;
    function onScroll() { head.classList.toggle('is-stuck', window.scrollY > 24); }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
  }

  /* ---------- الأزرار العائمة ---------- */
  /* الأزرار العائمة: تختفي أثناء التمرير فقط. لا تختفي أبدًا تحت المؤشر أو التركيز،
     وفي السكون تُنقل إلى فجوة خالية من النص داخل عمودها، أقربها إلى أسفل الشاشة. */
  function initWaFab() {
    var fabs = Array.prototype.slice.call(document.querySelectorAll('.wa-fab'));
    if (!fabs.length) return;
    var timer = null, ticking = false, hover = {};

    function textRects() {
      var out = [];
      if (!document.createTreeWalker || !document.createRange) return out;
      var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, { acceptNode: function (n) {
        if (!n.nodeValue || !n.nodeValue.trim()) return NodeFilter.FILTER_REJECT;
        var pe = n.parentElement;
        if (!pe || pe.closest('.wa-fab,script,style,noscript,[hidden]')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      } });
      var rg = document.createRange(), n;
      while ((n = walker.nextNode())) {
        rg.selectNodeContents(n);
        var rs = rg.getClientRects();
        for (var i = 0; i < rs.length; i++) if (rs[i].width > 1 && rs[i].height > 1) out.push(rs[i]);
      }
      return out;
    }
    function hits(r, rects) {
      for (var i = 0; i < rects.length; i++) {
        var t = rects[i];
        if (!(t.right < r.left || t.left > r.right || t.bottom < r.top || t.top > r.bottom)) return true;
      }
      return false;
    }
    function setLift(px) { fabs.forEach(function (f) { f.style.setProperty('--fab-lift', px + 'px'); }); }
    function anyHover() { return fabs.some(function (f) { return hover[f.id]; }); }

    var lastClean = 0;
    function place() {
      if (anyHover()) return;
      var narrow = window.innerWidth <= 720;
      fabs.forEach(function (f) { f.style.transition = 'none'; f.classList.toggle('is-row', narrow); });
      setLift(0);
      void document.body.offsetHeight;
      var vh = window.innerHeight;
      var rects = textRects();
      function fabsRects() {
        return fabs.filter(function (f) { return !f.hidden; }).map(function (f) { return f.getBoundingClientRect(); });
      }
      function clean() {
        var rs = fabsRects();
        if (!rs.length) return false;
        for (var i = 0; i < rs.length; i++) {
          if (rs[i].top < 0 || rs[i].bottom > vh) return false;
          if (hits(rs[i], rects)) return false;
        }
        return true;
      }
      // نطاق ±60 بكسل حول الموضع الأصلي: الموضع نفسه أولًا، ثم نصعد ونهبط بالتبادل
      var chosen = null, k, cands, j, dy;
      if (clean()) chosen = 0;
      for (k = 6; k <= 60 && chosen === null; k += 6) {
        cands = [k, -k];
        for (j = 0; j < cands.length; j++) {
          dy = cands[j];
          setLift(dy);
          void document.body.offsetHeight;
          if (clean()) { chosen = dy; break; }
        }
      }
      if (chosen === null) chosen = lastClean;   // لا موضع خالٍ في النطاق: آخر موضع خالٍ
      else lastClean = chosen;
      setLift(chosen);
      void document.body.offsetHeight;
      fabs.forEach(function (f) { f.style.transition = ''; });
    }

    function onScroll() {
      fabs.forEach(function (f) { if (!hover[f.id]) f.classList.add('is-scrolling'); });
      clearTimeout(timer);
      ticking = true;
      timer = setTimeout(function () {
        ticking = false;
        fabs.forEach(function (f) { f.classList.remove('is-scrolling'); });
        place();
        // تمريرة ثانية بعد استقرار الصور البطيئة، لأن موضع النص قد يتغيّر بعد التمريرة الأولى
        setTimeout(function () { if (!anyHover()) place(); }, 800);
      }, 900);
    }
    fabs.forEach(function (f) {
      hover[f.id] = false;
      function enter() { hover[f.id] = true; f.classList.remove('is-scrolling'); f.classList.remove('is-away'); }
      function leave() { hover[f.id] = false; }
      f.addEventListener('pointerenter', enter);
      f.addEventListener('pointerleave', leave);
      f.addEventListener('focusin', enter);
      f.addEventListener('focusout', leave);
    });
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    // الصور البطيئة تزحزح النص بعد التمرير، فتُعاد الموضعة مرة كل ثانية في السكون
    setInterval(function () {
      if (document.hidden || ticking || anyHover()) return;
      place();
    }, 1000);
    if ('ResizeObserver' in window) {
      new ResizeObserver(function () { if (!ticking && !anyHover()) place(); }).observe(document.body);
    }
    onScroll();
  }

  /* ---------- قائمة الجوال ---------- */
  // مؤشر القسم النشط: يتبع موضع التمرير لا النقر
  function initNavSpy() {
    var nav = document.getElementById('siteNav');
    if (!nav) return;
    var ind = nav.querySelector('.nav-ind') || el('span', 'nav-ind');
    if (!ind.parentNode) nav.appendChild(ind);
    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    function update() {
      var mnav = document.getElementById('mobileNav');
      var mlinks = mnav ? Array.prototype.slice.call(mnav.querySelectorAll('a')) : [];
      var best = null, bestTop = -1e9;
      links.forEach(function (a) {
        var id = a.getAttribute('href').slice(1);
        var sec = document.getElementById(id);
        if (!sec) return;
        var t = sec.getBoundingClientRect().top;
        if (t - 140 <= 0 && t > bestTop) { bestTop = t; best = a; }
      });
      if (!best) best = links[0];
      if (!best) return;
      links.forEach(function (a) { a.classList.toggle('is-active', a === best); });
      var target = best.getAttribute('href');
      mlinks.forEach(function (a) { a.classList.toggle('is-active', a.getAttribute('href') === target); });
      var nr = nav.getBoundingClientRect(), br = best.getBoundingClientRect();
      ind.style.width = Math.round(br.width) + 'px';
      ind.style.transform = 'translateX(' + Math.round(br.left - nr.left) + 'px)';
      ind.style.opacity = '1';
    }
    if (!nav.__spy) {
      nav.__spy = true;
      window.addEventListener('scroll', update, { passive: true });
      window.addEventListener('resize', update);
      window.addEventListener('load', update);
    }
    update();
    requestAnimationFrame(update);
    setTimeout(update, 250);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(update);
  }

  function initMenu() {
    var btn = document.getElementById('menuBtn');
    var panel = document.getElementById('mobileMenu');
    var slot = document.getElementById('mobileLangSlot');
    var head = document.getElementById('siteHead');
    var toggle = document.getElementById('langToggle');
    if (!btn || !panel) return;
    var mq = window.matchMedia('(max-width: 720px)');

    function close() {
      panel.hidden = true;
      btn.setAttribute('aria-expanded', 'false');
    }
    function open() {
      panel.hidden = false;
      btn.setAttribute('aria-expanded', 'true');
      var first = panel.querySelector('a');
      if (first) first.focus({ preventScroll: true });
    }
    function place() {
      if (toggle) {
        if (mq.matches) { if (slot && toggle.parentElement !== slot) slot.appendChild(toggle); }
        else { if (toggle.parentElement !== head) head.appendChild(toggle); }
      }
      if (!mq.matches) close();
    }

    btn.addEventListener('click', function (e) {
      e.stopPropagation();
      if (panel.hidden) open(); else close();
    });
    panel.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a') : null;
      if (a) close();
    });
    document.addEventListener('click', function (e) {
      if (panel.hidden) return;
      if (panel.contains(e.target) || btn.contains(e.target)) return;
      close();
    });
    function focusables() {
      return Array.prototype.slice.call(panel.querySelectorAll('a,button'))
        .filter(function (n) { return !n.disabled && n.offsetParent !== null; });
    }
    document.addEventListener('keydown', function (e) {
      if (panel.hidden) return;
      if (e.key === 'Escape') { close(); btn.focus({ preventScroll: true }); return; }
      if (e.key !== 'Tab') return;
      var f = focusables();
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1], active = document.activeElement;
      // إن خرج التركيز من اللوحة لأي سبب، أعده إلى أولها
      if (!panel.contains(active)) { e.preventDefault(); first.focus({ preventScroll: true }); return; }
      if (e.shiftKey && active === first) { e.preventDefault(); last.focus({ preventScroll: true }); }
      else if (!e.shiftKey && active === last) { e.preventDefault(); first.focus({ preventScroll: true }); }
    });
    if (mq.addEventListener) mq.addEventListener('change', place); else if (mq.addListener) mq.addListener(place);
    place();
  }

  /* ---------- hero ---------- */
  /* مسار أيقونة واتساب نفسه المستخدم في الزر الثابت */
  function waGlyphSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.05-.52-.099-.148-.669-1.611-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893A11.821 11.821 0 0020.465 3.488"/></svg>';
  }

  /* تحميل مسبق لأول شريحة فقط، ويُحذف تلقائيًا إذا لم تكن هناك صور */
  function preloadFirstHero(c) {
    var first = (c.hero.images || [])[0];
    if (!first || !first.src) return;
    var l = document.querySelector('link[data-hero-preload]');
    if (!l) {
      l = document.createElement('link');
      l.rel = 'preload'; l.as = 'image';
      l.setAttribute('data-hero-preload', '1');
      document.head.appendChild(l);
    }
    if (l.getAttribute('href') !== first.src) l.setAttribute('href', first.src);
    l.fetchPriority = 'high';
  }

  function buildHero(c) {
    preloadFirstHero(c);
    var sec = el('section', 'hero');
    sec.id = 'hero';
    var media = el('div', 'hero-media');
    media.setAttribute('aria-hidden', 'true');
    sec.appendChild(media);
    sec.appendChild(el('div', 'hero-veil')).setAttribute('aria-hidden', 'true');

    var inner = el('div', 'hero-inner');
    var eyebrow = el('p', 'eyebrow reveal'); eyebrow.appendChild(both(c.hero.role));
    var name = el('h1', 'hero-name reveal'); name.appendChild(both(c.hero.name));
    var line = el('p', 'hero-line reveal'); line.appendChild(both(c.hero.line));
    inner.appendChild(eyebrow); inner.appendChild(name); inner.appendChild(line);

    sec.appendChild(inner);

    var images = (c.hero.images || []).slice(0, 4);
    // بلا صور: خلفية متدرّجة أنيقة بدل إطار مكسور
    if (!images.length) sec.classList.add('hero-noimg');
    state.heroInterval = c.hero.interval || 6000;
    state.slides = [];
    images.forEach(function (it, i) {
      var s = el('div', 'slide' + (i === 0 ? ' is-active no-anim' : '') + (it.mirror === false ? ' no-mirror' : ''));
      var art = el('div', 'art hero-art v' + (i % 3));
      var img = el('img', 'cover-img hero-img');
      img.alt = it.alt || '';
      // نقطة التركيز: تمنع قصّ الوجه عند اختلاف مقاس الشاشة
      if (it.focal) img.style.objectPosition = String(it.focal);
      img.loading = i === 0 ? 'eager' : 'lazy';
      img.decoding = 'async';
      if (i === 0) img.fetchPriority = 'high';
      if (it.srcset) img.setAttribute('srcset', it.srcset);
      if (it.sizes) img.setAttribute('sizes', it.sizes);
      img.dataset.src = it.src;
      art.appendChild(img);
      s.appendChild(art);
      media.appendChild(s);
      state.slides.push(s);
    });
    sec.classList.toggle('hero--single', state.slides.length === 1);
    sec.classList.toggle('hero--full', state.slides.length === 1);
    if (state.slides.length) {
      loadSlide(0); setTimeout(syncHeroMirror, 0); setTimeout(alignHeroText, 0); setTimeout(fitHeroLine, 0); setTimeout(alignHeroEyes, 0);
      requestAnimationFrame(function () { requestAnimationFrame(function () {
        var f = state.slides[0]; if (f) f.classList.remove('no-anim');
      }); });
    }
    if (state.slides.length > 1 && !reduce.matches) startSlides();
    return sec;
  }
  function loadSlide(i) {
    var s = state.slides[i];
    if (!s) return;
    var img = s.querySelector('img');
    if (img && !img.getAttribute('src') && img.dataset.src) img.src = img.dataset.src;
  }
  // حافة النص في الواجهة تبدأ من حيث ينتهي الاسم في الشريط، مقيسة من الـDOM
  function alignHeroText() {
    var hero = document.querySelector('.hero--full');
    var brand = document.querySelector('.brand-name');
    if (!hero || !brand) return;
    if (window.innerWidth <= 720) {
      hero.style.removeProperty('--hero-pad-start');
      hero.style.removeProperty('--hero-pad-end');
      return;
    }
    var r = brand.getBoundingClientRect();
    var vw = document.documentElement.clientWidth;
    // padding-inline-start هو الحافة التي يبدأ منها النص: يسارًا في LTR ويمينًا في RTL
    var start = (document.documentElement.getAttribute('dir') === 'rtl')
      ? Math.max(0, Math.round(vw - r.left))
      : Math.max(0, Math.round(r.right));
    hero.style.setProperty('--hero-pad-start', start + 'px');
    hero.style.removeProperty('--hero-pad-end');
  }
  window.addEventListener('resize', alignHeroText);

  // الجملة الإنجليزية في سطر واحد بعرض الاسم نفسه
  function fitHeroLine() {
    var hero = document.querySelector('.hero--full');
    if (!hero) return;
    var name = hero.querySelector('.hero-name'), line = hero.querySelector('.hero-line');
    if (!name || !line) return;
    if (window.innerWidth < 721) {
      line.style.removeProperty('font-size');
      line.style.removeProperty('white-space');
      line.style.removeProperty('max-width');
      return;
    }
    line.style.maxWidth = 'none';
    line.style.whiteSpace = 'nowrap';
    // المساواة بعرض الحبر لا بعرض الصندوق: حبر السطر = حبر الاسم، في اللغتين
    var span = line.querySelector('.' + state.lang) || line;
    var nameSpan = name.querySelector('.' + state.lang) || name;
    var c = document.createElement('canvas').getContext('2d');
    function inkOf(el) {
      var cs = getComputedStyle(el);
      c.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
      var t = el.textContent.replace(/\s+/g, ' ').trim();
      if (!t) return 0;
      var m = c.measureText(t);
      var ls = parseFloat(cs.letterSpacing); if (isNaN(ls)) ls = 0;
      return (m.actualBoundingBoxLeft + m.actualBoundingBoxRight) + ls * (t.length - 1);
    }
    var nameInk = inkOf(nameSpan);
    if (!(nameInk > 0)) return;
    for (var pass = 0; pass < 2; pass++) {
      var sentInk = inkOf(span);
      if (!(sentInk > 0)) return;
      var fs = parseFloat(getComputedStyle(span).fontSize) * (nameInk / sentInk);
      line.style.fontSize = fs.toFixed(2) + 'px';
    }
  }
  window.addEventListener('resize', function () { fitHeroLine(); });

  // سطر الدور: مركزه على مركز حبر الاسم نفسه (الإنجليزية على سطح المكتب)
  // الحبر يُقاس من مستطيلات الحروف المرسومة نفسها، لا من صندوق العنصر
  function inkBox(el) {
    var tn = el.firstChild;
    while (tn && tn.nodeType !== 3) tn = tn.nextSibling;
    if (!tn) return null;
    var t = tn.textContent, minx = 1e9, maxx = -1, r = document.createRange();
    for (var i = 0; i < t.length; i++) {
      if (/\s/.test(t.charAt(i))) continue;
      r.setStart(tn, i); r.setEnd(tn, i + 1);
      var rr = r.getBoundingClientRect();
      if (rr.width > 0) { if (rr.left < minx) minx = rr.left; if (rr.right > maxx) maxx = rr.right; }
    }
    if (maxx < minx) return null;
    return { left: minx, right: maxx, center: (minx + maxx) / 2 };
  }
  function centerRoleLine() {
    var hero = document.querySelector('.hero--full');
    if (!hero) return;
    var eb = hero.querySelector('.eyebrow'), nm = hero.querySelector('.hero-name');
    if (!eb || !nm) return;
    if (state.lang !== 'en' || window.innerWidth < 721) { eb.style.removeProperty('transform'); return; }
    eb.style.transform = 'none';
    var nameInk = inkBox(nm.querySelector('.en') || nm);
    var ebInk = inkBox(eb.querySelector('.en') || eb);
    if (!nameInk || !ebInk) return;
    eb.style.transform = 'translateX(' + (nameInk.center - ebInk.center).toFixed(2) + 'px)';
  }
  window.addEventListener('resize', function () { centerRoleLine(); });
  window.addEventListener('load', function () { centerRoleLine(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { centerRoleLine(); });
  [150, 450, 1000, 1800].forEach(function (ms) { setTimeout(centerRoleLine, ms); });
  /* موضع التمرير: ارتفاع الشريط الثابت (في حالته الملتصقة) + هامش، وارتفاع التذييل */
  function syncScrollOffset() {
    var head = document.getElementById('siteHead'), foot = document.getElementById('foot');
    if (!head) return;
    var root = document.documentElement;
    var stuck = head.classList.contains('is-stuck');
    // القياس في الحالة الملتصقة مع تعطيل الانتقال حتى لا تُقرأ قيمة الحالة السابقة
    if (!stuck) { head.style.transition = 'none'; head.classList.add('is-stuck'); }
    var hh = head.getBoundingClientRect().height;
    if (!stuck) { head.classList.remove('is-stuck'); head.style.transition = ''; }
    if (!(hh > 0)) hh = 90;
    root.style.setProperty('--head-offset', Math.round(hh + 20) + 'px');
    if (foot) {
      var fh = foot.getBoundingClientRect().height;
      if (fh > 0) root.style.setProperty('--foot-h', Math.round(fh) + 'px');
    }
  }
  window.addEventListener('resize', function () { syncScrollOffset(); });
  window.addEventListener('load', function () { syncScrollOffset(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { syncScrollOffset(); });
  [0, 150, 450, 1000].forEach(function (ms) { setTimeout(syncScrollOffset, ms); });
  window.addEventListener('load', function () { fitHeroLine(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitHeroLine(); });
  [150, 450, 1000, 1800].forEach(function (ms) { setTimeout(fitHeroLine, ms); });

  // الإنجليزية على سطح المكتب: منتصف حبر الاسم على مستوى عيني الصورة (40% من ارتفاع الصورة)
  var EYE_RATIO = 0.40;
  function alignHeroEyes() {
    var hero = document.querySelector('.hero--full');
    if (!hero) return;
    var inner = hero.querySelector('.hero-inner'), name = hero.querySelector('.hero-name'), img = hero.querySelector('.hero-img');
    if (!inner || !name || !img) return;
    if (state.lang !== 'en' || window.innerWidth < 721) { inner.style.removeProperty('transform'); return; }
    var span = name.querySelector('.en') || name;
    inner.style.transform = 'none';
    var ir = img.getBoundingClientRect();
    var eyeY = ir.top + ir.height * EYE_RATIO;
    var cs = getComputedStyle(span);
    var c = document.createElement('canvas').getContext('2d');
    c.font = cs.fontStyle + ' ' + cs.fontWeight + ' ' + cs.fontSize + ' ' + cs.fontFamily;
    var m = c.measureText(span.textContent.replace(/\s+/g, ' ').trim());
    var probe = document.createElement('span');
    probe.style.cssText = 'display:inline-block;width:0;height:0;vertical-align:baseline';
    span.appendChild(probe);
    var baseline = probe.getBoundingClientRect().bottom;
    probe.remove();
    // اطرح أي إزاحة من حركة الكشف على الاسم نفسه حتى تُقاس الهندسة الحقيقية
    var ty = 0, mt = getComputedStyle(name).transform;
    if (mt && mt !== 'none') { var pm = mt.match(/matrix\(([^)]+)\)/); if (pm) { var vv = pm[1].split(','); ty = parseFloat(vv[5]) || 0; } }
    var center = baseline - ty - (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2;
    var dx = -Math.round(window.innerWidth * 0.05);
    inner.style.transform = 'translate(' + dx + 'px,' + (eyeY - center).toFixed(2) + 'px)';
  }
  window.addEventListener('resize', function () { alignHeroEyes(); });
  window.addEventListener('load', function () { alignHeroEyes(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { alignHeroEyes(); });
  [150, 450, 1000, 1800].forEach(function (ms) { setTimeout(alignHeroEyes, ms); });

  function syncHeroMirror() {
    var hero = document.querySelector('.hero');
    if (!hero) return;
    var active = hero.querySelector('.slide.is-active');
    var flip = active && active.classList.contains('no-mirror');
    hero.classList.toggle('hero--flip-text', !!flip);
  }

  function advanceSlide() {
    if (state.slides.length < 2) return;
    var next = (state.slideIndex + 1) % state.slides.length;
    loadSlide(next);
    loadSlide((next + 1) % state.slides.length);
    state.slides[next].classList.add('is-active');
    state.slides[state.slideIndex].classList.remove('is-active');
    state.slideIndex = next;
    syncHeroMirror();
  }
  function startSlides() {
    stopSlides();
    state.slideTimer = setInterval(advanceSlide, state.heroInterval);
  }
  function stopSlides() {
    if (state.slideTimer) { clearInterval(state.slideTimer); state.slideTimer = null; }
  }

  /* الأرقام الثلاثة تعدّ من قيمة أقل إلى قيمتها النهائية مرة واحدة عند ظهورها.
     مع prefers-reduced-motion تظهر القيمة النهائية مباشرة. */
  function countUp(box) {
    var nodes = Array.prototype.slice.call(box.querySelectorAll('.num-val'));
    var items = [];
    nodes.forEach(function (n) {
      var final = n.textContent.trim();
      var m = final.match(/^([^0-9]*)([0-9][0-9,]*)(.*)$/);
      if (!m) return;
      var target = parseInt(m[2].replace(/,/g, ''), 10);
      items.push({
        node: n, pre: m[1], post: m[3], target: target,
        start: target >= 1000 ? Math.max(0, target - 20) : 0,
        comma: m[2].indexOf(',') > -1
      });
    });
    if (!items.length || reduce.matches || !('IntersectionObserver' in window)) return;
    function fmt(it, v) { return it.pre + (it.comma ? v.toLocaleString('en-US') : String(v)) + it.post; }
    items.forEach(function (it) { it.node.textContent = fmt(it, it.start); });
    var done = false;
    function run() {
      var t0 = null, dur = 1200;
      function step(ts) {
        if (t0 === null) t0 = ts;
        var p = Math.min(1, (ts - t0) / dur);
        var e = 1 - Math.pow(1 - p, 3);
        items.forEach(function (it) { it.node.textContent = fmt(it, Math.round(it.start + (it.target - it.start) * e)); });
        if (p < 1) requestAnimationFrame(step);
        else items.forEach(function (it) { it.node.textContent = fmt(it, it.target); });
      }
      requestAnimationFrame(step);
    }
    var io = new IntersectionObserver(function (ents) {
      ents.forEach(function (en) {
        if (en.isIntersecting && !done) { done = true; io.disconnect(); run(); }
      });
    }, { threshold: 0.35 });
    io.observe(box);
  }

  /* ---------- summary ---------- */
  function buildSummary(c) {
    var sec = el('section', 'about');
    sec.id = 'summary';
    var wrap = el('div', 'about-inner');

    var numbers = el('div', 'numbers reveal');
    (c.summary.numbers || []).forEach(function (n) {
      var item = el('div', 'num-item');
      item.appendChild(el('span', 'num-val', n.value));
      var lab = el('span', 'num-lab'); lab.appendChild(both(n.label)); item.appendChild(lab);
      numbers.appendChild(item);
    });
    sec.appendChild(numbers);
    countUp(numbers);

    // النص قد يأتي عدة فقرات مفصولة بسطر فارغ، فتُرسم فقرات لا سطرًا واحدًا
    var lede = el('div', 'lede reveal');
    ['ar', 'en'].forEach(function (k) {
      var box = el('div', k);
      String((c.summary.text && c.summary.text[k]) || '').split(/\n{2,}/).forEach(function (part) {
        var t = part.trim();
        if (t) box.appendChild(el('p', 'lede-p', t));
      });
      lede.appendChild(box);
    });
    wrap.appendChild(lede);
    // العنوان لم يبق ظاهرًا: النص بين خطّي القسم، والاسم للتنقل وقارئ الشاشة
    wrap.appendChild(el('div', 'sec-rule'));
    sec.appendChild(wrap);
    return sec;
  }

  /* ---------- works ---------- */
  function catLabel(cats, key) {
    for (var i = 0; i < cats.length; i++) if (cats[i].key === key) return cats[i];
    return { en: key, ar: key };
  }
  function startSeconds(str) {
    var m = String(str).match(/[?&](?:t|start)=([0-9hms]+)/i);
    if (!m) return null;
    var v = m[1];
    if (/^[0-9]+$/.test(v)) return parseInt(v, 10);
    var total = 0, found = false, mm;
    if ((mm = v.match(/([0-9]+)h/i))) { total += parseInt(mm[1], 10) * 3600; found = true; }
    if ((mm = v.match(/([0-9]+)m/i))) { total += parseInt(mm[1], 10) * 60; found = true; }
    if ((mm = v.match(/([0-9]+)s/i))) { total += parseInt(mm[1], 10); found = true; }
    return found ? total : null;
  }
  function parseYouTube(value) {
    var raw = String(value == null ? '' : value).trim();
    if (!raw) return { id: '', start: null };
    if (/^[A-Za-z0-9_-]{11}$/.test(raw)) return { id: raw, start: null };
    var start = startSeconds(raw), m;
    if ((m = raw.match(/youtu\.be\/([A-Za-z0-9_-]{11})/))) return { id: m[1], start: start };
    if ((m = raw.match(/[?&]v=([A-Za-z0-9_-]{11})/))) return { id: m[1], start: start };
    if ((m = raw.match(/\/(?:shorts|embed|live|v)\/([A-Za-z0-9_-]{11})/))) return { id: m[1], start: start };
    if ((m = raw.match(/([A-Za-z0-9_-]{11})/))) return { id: m[1], start: start };
    return { id: '', start: null };
  }

  // مقاسات يوتيوب المتاحة، ونختار أقربها إلى عرض البطاقة مضروبًا في 2 (بكسل الجهاز).
  // الرأسي استثناء متفق عليه: مصدره عمود داخل إطار 16:9 فيأخذ maxres دائمًا.
  var YT_SIZES = [['mqdefault', 320], ['hqdefault', 480], ['sddefault', 640], ['maxresdefault', 1280]];
  function sizeIndexFor(cssWidth) {
    var need = cssWidth * 2;
    for (var i = 0; i < YT_SIZES.length - 1; i++) {
      var mid = Math.sqrt(YT_SIZES[i][1] * YT_SIZES[i + 1][1]); // الحد بين مقاسين
      if (need < mid) return i;
    }
    return YT_SIZES.length - 1;
  }
  function ytChain(ytId, idx) {
    var out = [];
    for (var i = idx; i >= 0; i--) out.push('https://i.ytimg.com/vi/' + ytId + '/' + YT_SIZES[i][0] + '.jpg');
    out.push('https://i.ytimg.com/vi/' + ytId + '/maxresdefault.jpg');
    return out;
  }
  function coverSources(video, index, ytId, idx) {
    var out = [];
    if (video.thumb) out.push(video.thumb);
    if (ytId) {
      out = out.concat(ytChain(ytId, idx));
      out.push('assets/img/covers/' + ytId + '.jpg');
    }
    out.push('assets/img/covers/' + pad2(index + 1) + '.jpg');
    return out;
  }
  function buildCard(c, video, index) {
    var square = video.shape === 'square';
    var isVert = (typeof video.reels === 'boolean') ? video.reels : !!VERTICAL_IDS[video.id];
    var li = el('li', 'card' + (video.featured ? ' card--feature' : '') + (square ? ' card--square' : '') + (isVert ? ' card--vertical' : ''));
    li.style.setProperty('--i', String(index % 6));

    var btn = el('button', 'card-btn');
    btn.type = 'button';

    var cover = el('span', 'cover');
    var art = el('span', 'cover-art');
    var img = el('img', 'cover-img');
    img.alt = (video.title && video.title.en) || '';
    img.loading = 'lazy';
    img.decoding = 'async';
    var yt = parseYouTube(video.id);
    if (yt.id) img.setAttribute('data-yt', yt.id);
    var startIdx = 2;
    var queue = coverSources(video, index, yt.id, startIdx);
    var qi = 0;
    function tryNext() {
      if (qi >= queue.length) { img.remove(); return; }
      img.src = queue[qi++];
    }
    img.__reload = function (idx) {
      if (img.getAttribute('data-idx') === String(idx)) return;
      img.setAttribute('data-idx', String(idx));
      queue = coverSources(video, index, yt.id, idx);
      qi = 0;
      tryNext();
    };
    img.addEventListener('error', tryNext);
    img.addEventListener('load', function () { if (img.naturalWidth > 0) li.classList.add('has-photo'); });
    if (yt.id) img.__reload(startIdx); else tryNext();
    art.appendChild(img);
    art.appendChild(el('span', 'cover-shade'));
    cover.appendChild(art);
    cover.appendChild(el('span', 'cover-frame'));
    cover.appendChild(el('span', 'cover-num', pad2(index + 1)));
    // وسم الصنف على المصغّرة أُزيل: المصغّرة تكفي لتمييز النوع

    // شريط تحكمنا تحت الإطار، خارج مساحة الفيديو تمامًا.
    // controls=0 يخفي أزرار يوتيوب، والتحكم يمر عبر IFrame Player API بالرسائل.
    var wrap = el('div', 'player-wrap');
    var player = el('span', 'player');
    var bar = el('div', 'player-bar');
    var playBtn = el('button', 'pb-btn pb-play');
    playBtn.type = 'button';
    var muteBtn = el('button', 'pb-btn pb-mute');
    muteBtn.type = 'button';
    var expandBtn = el('button', 'pb-btn pb-expand');
    expandBtn.type = 'button';
    expandBtn.setAttribute('aria-label', 'Expand');
    expandBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M9 4H4v5M15 4h5v5M9 20H4v-5M15 20h5v-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    var close = el('button', 'pb-btn pb-close', '✕');
    close.type = 'button';
    close.setAttribute('aria-label', 'Close');
    setPlayIcon(playBtn, true);
    setMuteIcon(muteBtn, false);
    bar.appendChild(playBtn);
    bar.appendChild(muteBtn);
    bar.appendChild(expandBtn);
    var shareBtn = el('button', 'pb-btn pb-share');
    shareBtn.type = 'button';
    shareBtn.setAttribute('aria-label', 'Share');
    shareBtn.innerHTML = SHARE_ICON;
    bar.appendChild(shareBtn);
    bar.appendChild(close);
    wrap.appendChild(player);
    wrap.appendChild(bar);

    // العنوان ليس ظاهرًا على البطاقة، لكنه اسم الزر لقارئ الشاشة ونص بديل للصورة
    // عناوين الأعمال بالإنجليزية في اللغتين: لا عنوان عربي على الصفحة
    var cleanT = cleanTitle(video.title);
    var label = (cleanT && cleanT.en) || '';
    btn.setAttribute('aria-label', label);
    var meta = el('span', 'card-meta');
    var title = el('span', 'card-title', label);
    meta.appendChild(title);

    btn.appendChild(cover);
    btn.appendChild(meta);
    li.appendChild(btn);
    li.appendChild(wrap);

    li.__o = { c: c, video: video, player: player, close: close };
    btn.addEventListener('click', function () { openPlayer(c, li, video, player, close); });
    // الجوال: إن أُلغيت نقرة المتصفح المصطنعة (iOS)، يُفتح المشغّل من رفع الإصبع نفسه.
    // الشرطان: حركة أقل من 12 بكسل ومدة أقل من 900 مللي، حتى لا يُحسب السحب نقرة.
    var tapStart = null;
    btn.addEventListener('pointerdown', function (e) {
      state.lastPointer = e.pointerType || 'mouse';
      tapStart = { x: e.clientX, y: e.clientY, t: Date.now() };
    });
    btn.addEventListener('pointerup', function (e) {
      if (!tapStart) return;
      var dx = Math.abs(e.clientX - tapStart.x);
      var dy = Math.abs(e.clientY - tapStart.y);
      var dt = Date.now() - tapStart.t;
      tapStart = null;
      if (dx > 12 || dy > 12 || dt > 900) return;
      if (li.classList.contains('is-playing')) return;
      openPlayer(c, li, video, player, close);
    });
    close.addEventListener('click', function (ev) { ev.stopPropagation(); closePlayer(li, player); });
    expandBtn.addEventListener('click', function (ev) { ev.stopPropagation(); toggleExpand(li, expandBtn); });
    shareBtn.addEventListener('click', function (ev) { shareWork(ev, c, video); });
    playBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var frame = player.querySelector('iframe');
      var playing = li.getAttribute('data-yt') === 'playing';
      ytCmd(frame, playing ? 'pauseVideo' : 'playVideo');
      setPlayIcon(playBtn, !playing);
      li.setAttribute('data-yt', playing ? 'paused' : 'playing');
    });
    muteBtn.addEventListener('click', function (ev) {
      ev.stopPropagation();
      var frame = player.querySelector('iframe');
      var muted = li.getAttribute('data-muted') === '1';
      ytCmd(frame, muted ? 'unMute' : 'mute');
      setMuteIcon(muteBtn, !muted);
      li.setAttribute('data-muted', muted ? '0' : '1');
    });
    return li;
  }
  var YT_ORIGIN = 'https://www.youtube-nocookie.com';
  var PLAY_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg>';
  var PAUSE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M8 5h3v14H8zM13 5h3v14h-3z" fill="currentColor"/></svg>';
  var SOUND_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9v6h3l4 3.5v-13L7 9H4zm11.5-1.2a5 5 0 0 1 0 8.4M17.8 5a8.5 8.5 0 0 1 0 14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var SHARE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M12 16V4m0 0L7.5 8.5M12 4l4.5 4.5M5 14v5.5h14V14" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  var MUTE_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M4 9v6h3l4 3.5v-13L7 9H4z" fill="currentColor"/><path d="M15 9.5l5 5M20 9.5l-5 5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>';
  function setPlayIcon(btn, playing) {
    if (!btn) return;
    btn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    btn.setAttribute('aria-label', playing ? 'Pause' : 'Play');
  }
  function setMuteIcon(btn, muted) {
    if (!btn) return;
    btn.innerHTML = muted ? MUTE_ICON : SOUND_ICON;
    btn.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }
  /* إخفاء الترجمة داخل الإطار: لا معامل موثّق يمنع ترجمة اختارها المشاهد،
     وإلغاء تحميل وحدة الترجمة في المشغّل يوقفها فعليًا (مُختبَر في متصفح حقيقي). */
  function killCaptions(frame) {
    if (!frame || !frame.contentWindow) return;
    try {
      if (!frame.__listen) {
        frame.__listen = true;
        frame.contentWindow.postMessage(JSON.stringify({ event: 'listening', id: 1 }), YT_ORIGIN);
      }
    } catch (e) {}
    // مسح المسار المختار أولًا: إلغاء تحميل الوحدة وحده لا يزيل سطر ترجمة معروضًا
    try {
      frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'setOption', args: ['captions', 'track', {}] }), YT_ORIGIN);
    } catch (e) {}
    ['captions', 'cc'].forEach(function (m) {
      try {
        frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: 'unloadModule', args: [m] }), YT_ORIGIN);
      } catch (e) {}
    });
  }
  /* لا نرسلها مع كل رسالة من المشغّل، بل مرة كل ثانيتين لكل إطار */
  function killCaptionsSoon(frame) {
    if (!frame) return;
    var now = Date.now();
    if (frame.__killAt && now - frame.__killAt < 2000) return;
    frame.__killAt = now;
    killCaptions(frame);
  }
  function ytCmd(frame, func, args) {
    if (!frame || !frame.contentWindow) return;
    try { frame.contentWindow.postMessage(JSON.stringify({ event: 'command', func: func, args: args || [] }), YT_ORIGIN); } catch (e) {}
  }
  function watchYtMessages() {
    window.addEventListener('message', function (e) {
      if (e.origin !== YT_ORIGIN) return;
      var d = null;
      try { d = typeof e.data === 'string' ? JSON.parse(e.data) : e.data; } catch (x) { return; }
      if (!d) return;
      var frames = document.querySelectorAll('.card.is-playing iframe');
      var card = null, frame = null;
      for (var i = 0; i < frames.length; i++) {
        if (frames[i].contentWindow === e.source) { card = frames[i].closest('.card'); frame = frames[i]; break; }
      }
      if (!card) return;
      if (d.event === 'onReady') {
        // لا يُرفع البوستر هنا: يُرفع عند بدء الصورة فعليًا، فلا يرى المشاهد إلا الفيديو
        killCaptions(frame);
        ytCmd(frame, 'playVideo');
        // إن منع المتصفح التشغيل التلقائي، يُرفع البوستر سريعًا بدل تركه يغطي مشغّلًا واقفًا
        setTimeout(function () {
          if (card.classList.contains('is-arming')) card.classList.remove('is-arming');
        }, 1500);
        return;
      }
      var st = null;
      if (d.event === 'onStateChange') st = d.info;
      if (d.event === 'infoDelivery' && d.info && typeof d.info.playerState === 'number') st = d.info.playerState;
      if (st !== null) {
        var pb = card.querySelector('.pb-play');
        setPlayIcon(pb, st === 1);
        card.setAttribute('data-yt', st === 1 ? 'playing' : 'paused');
        // البوستر يُرفع عند أول صورة فيديو حقيقية فقط
        if (st === 1) card.classList.remove('is-arming');
        // أي تغيّر حالة (تشغيل، إيقاف، إعادة، تقديم) يعيد فرض إخفاء الترجمة
        killCaptionsSoon(frame);
      }
    });
  }
  /* رابط دائم لكل عمل: ?work=<videoId> يفتح الصفحة والمشغّل على هذا العمل */
  /* رابط المشاركة: صفحة ثابتة لكل عمل، بلغتها، ووسومها الخاصة بها */
  function workUrl(video) {
    var yt = parseYouTube(video.id);
    if (!yt.id) return location.origin + '/';
    var u = new URL(location.href);
    u.pathname = '/w/' + yt.id + '/' + (state.lang === 'ar' ? 'ar/' : '');
    u.search = '';
    u.hash = '';
    return u.toString();
  }
  function legacyCopy(text) {
    var ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) {}
    ta.remove();
  }
  function shareWork(ev, c, video) {
    ev.stopPropagation();
    var url = workUrl(video);
    var title = ((video.title && video.title.en) || 'Ammar Salama');
    var said = state.lang === 'ar' ? 'تم نسخ الرابط' : 'Link copied';
    if (navigator.share) {
      navigator.share({ title: title, text: title, url: url }).catch(function () {});
      return;
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () { toast(said); }, function () { legacyCopy(url); toast(said); });
    } else {
      legacyCopy(url);
      toast(said);
    }
  }
  /* فتح عمل من الرابط عند التحميل: مشغّل كبير يغطي الشاشة، لا تمرير إلى بطاقة */
  function openFromUrl() {
    var id = new URLSearchParams(location.search).get('work');
    if (!id) return;
    var c = state.c;
    var video = null;
    (c.works.videos || []).forEach(function (v) { if (v.id === id) video = v; });
    if (!video) return;
    openWorkOverlay(c, video);
  }

  function openWorkOverlay(c, video) {
    var yt = parseYouTube(video.id);
    if (!yt.id) { toast(pick(c.ui.noVideo)); return; }
    var old = document.getElementById('workOverlay');
    if (old) old.parentNode.removeChild(old);
    var ov = el('div', 'work-overlay');
    ov.id = 'workOverlay';
    var frame = el('div', 'wo-frame');
    var box = el('div', 'wo-player');
    var iframe = document.createElement('iframe');
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + yt.id + '?autoplay=1&rel=0&modestbranding=1&playsinline=1'
      + '&controls=1&enablejsapi=1&origin=' + encodeURIComponent(location.origin)
      + '&cc_load_policy=0&iv_load_policy=3' + (yt.start ? '&start=' + yt.start : '');
    iframe.title = (video.title && video.title.en) || '';
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.setAttribute('webkitallowfullscreen', 'true');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    box.appendChild(iframe);
    var close = el('button', 'wo-close');
    close.type = 'button';
    close.setAttribute('aria-label', pick(c.ui.close) || 'Close');
    close.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/></svg>';
    frame.appendChild(box); frame.appendChild(close); ov.appendChild(frame);
    document.body.appendChild(ov);
    document.documentElement.classList.add('has-overlay');
    killCaptions(iframe);
    [800, 2500, 5000].forEach(function (ms) { setTimeout(function () { killCaptions(iframe); }, ms); });
    var ccTimer = setInterval(function () { killCaptions(iframe); }, 3000);
    function shut() {
      clearInterval(ccTimer);
      document.removeEventListener('keydown', onKey);
      document.documentElement.classList.remove('has-overlay');
      if (ov.parentNode) ov.parentNode.removeChild(ov);
      var u = new URL(location.href);
      u.searchParams.delete('work');
      history.replaceState(null, '', u.toString());
      applyMeta(c, null);
      var first = document.querySelector('.works .card-btn');
      if (first) first.focus({ preventScroll: true });
    }
    function onKey(e) { if (e.key === 'Escape') shut(); }
    close.addEventListener('click', shut);
    document.addEventListener('keydown', onKey);
    setTimeout(function () { close.focus({ preventScroll: true }); }, 60);
  }

  function openPlayer(c, card, video, player, close) {
    var yt = parseYouTube(video.id);
    if (!yt.id) { toast(pick(c.ui.noVideo)); return; }
    if (state.openCard && state.openCard !== card) closePlayer(state.openCard, state.openCard.querySelector('.player'));
    if (card.classList.contains('is-playing')) return;
    // لا إطار ثانٍ أبدًا: أي إطار سابق يُزال قبل إنشاء الجديد
    var stale = player.querySelector('iframe');
    if (stale) stale.remove();
    var iframe = document.createElement('iframe');
    // الصوت من النقرة الأولى: لا تُضاف mute. الشرط أن يُنشأ الإطار ويأخذ مصدره
    // داخل معالج الإيماءة نفسه وبشكل متزامن، بلا مؤقت ولا await ولا إعادة رسم.
    iframe.src = 'https://www.youtube-nocookie.com/embed/' + yt.id + '?autoplay=1&rel=0&modestbranding=1&playsinline=1'
      + '&controls=0&enablejsapi=1&origin=' + encodeURIComponent(location.origin)
      + '&cc_load_policy=0&iv_load_policy=3'
      + (yt.start ? '&start=' + yt.start : '');
    iframe.title = (video.title && video.title.en) || '';
    // fullscreen داخل قائمة allow مطلوب في Safari الحديث لزر ملء الشاشة داخل المشغّل،
    // وallowfullscreen وحدها صيغة قديمة لا تكفي وحدها هناك
    iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
    iframe.allowFullscreen = true;
    iframe.setAttribute('webkitallowfullscreen', 'true');
    iframe.setAttribute('referrerpolicy', 'strict-origin-when-cross-origin');
    // البوستر يغطي المشغّل حتى يجهز ويُطفأ مسار الترجمة، فلا يرى المشاهد ترجمة لحظة
    var coverImg = card.querySelector('.cover-img');
    if (coverImg && coverImg.currentSrc) {
      card.style.setProperty('--poster', 'url("' + coverImg.currentSrc + '")');
      card.style.setProperty('--poster-pos', coverImg.style.objectPosition || '50% 50%');
    }
    card.classList.add('is-arming');
    player.appendChild(iframe);
    [800, 2500, 5000].forEach(function (ms) { setTimeout(function () { killCaptions(player.querySelector('iframe')); }, ms); });
    // إعادة الفرض كل 3 ثوانٍ أثناء فتح المشغّل، حتى لا تعود الترجمة في أي لحظة
    if (card.__ccTimer) clearInterval(card.__ccTimer);
    card.__ccTimer = setInterval(function () {
      var fr = player.querySelector('iframe');
      if (!fr) { clearInterval(card.__ccTimer); card.__ccTimer = null; return; }
      killCaptions(fr);
    }, 3000);
    setTimeout(function () { card.classList.remove('is-arming'); }, 5000);
    card.setAttribute('data-yt', 'playing');   // autoplay=1: يبدأ مشغّلًا
    card.setAttribute('data-muted', '0');
    card.classList.add('is-playing');
    state.openCard = card;
    if (close) close.focus({ preventScroll: true });
  }
  function closePlayer(card, player) {
    if (!card) return;
    if (card.__ccTimer) { clearInterval(card.__ccTimer); card.__ccTimer = null; }
    card.classList.remove('is-arming');
    var iframe = player && player.querySelector('iframe');
    if (iframe) {
      // إفراغ المصدر أولًا يوقف الصوت والتشغيل فورًا، ثم يُزال العنصر من الصفحة
      try { iframe.src = 'about:blank'; } catch (e) {}
      iframe.remove();
    }
    card.classList.remove('is-playing');
    card.classList.remove('is-expanded');
    card.removeAttribute('data-yt');
    card.removeAttribute('data-muted');
    document.documentElement.classList.remove('has-expanded');
    if (state.openCard === card) state.openCard = null;
  }
  function toggleExpand(card, btn) {
    var on = card.classList.toggle('is-expanded');
    document.documentElement.classList.toggle('has-expanded', on);
    if (btn) {
      btn.setAttribute('aria-label', on ? 'Collapse' : 'Expand');
      btn.classList.toggle('is-on', on);
    }
  }
  function buildWorks(c) {
    var sec = el('section', 'works');
    sec.id = 'works';
    var head = el('div', 'sec-head reveal');
    var h2 = el('h2', 'sec-title'); h2.appendChild(both(c.works.title));
    head.appendChild(h2);
    sec.appendChild(head);

    // صف التصنيفات أُزيل: الأعمال شبكة واحدة، والمصغّرات تكفي لتمييز النوع

    var all = c.works.videos || [];
    // الأعمال الرأسية تبقى في صفّها كما كانت قبل حذف العنوان؛ القائمة من بيانات ما قبل التغيير
    var landscape = [], vertical = [];
    // الصف يُبنى من مفتاح «reels» في البيانات؛ قائمة المعرّفات تبقى احتياطًا للبيانات القديمة
    var anyFlag = all.some(function (v) { return typeof v.reels === 'boolean'; });
    all.forEach(function (v, i) {
      var inRow = anyFlag ? v.reels === true : !!VERTICAL_IDS[v.id];
      (inRow ? vertical : landscape).push({ v: v, i: i });
    });

    var grid = el('ul', 'grid');
    grid.id = 'grid';
    landscape.forEach(function (x) { grid.appendChild(buildCard(c, x.v, x.i)); });
    sec.appendChild(grid);

    var reelsWrap = el('div', 'reels');
    reelsWrap.hidden = vertical.length === 0;
    var rgrid = el('ul', 'reels-grid');
    vertical.forEach(function (x) { rgrid.appendChild(buildCard(c, x.v, x.i)); });
    reelsWrap.appendChild(rgrid);
    sec.appendChild(reelsWrap);

    var empty = el('p', 'empty');
    empty.hidden = true;
    empty.appendChild(both(c.ui.empty));
    sec.appendChild(empty);
    state.grid = grid; state.empty = empty; state.reels = reelsWrap;
    return sec;
  }
  function setFilter(btn, key) {
    state.filter = key;
    var shown = 0, shownV = 0;
    document.querySelectorAll('.works .card').forEach(function (card) {
      var v = card.classList.contains('card--vertical');
      card.hidden = false; shown++; if (v) shownV++;
    });
    if (state.reels) state.reels.hidden = shownV === 0;
    if (state.grid) state.grid.hidden = (shown - shownV) === 0;
    state.empty.hidden = shown !== 0;
    layoutRows(Array.prototype.slice.call(state.grid.querySelectorAll('.card')));
  }
  // مقاس الغلاف يتبع عرض البطاقة المرسوم فعلًا مضروبًا في 2
  function applyCoverSizes(cards) {
    (cards || Array.prototype.slice.call(document.querySelectorAll('.works .card'))).forEach(function (c2) {
      var img = c2.querySelector('.cover-img');
      if (!img || !img.__reload || !img.getAttribute('data-yt')) return;
      if (c2.classList.contains('card--vertical')) { img.__reload(YT_SIZES.length - 1); return; }
      if (c2.hidden) return;
      var w = c2.querySelector('.cover').getBoundingClientRect().width || c2.getBoundingClientRect().width;
      if (!w) return;
      img.__reload(sizeIndexFor(w));
    });
  }
  var sizeTimer = null;
  window.addEventListener('load', function () { applyCoverSizes(); });
  window.addEventListener('resize', function () {
    if (sizeTimer) clearTimeout(sizeTimer);
    sizeTimer = setTimeout(function () { applyCoverSizes(); }, 180);
  });
  function layoutRows(cards) {
    cards.forEach(function (c2) { c2.classList.remove('card--half', 'card--full'); });
    if (!cards.length) return;
    // البطاقة المربعة تحتل صفها وحدها، فتُقسَّم الشبكة إلى مقاطع بينها،
    // وكل مقطع يُوازَن وحده: عدد فردي يعني أن آخر بطاقة تُمدَّد على العرض كاملًا
    var blocks = [], cur = [];
    cards.forEach(function (c2) {
      if (c2.classList.contains('card--square')) {
        if (cur.length) blocks.push(cur);
        cur = [];
        blocks.push([c2]);
      } else { cur.push(c2); }
    });
    if (cur.length) blocks.push(cur);
    blocks.forEach(function (block) {
      if (block.length === 1) {
        if (!block[0].classList.contains('card--square')) block[0].classList.add('card--full');
      } else {
        var rest = block.length % 3;
        if (rest === 1) {
          block[block.length - 1].classList.add('card--full');
        } else if (rest === 2) {
          block[block.length - 2].classList.add('card--half');
          block[block.length - 1].classList.add('card--half');
        }
      }
    });
    applyCoverSizes(cards);
  }

  /* ---------- skills ---------- */
  function buildSkills(c) {
    var sec = el('section', 'skills');
    sec.id = 'skills';
    var head = el('div', 'sec-head reveal');
    var h2 = el('h2', 'sec-title'); h2.appendChild(both(c.skills.title));
    head.appendChild(h2);
    sec.appendChild(head);

    var grid = el('div', 'skills-grid');
    (c.skills.groups || []).forEach(function (g) {
      var box = el('div', 'skill-group reveal');
      var h3 = el('h3', 'skill-title'); h3.appendChild(both(g.title)); box.appendChild(h3);
      var ul = el('ul', 'skill-list');
      // لكل لغة قائمتها؛ تُعرض قائمة اللغة الحالية وحدها، والبند الفارغ لا يُرسم
      var list = Array.isArray(g.items)
        ? g.items.map(function (it) { return it && (it[state.lang] || it.en || it.ar); })
        : ((g.items && g.items[state.lang]) || []);
      list.forEach(function (txt) {
        if (!txt || !String(txt).trim()) return;
        var li = el('li', 'skill-item', String(txt).trim());
        ul.appendChild(li);
      });
      box.appendChild(ul);
      grid.appendChild(box);
    });
    sec.appendChild(grid);
    return sec;
  }

  /* ---------- education ---------- */
  /* الشهادة تُفتح كبيرة عند الضغط، بلا مكتبات */
  function openCert(cert, alt) {
    var ov = el('div', 'cert-overlay');
    ov.setAttribute('role', 'dialog');
    ov.setAttribute('aria-modal', 'true');
    var img = el('img', 'cert-full');
    img.src = cert.image;
    img.alt = alt;
    var btn = el('button', 'cert-close', '✕');
    btn.type = 'button';
    btn.setAttribute('aria-label', 'Close');
    ov.appendChild(img); ov.appendChild(btn);
    function shut() { document.removeEventListener('keydown', onKey); document.documentElement.classList.remove('has-overlay'); if (ov.parentNode) ov.parentNode.removeChild(ov); }
    function onKey(e) { if (e.key === 'Escape') shut(); }
    btn.addEventListener('click', shut);
    ov.addEventListener('click', function (e) { if (e.target === ov) shut(); });
    document.addEventListener('keydown', onKey);
    document.body.appendChild(ov);
    document.documentElement.classList.add('has-overlay');
    btn.focus();
  }

  function buildEducation(c) {
    var sec = el('section', 'education');
    sec.id = 'education';
    var head = el('div', 'sec-head reveal');
    var h2 = el('h2', 'sec-title'); h2.appendChild(both(c.education.title));
    head.appendChild(h2);
    sec.appendChild(head);

    var ul = el('ul', 'edu-list');
    (c.education.entries || []).forEach(function (e) {
      var li = el('li', 'edu-item reveal');
      li.appendChild(el('span', 'edu-year', e.year));
      var body = el('span', 'edu-body');
      var ti = el('span', 'edu-title'); ti.appendChild(both(e.title));
      var org = el('span', 'edu-org'); org.appendChild(both(e.org));
      body.appendChild(ti); body.appendChild(org);
      li.appendChild(body);
      ul.appendChild(li);
    });
    sec.appendChild(ul);
    // الشهادة في آخر القسم، بلا أي نص بجانبها: الصورة وحدها مع نص بديل
    var cert = c.education.cert;
    if (cert && cert.image) {
      var fig = el('figure', 'cert');
      var link = el('a', 'cert-link');
      link.href = cert.image;
      link.setAttribute('aria-label', pick(cert.alt || {}));
      var cimg = el('img', 'cert-img');
      cimg.src = cert.image;
      cimg.alt = pick(cert.alt || {});
      cimg.loading = 'lazy';
      cimg.decoding = 'async';
      link.appendChild(cimg);
      link.addEventListener('click', function (e) { e.preventDefault(); openCert(cert, pick(cert.alt || {})); });
      fig.appendChild(link);
      sec.appendChild(fig);
    }
    return sec;
  }

  /* ---------- custom section ---------- */
  function buildCustom(entry) {
    var sec = el('section', 'custom');
    sec.id = entry.key;
    var head = el('div', 'sec-head reveal');
    var h2 = el('h2', 'sec-title'); h2.appendChild(both(entry.title)); head.appendChild(h2);
    sec.appendChild(head);
    var body = entry.body || {};
    if (body.mode === 'list') {
      var ul = el('ul', 'custom-list');
      (body.items || []).forEach(function (it) {
        if (!pick(it.label) && !pick(it.note)) return;
        var li = el('li', 'custom-item reveal');
        var lab = el('span', 'custom-label'); lab.appendChild(both(it.label)); li.appendChild(lab);
        if (it.note && (pick(it.note))) { var note = el('span', 'custom-note'); note.appendChild(both(it.note)); li.appendChild(note); }
        ul.appendChild(li);
      });
      sec.appendChild(ul);
    } else {
      var wrap = el('div', 'custom-body');
      (body.paragraphs || []).forEach(function (p2) {
        if (!pick(p2)) return;
        var para = el('p', 'lede reveal'); para.appendChild(both(p2)); wrap.appendChild(para);
      });
      sec.appendChild(wrap);
    }
    return sec;
  }

  /* ---------- تواصل ---------- */
  function buildContact(c) {
    var sec = el('section', 'contact');
    sec.id = 'contact';
    var head = el('div', 'sec-head reveal');
    var h2 = el('h2', 'sec-title'); h2.appendChild(both(c.contact.title)); head.appendChild(h2);
    sec.appendChild(head);

    var labels = (c.contact && c.contact.labels) || {};
    var list = el('ul', 'contact-list');
    if (c.hero.email) {
      var li2 = el('li', 'reveal');
      var a2 = el('a', 'contact-item mag');
      a2.href = 'mailto:' + c.hero.email;
      var ico2 = el('span', 'contact-ico');
      ico2.setAttribute('aria-hidden', 'true');
      ico2.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><rect x="2.75" y="5.5" width="18.5" height="13" rx="2.2"/><path d="M3.6 6.9 12 12.9l8.4-6"/></svg>';
      var k2 = el('span', 'k'); k2.appendChild(both(labels.email || { en: 'Email', ar: 'البريد الإلكتروني' }));
      var v2 = el('span', 'v', c.hero.email); v2.setAttribute('dir', 'ltr');
      a2.appendChild(ico2); a2.appendChild(k2); a2.appendChild(v2);
      li2.appendChild(a2); list.appendChild(li2);
    }
    if (c.hero.whatsapp) {
      var li = el('li', 'reveal');
      var a = el('a', 'contact-item mag');
      a.href = 'https://wa.me/' + digits(c.hero.whatsapp);
      a.target = '_blank'; a.rel = 'noopener noreferrer';
      var ico = el('span', 'contact-ico contact-ico--wa');
      ico.setAttribute('aria-hidden', 'true');
      ico.innerHTML = waGlyphSvg();
      var k = el('span', 'k'); k.appendChild(both(labels.whatsapp || c.hero.whatsappLabel));
      var v = el('span', 'v', c.hero.whatsapp); v.setAttribute('dir', 'ltr');
      a.appendChild(ico); a.appendChild(k); a.appendChild(v);
      li.appendChild(a); list.appendChild(li);
    }
    sec.appendChild(list);
    return sec;
  }

  /* ---------- shell ---------- */
  var BUILDERS = { hero: buildHero, summary: buildSummary, works: buildWorks, skills: buildSkills, education: buildEducation, contact: buildContact };
  function isRenderable(s) { return s && (BUILDERS[s.key] || s.type === 'custom'); }
  function onSections(c) { return (c.sections || []).filter(function (s) { return s.on !== false && isRenderable(s); }); }
  function nextSectionId(c, key) {
    var on = onSections(c), found = false;
    for (var i = 0; i < on.length; i++) { if (found) return on[i].key; if (on[i].key === key) found = true; }
    return 'works';
  }

  function render() {
    var c = state.c;
    var main = document.getElementById('main');
    main.innerHTML = '';
    onSections(c).forEach(function (s) {
      var node = s.type === 'custom' ? buildCustom(s) : BUILDERS[s.key](c);
      if (s.key !== 'hero') node.classList.add('sec');
      main.appendChild(node);
    });

    bothText(document.getElementById('brandName'), c.hero.name);
    var toggle = document.getElementById('langToggle');
    var tgFrag = document.createDocumentFragment();
    tgFrag.appendChild(el('span', 'lang-ar', 'EN'));
    tgFrag.appendChild(el('span', 'lang-en', 'العربية'));
    toggle.replaceChildren(tgFrag);

    var nav = document.getElementById('siteNav');
    var navFrag = document.createDocumentFragment();
    onSections(c).filter(function (s) { return s.key !== 'hero'; }).forEach(function (s) {
      var title = s.type === 'custom' ? s.title : ((c[s.key] && c[s.key].title) || { en: s.key, ar: s.key });
      var a = el('a', 'mag');
      a.href = '#' + s.key;
      a.appendChild(both(title));
      navFrag.appendChild(a);
    });
    nav.replaceChildren(navFrag);

    // قائمة الجوال: نفس الروابط في لوحة تُفتح من زر الترويسة
    var mnav = document.getElementById('mobileNav');
    if (mnav) {
      var mFrag = document.createDocumentFragment();
      onSections(c).filter(function (s) { return s.key !== 'hero'; }).forEach(function (s) {
        var mtitle = s.type === 'custom' ? s.title : ((c[s.key] && c[s.key].title) || { en: s.key, ar: s.key });
        var ma = el('a', '');
        ma.href = '#' + s.key;
        ma.appendChild(both(mtitle));
        mFrag.appendChild(ma);
      });
      mnav.replaceChildren(mFrag);
    }

    initNavSpy();
    setTimeout(syncScrollOffset, 0);
    setTimeout(centerRoleLine, 0);

    var wa = document.getElementById('waFab');
    if (c.hero.whatsapp) {
      wa.href = 'https://wa.me/' + digits(c.hero.whatsapp);
      wa.hidden = false;
      wa.setAttribute('aria-label', 'WhatsApp');
      var waLabel = el('span', 'wa-label', 'WhatsApp');
      var glyph = el('span', 'wa-glyph');
      glyph.innerHTML = waGlyphSvg();
      wa.replaceChildren(glyph, waLabel);
    } else { wa.hidden = true; }

    var foot = document.getElementById('foot');
    var yr = (c.meta && c.meta.year) || new Date().getFullYear();
    var yl = String(yr);
    var copy = el('span');
    var y0 = String((c.meta && c.meta.startYear) || 2014);
    // سنة البداية من البيانات، وسنة النشر من البيانات أيضًا، بينهما شرطة قصيرة
    // التذييل واحد في اللغتين، بالحرف اللاتيني نفسه، بلا ترجمة
    copy.appendChild(el('span', null, '© ' + y0 + '–' + yl + ' ' + (c.hero.name.en || '')));
    foot.replaceChildren(copy);

    applyLang(state.lang, false);
    var revealNodes = Array.prototype.slice.call(main.querySelectorAll('.reveal'))
      .concat(Array.prototype.slice.call(main.querySelectorAll('.card')));
    watchReveal(revealNodes);
    if (reduce.matches) main.querySelectorAll('.reveal').forEach(function (n) { n.classList.add('in'); });
    magneticIn(document);
    layoutRows(Array.prototype.slice.call(main.querySelectorAll('.grid .card')));
  }

  function boot() {
    var stored = null;
    try { stored = localStorage.getItem(LANG_KEY); } catch (e) {}
    fetch('data/content.json', { cache: 'no-cache' })
      .then(function (r) { if (!r.ok) throw new Error(r.status); return r.json(); })
      .then(function (c) {
        state.c = c;
        var u = urlLang();
        state.lang = (u === 'ar' || u === 'en') ? u : (stored === 'ar' || stored === 'en' ? stored : ((c.meta && c.meta.defaultLang) || 'en'));
        if (u === 'ar' || u === 'en') { try { localStorage.setItem(LANG_KEY, u); } catch (e) {} }
        render();
        document.documentElement.setAttribute('data-ready', '1');
        initHead();
        initWaFab();
        openFromUrl();
        initMenu();
        watchYtMessages();
        initCursor();
        document.getElementById('langToggle').addEventListener('click', function () {
          applyLang(state.lang === 'ar' ? 'en' : 'ar', true);
        });
        ['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(function (evt) {
          window.addEventListener(evt, stopSlides, { once: true, passive: true });
        });
        document.addEventListener('keydown', function (e) {
          if (e.key === 'Escape' && state.openCard) closePlayer(state.openCard, state.openCard.querySelector('.player'));
        });
      })
      .catch(function (err) {
        // إن نجح الرسم ثم فشل تهيئة ثانوي، تبقى الصفحة كما هي ولا تُستبدل برسالة خطأ
        var main = document.getElementById('main');
        if (main && main.children.length) { try { console.warn(err); } catch (e) {} return; }
        main.innerHTML = '<p class="empty" style="padding:120px 20px;text-align:center">The content file could not be loaded.</p>';
        document.documentElement.setAttribute('data-ready', '1');
      });
  }

  boot();
})();
