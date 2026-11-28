/* Garage Empire race extras v1 (Nov 28, 2026)
   1) Named rivals: each scouted rival gets a name, a line and a win/loss record against you. Names are cosmetic only.
   2) Friend ghosts: your friends' best times, raced as a ghost. Ghost races pay no prize and cause no wear: the game state
      is put back exactly as it was before the race. Normal race logic, prizes and the economy are not changed.
   Loads after race-scene.js. */
(function () {
  'use strict';
  var W = window;
  var RX = (W.RX = W.RX || {});
  var VS_KEY = 'ge-race-vs', SENT_KEY = 'ge-ghost-sent';

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function jget(k) { try { return JSON.parse(localStorage.getItem(k) || '{}') || {}; } catch (e) { return {}; } }
  function jset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function carName(cid) { try { return CARS[cid][0] + ' ' + CARS[cid][1]; } catch (e) { return '#' + cid; } }

  /* ---------- named rivals ---------- */
  // [name en, name ar, before en, before ar, you lost en, you lost ar, you won en, you won ar]
  var P = [
    [ // tier 0 street
      ['Hamada', 'حمادة', 'Slow down, this is my street.', 'هدّي يا بطل، الشارع ده بتاعي.', 'Told you. My street.', 'مش قلتلك؟ الشارع بتاعي.', 'Okay okay, lucky start.', 'ماشي ماشي، بداية محظوظة.'],
      ['Sayed Mekanekey', 'سيد الميكانيكي', 'I tuned this one with my own hands.', 'العربية دي ظبطتها بإيدي.', 'Hands beat money.', 'الإيد بتغلب الفلوس.', 'Next time I tune it harder.', 'المرة الجاية هظبطها أكتر.'],
      ['Nour', 'نور', 'Do not blink at the lights.', 'متغمّضش عينك عند الإشارة.', 'You blinked.', 'غمّضت.', 'Nice launch. Rematch?', 'انطلاقة حلوة. ريماتش؟']
    ],
    [ // tier 1 city
      ['Karim', 'كريم', 'Cairo ring road champion. Ask anyone.', 'بطل الدائري. اسأل أي حد.', 'Ring road rules.', 'الدائري ليا.', 'Fine. You earned that one.', 'تمام. تستاهلها.'],
      ['Mariam', 'مريم', 'I do not lose twice.', 'أنا مبخسرش مرتين.', 'Not twice. Never.', 'مرتين لأ. أبدًا.', 'First time. Last time.', 'أول مرة. وآخر مرة.'],
      ['Tamer', 'تامر', 'Green light, then silence.', 'نور أخضر، وبعدها سكات.', 'Silence. Told you.', 'سكات. قلتلك.', 'Loud win. I respect it.', 'فوز بصوت عالي. محترمه.']
    ],
    [ // tier 2 pro
      ['Omar', 'عمر', 'Shifts are my religion.', 'تبديل الغيارات دينّي.', 'Perfect shifts, every time.', 'تبديلات مظبوطة كل مرة.', 'Your shifts were cleaner today.', 'تبديلاتك كانت أنضف النهارده.'],
      ['Salma', 'سلمى', 'You are good. I am better.', 'انت كويس. وأنا أحسن.', 'Better, like I said.', 'أحسن، زي ما قلت.', 'Hm. Better today, maybe.', 'همم. إنت أحسن النهارده يمكن.'],
      ['Walid', 'وليد', 'Track day regular. Try to keep up.', 'زبون الحلبة. حاول تلحقني.', 'Keep practicing.', 'كمّل تمرين.', 'You kept up. Barely.', 'لحقتني. بالعافية.']
    ],
    [ // tier 3 elite
      ['Youssef', 'يوسف', 'Money buys speed. Skill buys wins.', 'الفلوس بتشتري سرعة. المهارة بتكسب.', 'Skill. Always.', 'المهارة. دايمًا.', 'Skill and money. You have both.', 'مهارة وفلوس. معاك الاتنين.'],
      ['Dina', 'دينا', 'I race for fun. I win for fun too.', 'بسابق للمتعة. وبكسب للمتعة.', 'Fun. Again.', 'متعة. تاني.', 'That was fun, actually.', 'دي كانت ممتعة بجد.'],
      ['Hassan', 'حسن', 'Ready to lose to a legend?', 'جاهز تخسر قدام أسطورة؟', 'Legend status confirmed.', 'اتأكدت إني أسطورة.', 'A legend falls today.', 'أسطورة بتقع النهارده.']
    ],
    [ // tier 4 legend
      ['The Pharaoh', 'الفرعون', 'Kneel at the start line.', 'اركع عند خط البداية.', 'As written.', 'زي المكتوب.', 'The crown moves. For now.', 'التاج اتحرك. لحد دلوقتي.'],
      ['Layla', 'ليلى', 'Quiet engine. Loud result.', 'موتور هادي. نتيجة عالية.', 'Loud result.', 'نتيجة عالية.', 'You made it loud.', 'انت اللي عملتها عالية.'],
      ['Farouk', 'فاروق', 'Forty years racing. Zero shortcuts.', 'أربعين سنة سباق. من غير اختصارات.', 'No shortcuts.', 'من غير اختصارات.', 'Forty years, and you beat me.', 'أربعين سنة، وانت غلبتني.']
    ],
    [ // tier 5 empire
      ['The Emperor', 'الإمبراطور', 'Empires are built on finish lines.', 'الإمبراطوريات بتتبني على خطوط النهاية.', 'The empire stands.', 'الإمبراطورية واقفة.', 'A new name for the history books.', 'اسم جديد لكتب التاريخ.'],
      ['Nefertari', 'نفرتاري', 'I have never been passed.', 'عمري ما اتعدّيت.', 'Still never.', 'لسه عمري ما اتعدّيت.', 'First time anyone passed me.', 'أول واحد يعديني.'],
      ['Black Mamba', 'الأسود', 'One bite is all it takes.', 'لدغة واحدة وخلاص.', 'One bite.', 'لدغة واحدة.', 'You dodged the bite.', 'اتفادّيت اللدغة.']
    ]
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
      '.rxTaunt{margin:4px 0;font-style:italic}.rxVs{margin-top:6px;padding:6px 8px;border-radius:8px;background:#ffffff0d}';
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
            if (ghost) {
              html = html.replace(/<b>(Rival|المنافس): /, '<b>$1: 👻 ' + esc(ghost.user) + ' · ');
            } else if (p) {
              html = html.replace(/<b>(Rival|المنافس): /, '<b>$1: ' + esc(pName(p)) + ' · ');
              var line = '<div class="mut rxTaunt">"' + esc(isAr() ? p[3] : p[2]) + '" · ' + esc(recLine(p)) + '</div>';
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
    if (typeof resolve === 'function' && resolve.__rs && !resolve.__rx) {
      var oresolve = resolve;
      var nresolve = function (token, o) {
        var was = false; try { was = resolved; } catch (e) { }
        var p = null, g = RX.ghost, cid = -1;
        try { p = g ? null : pickPersona(); cid = o ? o.cid : -1; } catch (e) { }
        var out = oresolve.apply(this, arguments);
        try {
          if (!was && resolved) {
            if (g) { endGhost(); }
            else {
              var pT = pTotal, ok = pT !== null && pT > 0;
              if (ok && cid >= 0) postRun(cid, pT, lastReact);
              if (p && pT !== -1 && pT !== null) {
                var won = pT > 0 && pT < rTotal;
                var db = jget(VS_KEY), v = db[vsKey(p)] || [0, 0];
                if (won) v[0]++; else v[1]++;
                db[vsKey(p)] = v; jset(VS_KEY, db);
                var el = document.getElementById('res');
                if (el) el.insertAdjacentHTML('beforeend', '<div class="rxVs"><b>' + esc(pName(p)) + ':</b> "' + esc(won ? (isAr() ? p[7] : p[6]) : (isAr() ? p[5] : p[4])) + '"<br><span class="mut">' + esc(T('Your record vs ' + p[0], 'سجلك قدام ' + p[1]) + ': ' + v[0] + '-' + v[1]) + '</span></div>');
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
        try { if (S.tab === 'race') wireCard(); } catch (e) { }
        return out;
      };
      nrender.__rs = 1; nrender.__rx = 1; render = nrender;
    }
    if (typeof applyState === 'function' && applyState.__rs && !applyState.__rx) {
      var oapply = applyState;
      var napply = function () { RX.snap = null; RX.ghost = null; RX.ghosts = null; RX.autoLoaded = false; persona = null; return oapply.apply(this, arguments); };
      napply.__rs = 1; napply.__rx = 1; applyState = napply;
    }
  }

  function boot() { try { hook(); if (S && S.tab === 'race') { render(); } } catch (e) { } }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  setTimeout(boot, 900); setTimeout(boot, 1800); setTimeout(boot, 4000);
})();
