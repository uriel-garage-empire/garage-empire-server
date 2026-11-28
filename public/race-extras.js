/* Garage Empire race extras v2 (Nov 28, 2026)
   1) Named rivals: each scouted rival gets a plain name and a win/loss record against you. Names are cosmetic only.
   2) Race types: official (normal prize, no risk), street (2x prize, police can bust the race) and high stakes
      (3.5x prize, higher police risk). A bust means no prize, no win and a fine. The car still takes normal wear.
   3) Friend ghosts: your friends' best times, raced as a ghost. Ghost races pay no prize and cause no wear: the game state
      is put back exactly as it was before the race. Normal race logic, prizes and the economy are not changed.
   Loads after race-scene.js. */
(function () {
  'use strict';
  var W = window;
  var RX = (W.RX = W.RX || {});
  var VS_KEY = 'ge-race-vs', SENT_KEY = 'ge-ghost-sent', TYPE_KEY = 'ge-race-type';

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function carName(cid) { try { return CARS[cid][0] + ' ' + CARS[cid][1]; } catch (e) { return '#' + cid; } }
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
      if (RX.ghost) return;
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
    try { if (R && !RX.ghost) pr = Math.round(prizeOf() * tp0.mult); } catch (e) { }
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

  /* ---------- friend ghosts ---------- */
  RX.ghosts = null; RX.ghostMsg = ''; RX.ghost = null; RX.snap = null;
  function signedIn() { try { return !!(W.Social && W.Social.started); } catch (e) { return false; } }
  function loadGhosts() {
    RX.ghostMsg = T('Loading...', 'بحمّل...'); drawCard();
    return fetch('/api/ghosts/friends', { credentials: 'same-origin', cache: 'no-store' }).then(function (r) {
      if (r.status === 401 || r.status === 403) { RX.ghosts = []; RX.ghostMsg = T('Sign in to see friends ghosts.', 'سجّل دخول عشان تشوف أشباح أصحابك.'); return; }
      if (!r.ok) throw new Error('bad');
      return r.json().then(function (j) {
        RX.ghosts = j.ghosts || [];
        RX.ghostMsg = RX.ghosts.length ? '' : T('No friend has a time yet. Their times show up here after they race.', 'لسه محدش من أصحابك سابق. أوقاتهم هتظهر هنا بعد ما يسابقوا.');
      });
    }).catch(function () { RX.ghosts = []; RX.ghostMsg = T('Could not load. Try again.', 'معرفتش أحمّل. جرب تاني.'); }).then(drawCard);
  }
  function cardHtml() {
    var h = '<div class="card" id="rxCard"><div class="row"><b>👻 ' + T("Friends' ghosts", 'أشباح الأصحاب') + '</b>' +
      '<button class="rxBtn" id="rxLoad" type="button">' + T('Refresh', 'حدّث') + '</button></div>' +
      '<div class="mut" style="margin:4px 0">' + T('Race a friend\'s best time. No prize, no wear on your car.', 'سابق أحسن زمن لصاحبك. من غير جايزة ومن غير ما العربية تتأثر.') + '</div>';
    if (RX.ghostMsg) h += '<div class="mut">' + esc(RX.ghostMsg) + '</div>';
    var list = (RX.ghosts || []).slice();
    var mine = null; try { mine = cur(); } catch (e) { }
    list.sort(function (a, b) { var sa = mine && a.cid === mine.cid ? 0 : 1, sb = mine && b.cid === mine.cid ? 0 : 1; return sa - sb || a.total - b.total; });
    list.slice(0, 8).forEach(function (g, i) {
      var same = mine && g.cid === mine.cid;
      h += '<div class="rxRow"><span dir="auto"><b>' + esc(g.user) + '</b> · ' + esc(carName(g.cid)) + (same ? ' ★' : '') + '</span>' +
        '<span dir="ltr">' + g.total.toFixed(2) + ' s</span>' +
        '<button class="rxBtn go" type="button" data-i="' + RX.ghosts.indexOf(g) + '"' + (isRacing() ? ' disabled' : '') + '>' + T('Race', 'سابق') + '</button></div>';
    });
    if (!RX.ghosts && !RX.ghostMsg) h += '<div class="mut">' + T('Tap Refresh to load your friends times.', 'دوس حدّث عشان تحمّل أوقات أصحابك.') + '</div>';
    return h + '</div>';
  }
  function isRacing() { try { return !!racing; } catch (e) { return false; } }
  function drawCard() {
    var el = document.getElementById('rxCard');
    if (!el) return;
    el.outerHTML = cardHtml();
    wireCard();
  }
  function wireCard() {
    var el = document.getElementById('rxCard');
    if (!el) return;
    var ld = document.getElementById('rxLoad');
    if (ld) ld.onclick = function () { loadGhosts(); };
    var bs = el.querySelectorAll('.rxBtn.go');
    for (var i = 0; i < bs.length; i++) bs[i].onclick = function () {
      var g = RX.ghosts && RX.ghosts[Number(this.getAttribute('data-i'))];
      if (g) startGhost(g);
    };
    if (RX.ghosts === null && signedIn() && !RX.autoLoaded) { RX.autoLoaded = true; loadGhosts(); }
  }

  var pendTimer = 0;
  function startGhost(g) {
    if (isRacing()) return;
    var o = null; try { o = cur(); } catch (e) { }
    if (!o) { try { toast(T('Pick a car first', 'اختار عربية الأول')); } catch (e) { } return; }
    RX.snap = { usd: S.usd, wins: S.wins, w: o.w.slice(), oid: o.id, R: R, hadR: R !== null };
    RX.ghost = g;
    R = { id: 0, cid: g.cid, w: [100, 100, 100], col: '#1c1c1e', sp: 0, st: 0, up: { tu: 0, ti: 0, wt: 0 } };
    race();
    if (!isRacing()) { R = RX.snap.R; RX.snap = null; RX.ghost = null; return; }
    rTotal = g.total; rReactMs = g.react; rEt0 = Math.max(1, g.total - g.react / 1000);
    clearInterval(pendTimer);
    pendTimer = setInterval(function () { try { localStorage.removeItem('garage-empire-race-pending'); } catch (e) { } if (!RX.ghost) clearInterval(pendTimer); }, 250);
  }
  function endGhost(resHtmlFn) {
    // put everything back exactly as before the ghost race
    var sn = RX.snap, g = RX.ghost;
    RX.snap = null; RX.ghost = null; clearInterval(pendTimer);
    if (!sn) return;
    var won = pTotal !== null && pTotal > 0 && pTotal < g.total;
    var fs = pTotal === -1;
    var slip = document.querySelector('.rsSlip');
    var slipHtml = slip ? slip.outerHTML : '';
    var yourT = pTotal !== null && pTotal > 0 ? pTotal : null;
    S.usd = sn.usd; S.wins = sn.wins;
    var o = S.own.find(function (x) { return x.id === sn.oid; });
    if (o) o.w = sn.w.slice();
    R = sn.R;
    var tf = null; try { tf = W.toast; W.toast = function () { }; } catch (e) { }
    try { render(); } finally { try { if (tf) W.toast = tf; } catch (e) { } }
    var out = document.getElementById('res');
    if (out) {
      out.style.color = fs ? 'var(--bad)' : (won ? 'var(--good)' : 'var(--bad)');
      var line = fs ? T('False start. No prize at stake, no penalty.', 'انطلاقة غلط. مفيش جايزة ومفيش خسارة.')
        : '👻 ' + (won ? T('You beat ', 'غلبت شبح ') : T('Ghost wins: ', 'الشبح كسب: ')) + esc(g.user) + ' · ' +
        T('you ', 'انت ') + (yourT === null ? '--' : yourT.toFixed(2) + 's') + ' / ' + T('ghost ', 'الشبح ') + g.total.toFixed(2) + 's' +
        (yourT !== null ? ' (' + (yourT < g.total ? '-' : '+') + Math.abs(yourT - g.total).toFixed(2) + 's)' : '');
      out.innerHTML = line + '<div class="mut" style="margin-top:4px">' + T('Ghost race: no prize, no wear.', 'سباق الشبح: من غير جايزة ومن غير تأثير على العربية.') + '</div>' + slipHtml;
    }
  }
  function postRun(cid, total, react) {
    if (!signedIn() || !(total > 4 && total < 60)) return;
    var sent = jget(SENT_KEY);
    if (sent[cid] && sent[cid] <= total) return;
    fetch('/api/ghosts/run', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ cid: cid, total: Math.round(total * 1000) / 1000, react: Math.max(0, Math.min(1500, Math.round(react || 0))) }) })
      .then(function (r) { if (r.ok) { var s2 = jget(SENT_KEY); s2[cid] = total; jset(SENT_KEY, s2); } }).catch(function () { });
  }

  /* ---------- styles ---------- */
  function css() {
    if (document.getElementById('rxCss')) return;
    var el = document.createElement('style'); el.id = 'rxCss';
    el.textContent = '.rxRow{display:flex;align-items:center;gap:8px;padding:7px 0;border-top:1px solid var(--line)}' +
      '.rxRow>span:first-child{flex:1;min-width:0;overflow-wrap:anywhere}.rxRow>span:nth-child(2){font:600 12px ui-monospace,Menlo,monospace;color:#19e3ff}' +
      '.rxBtn{background:#151a2e;color:#e8ecff;border:1px solid #2a3050;border-radius:8px;padding:6px 10px;font:inherit;font-size:12px;cursor:pointer}' +
      '.rxBtn.go{background:linear-gradient(135deg,#ff5a1f,#ff2d95);border:0;color:#fff;font-weight:700}.rxBtn[disabled]{opacity:.4}' +
      '.rxTaunt{margin:4px 0;font-style:italic}.rxVs{margin-top:6px;padding:6px 8px;border-radius:8px;background:#ffffff0d}' +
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
          if (typeof html === 'string' && html.indexOf('rxCard') === -1) {
            var ghost = RX.ghost;
            var p = pickPersona();
            // race type selector under the tier header
            var hi = html.indexOf('</div>', html.indexOf('<div class="card">'));
            if (hi >= 0) html = html.slice(0, hi + 6) + typeRowHtml() + html.slice(hi + 6);
            if (ghost) {
              html = html.replace(/<b>(Rival|المنافس): /, '<b>$1: 👻 ' + esc(ghost.user) + ' · ');
            } else if (p) {
              html = html.replace(/<b>(Rival|المنافس): /, '<b>$1: ' + esc(pName(p)) + ' · ');
              var line = '<div class="mut" style="margin:4px 0">' + esc(recLine(p)) + '</div>';
              var i = html.indexOf('<div class="tree"');
              if (i >= 0) html = html.slice(0, i) + line + html.slice(i);
            }
            html += cardHtml();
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
        var p = null, g = RX.ghost, cid = -1, usdBefore = 0, winsBefore = 0, tp = TYPES[curType()], isGhost = !!g;
        try { p = g ? null : pickPersona(); cid = o ? o.cid : -1; usdBefore = S.usd; winsBefore = S.wins; } catch (e) { }
        var out = oresolve.apply(this, arguments);
        try {
          if (!was && resolved) {
            if (g) { endGhost(); }
            else {
              var pT = pTotal, ok = pT !== null && pT > 0;
              var busted = RX.police === true && pT !== -1 && !isGhost;
              RX.police = null;
              if (busted) {
                // police bust: no prize, no win, fine. Wear already applied stands.
                var won0 = S.wins > winsBefore;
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
                    '<div class="rxBust">' + esc(T('No prize, no win counted. Fine: ' + money(fine) + (won0 ? '. The win was wiped too.' : '.'), 'مفيش جايزة ولا فوز اتحسب. غرامة: ' + money(fine) + '.')) + '</div>' +
                    '<div class="mut" style="margin-top:4px">' + esc(T('Your car still took normal race wear.', 'عربيتك لسه اتأثرت بتآكل السباق العادي.')) + '</div>' + slipHtml;
                }
              } else {
                if (ok && cid >= 0) postRun(cid, pT, lastReact);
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
        try { if (S.tab === 'race') { wireCard(); wireTypes(); } } catch (e) { }
        return out;
      };
      nrender.__rs = 1; nrender.__rx = 1; render = nrender;
    }
    if (typeof applyState === 'function' && applyState.__rs && !applyState.__rx) {
      var oapply = applyState;
      var napply = function () { RX.snap = null; RX.ghost = null; RX.ghosts = null; RX.autoLoaded = false; RX.police = null; persona = null; return oapply.apply(this, arguments); };
      napply.__rs = 1; napply.__rx = 1; applyState = napply;
    }
  }

  function boot() { try { hook(); if (S && S.tab === 'race') { render(); } } catch (e) { } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 1800); setTimeout(boot, 4000);
})();
