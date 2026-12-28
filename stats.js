(function () {
  'use strict';

  // 허브 클릭 통계 (비공개 페이지) — app.js 와 같은 Abacus 카운터를 읽기만 한다.
  // 총합 키: c-NN / 날짜별 키: d-YYYYMMDD-c-NN (한국 시간 날짜)
  var API = 'https://abacus.jasoncameron.dev';
  var NS = 'silsoklab-hub-7m3x9q2v';
  var TRACKING_SINCE = '2026-12-28'; // KST, 집계 시작일
  var MAX_PARALLEL = 5;

  var state = {
    products: [],
    totals: {},   // { [no]: count }
    day: {},      // { [no]: count } — state.date 하루치
    dayCache: {}, // { YYYYMMDD: { [no]: count } }
    date: null,
    busy: false
  };

  function $(id) { return document.getElementById(id); }

  var $error = $('error');
  var $retry = $('retry');
  var $loading = $('loading');
  var $app = $('app');
  var $sumTotal = $('sum-total');
  var $sumDay = $('sum-day');
  var $sumHit = $('sum-hit');
  var $sumDateLabel = $('sum-date-label');
  var $date = $('date');
  var $refresh = $('refresh');
  var $updated = $('updated');
  var $table = $('table');

  function pad2(n) { return String(n).padStart(2, '0'); }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmt(n) { return Number(n || 0).toLocaleString('ko-KR'); }

  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }

  function kstNow() { return new Date(Date.now() + 9 * 60 * 60 * 1000); }

  function kstToday() {
    var d = kstNow();
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function kstClock() {
    var d = kstNow();
    return pad2(d.getUTCHours()) + ':' + pad2(d.getUTCMinutes()) + ':' + pad2(d.getUTCSeconds());
  }

  function compact(iso) { return iso.replace(/-/g, ''); }

  function addDays(iso, delta) {
    var p = iso.split('-');
    var d = new Date(Date.UTC(Number(p[0]), Number(p[1]) - 1, Number(p[2]) + delta));
    return d.getUTCFullYear() + '-' + pad2(d.getUTCMonth() + 1) + '-' + pad2(d.getUTCDate());
  }

  function shortDate(iso) { return iso.slice(5).replace('-', '.'); }

  function dayLabel(iso) {
    var today = kstToday();
    if (iso === today) return '오늘';
    if (iso === addDays(today, -1)) return '어제';
    return shortDate(iso);
  }

  function fetchWithTimeout(url, ms) {
    var opts = { mode: 'cors', credentials: 'omit', cache: 'no-store' };
    if (typeof AbortController === 'function') {
      var ctrl = new AbortController();
      var timer = setTimeout(function () { ctrl.abort(); }, ms);
      opts.signal = ctrl.signal;
      return fetch(url, opts).then(function (res) {
        clearTimeout(timer);
        return res;
      }, function (err) {
        clearTimeout(timer);
        throw err;
      });
    }
    return fetch(url, opts);
  }

  // 동시 요청 5개 제한 큐 (Abacus 한도: IP당 10초에 30회)
  var queue = [];
  var active = 0;

  function pump() {
    while (active < MAX_PARALLEL && queue.length) {
      var job = queue.shift();
      active += 1;
      job.fn().then(job.resolve, job.reject).then(function () {
        active -= 1;
        pump();
      });
    }
  }

  function enqueue(fn) {
    return new Promise(function (resolve, reject) {
      queue.push({ fn: fn, resolve: resolve, reject: reject });
      pump();
    });
  }

  function getCount(key) {
    var url = API + '/get/' + NS + '/' + encodeURIComponent(key);
    var attempt = 0;

    function attemptOnce() {
      attempt += 1;
      return fetchWithTimeout(url, 9000).then(function (res) {
        if (res.status === 429) {
          if (attempt >= 4) throw new Error('HTTP 429');
          return res.text().catch(function () { return ''; }).then(function (txt) {
            var m = /([\d.]+)\s*s/.exec(txt || '');
            var wait = m ? Math.min(9000, Math.ceil(parseFloat(m[1]) * 1000) + 300) : 3000;
            return sleep(wait).then(attemptOnce);
          });
        }
        if (res.status === 404) return 0;
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json().then(function (data) {
          return data && typeof data.value === 'number' ? data.value : 0;
        });
      }, function (err) {
        // 아직 클릭이 없는 키는 404를 주는데 이 응답에는 CORS 헤더가 없어 fetch가 거부된다 → 0으로 처리
        console.warn('counter read failed (' + key + ')', err && err.message);
        return 0;
      });
    }

    return attemptOnce();
  }

  function requestKey(key) {
    return enqueue(function () { return getCount(key); });
  }

  function checkHealth() {
    return fetchWithTimeout(API + '/healthcheck', 9000).then(function (res) {
      if (!res.ok) throw new Error('health HTTP ' + res.status);
    });
  }

  function buildDateOptions() {
    var today = kstToday();
    var dates = [];
    var cur = today;
    var guard = 0;
    while (cur >= TRACKING_SINCE && guard < 400) {
      dates.push(cur);
      cur = addDays(cur, -1);
      guard += 1;
    }
    if (!dates.length) dates.push(today);

    $date.innerHTML = '';
    dates.forEach(function (d, i) {
      var o = document.createElement('option');
      o.value = d;
      var suffix = i === 0 ? ' (오늘)' : (i === 1 ? ' (어제)' : '');
      o.textContent = d + suffix;
      $date.appendChild(o);
    });

    if (!state.date || dates.indexOf(state.date) === -1) state.date = today;
    $date.value = state.date;
  }

  function fetchTotals() {
    var jobs = state.products.map(function (p) {
      var nn = pad2(Number(p.no));
      return requestKey('c-' + nn).then(function (v) { state.totals[p.no] = v; });
    });
    return Promise.all(jobs);
  }

  function fetchDay(date) {
    var c = compact(date);
    if (state.dayCache[c]) {
      state.day = state.dayCache[c];
      return Promise.resolve();
    }
    var res = {};
    var jobs = state.products.map(function (p) {
      var nn = pad2(Number(p.no));
      return requestKey('d-' + c + '-c-' + nn).then(function (v) { res[p.no] = v; });
    });
    return Promise.all(jobs).then(function () {
      state.dayCache[c] = res;
      state.day = res;
    });
  }

  function setBusy(busy) {
    state.busy = busy;
    $refresh.disabled = busy;
    $refresh.textContent = busy ? '불러오는 중…' : '새로고침';
    $loading.hidden = !(busy && $app.hidden);
  }

  function showError() {
    $app.hidden = true;
    $loading.hidden = true;
    $error.hidden = false;
  }

  function loadAll() {
    if (state.busy) return;
    setBusy(true);
    $error.hidden = true;

    fetch('./products.json', { cache: 'no-cache' })
      .then(function (res) {
        if (!res.ok) throw new Error('products HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        if (!Array.isArray(data)) throw new Error('bad products.json');
        state.products = data.slice().sort(function (a, b) {
          return Number(a.no) - Number(b.no);
        });
        buildDateOptions();
        return checkHealth();
      })
      .then(fetchTotals)
      .then(function () { return fetchDay(state.date); })
      .then(function () {
        $app.hidden = false;
        $loading.hidden = true;
        $error.hidden = true;
        setBusy(false);
        render();
      })
      .catch(function (err) {
        console.error('stats load failed', err);
        state.busy = false;
        showError();
      });
  }

  function render() {
    var today = kstToday();
    var isToday = state.date === today;
    var isYesterday = state.date === addDays(today, -1);
    $sumDateLabel.textContent = isToday ? '오늘 클릭' : (isYesterday ? '어제 클릭' : shortDate(state.date) + ' 클릭');

    var rows = state.products.map(function (p) {
      return {
        p: p,
        total: Number(state.totals[p.no] || 0),
        day: Number((state.day && state.day[p.no]) || 0)
      };
    });

    rows.sort(function (a, b) {
      return b.total - a.total || Number(b.p.no) - Number(a.p.no);
    });

    var sumTotal = 0;
    var sumDay = 0;
    var hitCount = 0;
    var max = 0;
    rows.forEach(function (r) {
      sumTotal += r.total;
      sumDay += r.day;
      if (r.total > 0) hitCount += 1;
      if (r.total > max) max = r.total;
    });

    $sumTotal.textContent = fmt(sumTotal);
    $sumDay.textContent = fmt(sumDay);
    $sumHit.textContent = hitCount + ' / ' + state.products.length;

    if (!rows.length) {
      $table.innerHTML = '<div class="empty"><p class="empty-title">상품이 없어요</p><p class="empty-sub">products.json에 상품을 추가해 주세요.</p></div>';
    } else {
      $table.innerHTML = rows.map(function (r, i) {
        var p = r.p;
        var no = pad2(Number(p.no));
        var pct = sumTotal > 0 ? (r.total / sumTotal * 100) : 0;
        var width = (max > 0 && r.total > 0) ? Math.max(2, Math.round(r.total / max * 100)) : 0;
        return '' +
          '<article class="srow" data-no="' + esc(p.no) + '">' +
            '<div class="srow-main">' +
              '<span class="srank' + (i === 0 && r.total > 0 ? ' top' : '') + '">' + (i + 1) + '</span>' +
              '<div class="srow-body">' +
                '<div class="srow-tags">' +
                  '<span class="no">#' + esc(no) + '</span>' +
                  '<span class="cat">' + esc(p.category || '') + '</span>' +
                '</div>' +
                '<h2 class="srow-title">' + esc(p.title) + '</h2>' +
              '</div>' +
              '<div class="srow-num"><strong>' + fmt(r.total) + '</strong><span>회</span></div>' +
            '</div>' +
            '<div class="sbar" aria-hidden="true"><i style="width:' + width + '%"></i></div>' +
            '<div class="srow-meta">' +
              '<span>전체의 ' + pct.toFixed(1) + '%</span>' +
              '<span>' + esc(dayLabel(state.date)) + ' 클릭 <b>' + fmt(r.day) + '</b>회</span>' +
            '</div>' +
          '</article>';
      }).join('');
    }

    $updated.textContent = '업데이트 ' + kstClock() + ' (KST) · 누적 클릭 많은 순';
  }

  $date.addEventListener('change', function () {
    var d = $date.value;
    if (!d || d === state.date) return;
    state.date = d;
    if (state.busy) return;

    if (state.dayCache[compact(d)]) {
      state.day = state.dayCache[compact(d)];
      render();
      return;
    }

    setBusy(true);
    fetchDay(d)
      .then(function () {
        setBusy(false);
        render();
      })
      .catch(function (err) {
        console.error('day load failed', err);
        setBusy(false);
        $updated.textContent = '날짜별 수치를 불러오지 못했어요. 새로고침 버튼을 눌러 다시 시도해 주세요.';
      });
  });

  $refresh.addEventListener('click', function () {
    state.dayCache = {};
    loadAll();
  });

  $retry.addEventListener('click', function () {
    state.dayCache = {};
    loadAll();
  });

  loadAll();
})();
