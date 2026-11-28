/* Garage Empire race extras v3 (Nov 28, 2026)
   1) Named rivals: each scouted rival gets a plain name and a win/loss record against you. Names are cosmetic only.
   2) Race types: official (normal prize, no risk), street (2x prize, police can bust the race) and high stakes
      (3.5x prize, higher police risk). A bust means no prize, no win and a fine. The car still takes normal wear.
   Loads after race-scene.js. */
(function () {
  'use strict';
  var W = window;
  var RX = (W.RX = W.RX || {});
  var VS_KEY = 'ge-race-vs', TYPE_KEY = 'ge-race-type';

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function money(n) { try { return fmt(n); } catch (e) { return String(n); } }

  /* ---------- named rivals (plain names) ---------- */
  // [name en, name ar], 3 per tier
  var P = [
    [['Hamada', 'حمادة'], ['Karim', 'كريم'], ['Nour', 'نور']],
    [['Tamer', 'تامر'], ['Mariam', 'مريم'], ['Hossam', 'حسام']],
    [['Omar', 'عمر'], ['Salma', 'سلمى'], ['Walid', 'وليد']],
    [['Youssef', 'يوسف'], ['Dina', 'دينا'], ['Hassan', 'حسن']],
    [['Ahmed', 'أحمد'], ['Layla', 'ليلى'], ['Farouk', 'فاروق']],
    [['Mostafa', 'مصطفى'], ['Sara', 'سارة'], ['Khaled', 'خالد']]
  ];
  var persona = null, personaFor = null;
  function pickPersona() {
    try {
      if (!R) return null;
      if (personaFor === R && persona) return persona;
      var tr = Math.min(5, Math.max(0, tier()));
      var list = P[tr];
      var idx = Math.abs((R.cid * 7 + S.wins * 3 + (R.id || 0))) % list.length;
      persona = list[idx]; personaFor = R;
      return persona;
    } catch (e) { return null; }
  }
  function pName(p) { return isAr() ? p[1] : p[0]; }
  function vsKey(p) { return p[0]; }
  function recLine(p) {
    var v = jget(VS_KEY)[vsKey(p)];
    if (!v) return T('First race against them', 'أول سباق ليك قدامه');
    return T('Your record vs ' + p[0], 'سجلك قدام ' + p[1]) + ': ' + v[0] + '-' + v[1];
  }

  /* ---------- race types ---------- */
  var TYPES = {
    official: { mult: 1, risk: 0, fine: 0, en: 'Official', ar: 'رسمي', descEn: 'Normal prize, no risk', descAr: 'جايزة عادية، من غير مخاطرة' },
    street: { mult: 2, risk: 0.20, fine: 0.5, en: 'Street', ar: 'شارع', descEn: '2x prize · police risk 20%', descAr: 'جايزة ×٢ · خطر الشرطة ٢٠٪' },
    stakes: { mult: 3.5, risk: 0.35, fine: 0.75, en: 'High stakes', ar: 'رهان عالي', descEn: '3.5x prize · police risk 35%', descAr: 'جايزة ×٣.٥ · خطر الشرطة ٣٥٪' }
  };
  var TYPE_ORDER = ['official', 'street', 'stakes'];
  function curType() {
    var k = null;
    try { k = localStorage.getItem(TYPE_KEY); } catch (e) { }
    return TYPES[k] ? k : 'official';
  }
  RX.setType = function (k) {
    if (!TYPES[k] || isRacing()) return;
    try { localStorage.setItem(TYPE_KEY, k); } catch (e) { }
    try { render(); } catch (e) { }
  };
  RX.police = null; // null: no roll yet, false: clean, true: bust at the end
  function rollPolice() {
    RX.police = null;
    try {
      var tp = TYPES[curType()];
      if (tp.risk > 0) RX.police = Math.random() < tp.risk;
    } catch (e) { RX.police = null; }
  }
  function typeRowHtml() {
    var k0 = curType(), racing = isRacing();
    var h = '<div class="rxTypes">' + TYPE_ORDER.map(function (k) {
      var tp = TYPES[k], on = k === k0;
      return '<button type="button" class="rxType' + (on ? ' on' : '') + '" data-t="' + k + '"' + (racing ? ' disabled' : '') + '>' +
        '<b>' + esc(isAr() ? tp.ar : tp.en) + '</b><span>' + esc(isAr() ? tp.descAr : tp.descEn) + '</span></button>';
    }).join('') + '</div>';
    var tp0 = TYPES[k0], pr = 0;
    try { if (R) pr = Math.round(prizeOf() * tp0.mult); } catch (e) { }
    if (pr > 0) {
      h += '<div class="mut" style="margin:2px 0 6px">' + esc(T('Prize for this type', 'جايزة النوع ده') + ': ' + money(pr)) +
        (tp0.risk > 0 ? ' · 🚨 ' + esc(T('if the police bust the race: no prize, no win, fine ' + money(Math.round(pr * tp0.fine)), 'لو الشرطة مسكت السباق: مفيش جايزة ولا فوز، وغرامة ' + money(Math.round(pr * tp0.fine)))) : '') + '</div>';
    }
    return h;
  }
  function wireTypes() {
    var bs = document.querySelectorAll('.rxType');
    for (var i = 0; i < bs.length; i++) bs[i].onclick = function () { RX.setType(this.getAttribute('data-t')); };
  }
  function sirenBanner() {
    if (!RX.police || document.getElementById('rxSiren')) return;
    var card = document.getElementById('res');
    if (!card) return;
    var d = document.createElement('div');
    d.id = 'rxSiren'; d.className = 'rxSiren';
    d.textContent = '🚨 ' + T('Police sirens in the distance...', 'صوت شرطة بيقرب...');
    card.parentNode.insertBefore(d, card);
  }
  function isRacing() { try { return !!racing; } catch (e) { return false; } }

  /* ---------- styles ---------- */
  function css() {
    if (document.getElementById('rxCss')) return;
    var el = document.createElement('style'); el.id = 'rxCss';
    el.textContent = '.rxVs{margin-top:6px;padding:6px 8px;border-radius:8px;background:#ffffff0d}' +
      '.rxTypes{display:flex;gap:6px;margin:8px 0 2px}' +
      '.rxType{flex:1;background:#151a2e;color:#e8ecff;border:1px solid #2a3050;border-radius:10px;padding:7px 4px;font:inherit;cursor:pointer;display:flex;flex-direction:column;gap:2px;align-items:center}' +
      '.rxType span{font-size:10px;color:#9aa3c7}.rxType.on{border-color:#19e3ff;background:#19e3ff1a;box-shadow:0 0 0 1px #19e3ff55}' +
      '.rxType[disabled]{opacity:.4}' +
      '.rxSiren{margin:8px 0;padding:8px 10px;border-radius:8px;background:#ff2d5522;border:1px solid #ff2d55;color:#ff8fa5;font-weight:700;animation:rxFlash 1s infinite}' +
      '@keyframes rxFlash{50%{opacity:.55}}' +
      '.rxBust{margin-top:6px;padding:8px 10px;border-radius:8px;background:#ff2d5522;border:1px solid #ff2d55;color:#ff8fa5}';
    document.head.append(el);
  }

  /* ---------- wrappers ---------- */
  function hook() {
    css();
    if (typeof vRace === 'function' && vRace.__rs && !vRace.__rx) {
      var ov = vRace;
      var nv = function () {
        var html = ov.apply(this, arguments);
        try {
          if (typeof html === 'string') {
            var p = pickPersona();
            // race type selector under the tier header
            var hi = html.indexOf('</div>', html.indexOf('<div class="card">'));
            if (hi >= 0) html = html.slice(0, hi + 6) + typeRowHtml() + html.slice(hi + 6);
            if (p) {
              html = html.replace(/<b>(Rival|المنافس): /, '<b>$1: ' + esc(pName(p)) + ' · ');
              var line = '<div class="mut" style="margin:4px 0">' + esc(recLine(p)) + '</div>';
              var i = html.indexOf('<div class="tree"');
              if (i >= 0) html = html.slice(0, i) + line + html.slice(i);
            }
          }
        } catch (e) { }
        return html;
      };
      nv.__rs = 1; nv.__rx = 1; vRace = nv;
    }
    if (typeof race === 'function' && !race.__rx) {
      var orace = race;
      var nrace = function () {
        rollPolice();
        var out = orace.apply(this, arguments);
        try { if (!isRacing()) RX.police = null; } catch (e) { }
        return out;
      };
      nrace.__rx = 1; race = nrace;
    }
    if (typeof launch === 'function' && !launch.__rx) {
      var olaunch = launch;
      var nlaunch = function () {
        var out = olaunch.apply(this, arguments);
        try {
          if (RX.police && launched) setTimeout(function () { try { if (isRacing()) sirenBanner(); } catch (e) { } }, 1400);
        } catch (e) { }
        return out;
      };
      nlaunch.__rx = 1; launch = nlaunch;
    }
    if (typeof resolve === 'function' && resolve.__rs && !resolve.__rx) {
      var oresolve = resolve;
      var nresolve = function (token, o) {
        var was = false; try { was = resolved; } catch (e) { }
        var p = null, usdBefore = 0, winsBefore = 0, tp = TYPES[curType()];
        try { p = pickPersona(); usdBefore = S.usd; winsBefore = S.wins; } catch (e) { }
        var out = oresolve.apply(this, arguments);
        try {
          if (!was && resolved) {
            var pT = pTotal, ok = pT !== null && pT > 0;
            var busted = RX.police === true && pT !== -1;
            RX.police = null;
            if (busted) {
              // police bust: no prize, no win, fine. Wear already applied stands.
              var adj = Math.round(prizeOf() * tp.mult);
              var fine = Math.round(adj * tp.fine);
              S.usd = Math.max(0, usdBefore - fine);
              S.wins = winsBefore;
              var slip = document.querySelector('.rsSlip');
              var slipHtml = slip ? slip.outerHTML : '';
              render();
              var bout = document.getElementById('res');
              if (bout) {
                bout.style.color = 'var(--bad)';
                bout.innerHTML = '🚨 ' + esc(T('Police busted the race!', 'الشرطة مسكت السباق!')) +
                  '<div class="rxBust">' + esc(T('No prize, no win counted. Fine: ' + money(fine) + '.', 'مفيش جايزة ولا فوز اتحسب. غرامة: ' + money(fine) + '.')) + '</div>' +
                  '<div class="mut" style="margin-top:4px">' + esc(T('Your car still took normal race wear.', 'عربيتك لسه اتأثرت بتآكل السباق العادي.')) + '</div>' + slipHtml;
              }
            } else {
              if (ok && tp.mult > 1) {
                var gained = S.usd - usdBefore;
                if (gained > 0) {
                  var extra = Math.round(gained * (tp.mult - 1));
                  S.usd += extra;
                  render();
                  var eout = document.getElementById('res');
                  if (eout) eout.insertAdjacentHTML('beforeend', '<div class="rxVs"><b>' + esc(isAr() ? tp.ar : tp.en) + ':</b> ' + esc(T('street bonus x' + tp.mult + ': +' + money(extra), 'مكافأة ' + tp.ar + ' ×' + tp.mult + ': +' + money(extra))) + '</div>');
                }
              }
              if (p && pT !== -1 && pT !== null) {
                var won = pT > 0 && pT < rTotal;
                var db = jget(VS_KEY), v = db[vsKey(p)] || [0, 0];
                if (won) v[0]++; else v[1]++;
                db[vsKey(p)] = v; jset(VS_KEY, db);
                var el = document.getElementById('res');
                if (el) el.insertAdjacentHTML('beforeend', '<div class="rxVs"><span class="mut">' + esc(T('Your record vs ' + p[0], 'سجلك قدام ' + p[1]) + ': ' + v[0] + '-' + v[1]) + '</span></div>');
              }
            }
          }
        } catch (e) { try { console.warn('rx', e); } catch (e2) { } }
        return out;
      };
      nresolve.__rs = 1; nresolve.__rx = 1; resolve = nresolve;
    }
    if (typeof render === 'function' && render.__rs && !render.__rx) {
      var orender = render;
      var nrender = function () {
        var out = orender.apply(this, arguments);
        try { if (S.tab === 'race') wireTypes(); } catch (e) { }
        return out;
      };
      nrender.__rs = 1; nrender.__rx = 1; render = nrender;
    }
    if (typeof applyState === 'function' && applyState.__rs && !applyState.__rx) {
      var oapply = applyState;
      var napply = function () { RX.police = null; persona = null; return oapply.apply(this, arguments); };
      napply.__rs = 1; napply.__rx = 1; applyState = napply;
    }
  }

  function boot() { try { hook(); if (S && S.tab === 'race') { render(); } } catch (e) { } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 1800); setTimeout(boot, 4000);
})();
