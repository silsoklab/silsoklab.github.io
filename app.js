(function () {
  'use strict';

  var CATEGORY_ORDER = ['주방', '생활', '겨울', '차량', '반려동물'];
  var ALL = '전체';

  var state = { products: [], category: ALL, query: '' };

  var $q = document.getElementById('q');
  var $clear = document.getElementById('clear');
  var $chips = document.getElementById('chips');
  var $count = document.getElementById('count');
  var $list = document.getElementById('list');
  var $empty = document.getElementById('empty');
  var $error = document.getElementById('error');
  var $reset = document.getElementById('reset');

  function pad2(n) { return String(n).padStart(2, '0'); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function safeUrl(u) {
    return typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '#';
  }

  function safeThumb(t) {
    if (typeof t !== 'string') return '';
    var s = t.trim();
    if (!s) return '';
    if (/^https?:\/\//i.test(s)) return s;
    if (s.indexOf('..') !== -1 || s.charAt(0) === '/') return '';
    return /^[\w][\w./-]*$/.test(s) ? './' + s : '';
  }

  function categoriesOf(products) {
    var present = [];
    products.forEach(function (p) {
      if (p.category && present.indexOf(p.category) === -1) present.push(p.category);
    });
    var ordered = CATEGORY_ORDER.filter(function (c) { return present.indexOf(c) !== -1; });
    present.forEach(function (c) { if (ordered.indexOf(c) === -1) ordered.push(c); });
    return ordered;
  }

  function queryVariants(query) {
    var q = query.trim().toLowerCase();
    if (!q) return [];
    var set = [q];
    var stripped = q.replace(/^#\s*/, '');
    if (stripped !== q) set.push(stripped);
    var noBun = stripped.replace(/\s*번$/, '');
    if (noBun && noBun !== stripped) set.push(noBun);
    return set.filter(Boolean);
  }

  function matches(p, variants) {
    if (state.category !== ALL && p.category !== state.category) return false;
    if (!variants.length) return true;
    var no = Number(p.no);
    var hay = [
      '#' + pad2(no), pad2(no), String(no),
      p.title || '',
      p.category || '',
      (p.tags || []).join(' '),
      p.date || '',
      (p.date || '').replace(/-/g, '.'),
      p.price || ''
    ].join(' ').toLowerCase();
    return variants.some(function (v) { return hay.indexOf(v) !== -1; });
  }

  function updateChipsFade() {
    var overflow = $chips.scrollWidth - $chips.clientWidth;
    var atEnd = $chips.scrollLeft >= overflow - 2;
    $chips.classList.toggle('fade-right', overflow > 4 && !atEnd);
  }

  $chips.addEventListener('scroll', updateChipsFade, { passive: true });
  window.addEventListener('resize', updateChipsFade);

  function renderChips() {
    var prevScroll = $chips.scrollLeft;
    var cats = [ALL].concat(categoriesOf(state.products));
    $chips.innerHTML = '';
    cats.forEach(function (c) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'chip';
      b.textContent = c;
      b.setAttribute('aria-pressed', c === state.category ? 'true' : 'false');
      b.addEventListener('click', function () {
        state.category = c;
        renderChips();
        renderList();
      });
      $chips.appendChild(b);
    });
    $chips.scrollLeft = prevScroll;
    updateChipsFade();
    if (window.requestAnimationFrame) window.requestAnimationFrame(updateChipsFade);
  }

  function cardHtml(p) {
    var no = pad2(p.no);
    var note = p.priceNote ? ' <span class="price-note">' + esc(p.priceNote) + '</span>' : '';
    var thumb = safeThumb(p.thumb);
    return '' +
      '<article class="card" data-no="' + esc(p.no) + '">' +
        '<div class="card-row">' +
          (thumb ? '<img class="thumb" src="' + esc(thumb) + '" alt="" width="64" height="64" loading="lazy" decoding="async">' : '') +
          '<div class="card-body">' +
            '<div class="card-top">' +
              '<span class="no">#' + esc(no) + '</span>' +
              '<span class="cat">' + esc(p.category || '') + '</span>' +
            '</div>' +
            '<h2 class="title">' + esc(p.title) + '</h2>' +
            (p.price ? '<p class="price-line">참고가 <strong>' + esc(p.price) + '</strong>' + note + '</p>' : '') +
          '</div>' +
        '</div>' +
        '<div class="actions">' +
          '<a class="btn-primary" href="' + esc(safeUrl(p.coupang)) + '" target="_blank" rel="noopener noreferrer sponsored">' +
            '쿠팡에서 가격 보기' +
            '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg>' +
          '</a>' +
          '<a class="btn-sub" href="' + esc(safeUrl(p.shorts)) + '" target="_blank" rel="noopener noreferrer">' +
            '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z" fill="currentColor"/></svg>' +
            '쇼츠' +
          '</a>' +
        '</div>' +
      '</article>';
  }

  function renderList() {
    var variants = queryVariants(state.query);
    var filtered = state.products.filter(function (p) { return matches(p, variants); });

    $list.innerHTML = filtered.map(cardHtml).join('');

    var filtering = state.category !== ALL || variants.length > 0;
    $count.textContent = filtering
      ? filtered.length + '개 찾음'
      : '총 ' + state.products.length + '개 · 최신순';

    var isEmpty = filtered.length === 0;
    $empty.hidden = !isEmpty;
    $list.hidden = isEmpty;

    $clear.hidden = state.query.length === 0;
  }

  function setQuery(v) {
    state.query = v;
    $q.value = v;
    renderList();
  }

  $q.addEventListener('input', function () {
    state.query = $q.value;
    renderList();
  });

  $q.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && $q.value) {
      e.preventDefault();
      setQuery('');
    }
  });

  $clear.addEventListener('click', function () {
    setQuery('');
    $q.focus();
  });

  $reset.addEventListener('click', function () {
    state.category = ALL;
    renderChips();
    setQuery('');
    $q.focus();
  });

  function applyInitialHash() {
    var h = decodeURIComponent((location.hash || '').replace(/^#/, '')).trim();
    if (/^\d{1,2}$/.test(h)) {
      var n = Number(h);
      if (state.products.some(function (p) { return Number(p.no) === n; })) {
        setQuery(pad2(n));
      }
    }
  }

  window.addEventListener('hashchange', function () {
    if (!state.products.length) return;
    applyInitialHash();
  });

  fetch('./products.json', { cache: 'no-cache' })
    .then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then(function (data) {
      if (!Array.isArray(data)) throw new Error('bad data');
      state.products = data.slice().sort(function (a, b) {
        return Number(b.no) - Number(a.no) || String(b.date).localeCompare(String(a.date));
      });
      renderChips();
      applyInitialHash();
      renderList();
    })
    .catch(function (err) {
      $chips.hidden = true;
      $count.hidden = true;
      $list.hidden = true;
      $empty.hidden = true;
      $error.hidden = false;
      console.error('products.json load failed', err);
    });
})();
