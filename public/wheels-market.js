/* Garage Empire wheels and tyres market v2 (Nov 29, 2026)
   v2: real brand names per type and tier (text only, no logos). Brands are cosmetic: stats and prices
   come from the type and tier, not the brand. Brand picks are saved on the car as o.wt.rbd / o.wt.tbd.
   Market tab > "Wheels and tyres". Rims: steel, alloy, forged, multi-piece, 15 to 22 inch, 3 brand tiers, 6 finishes.
   Tyres: all-season, summer, performance, semi-slick, winter, off-road, drag, 3 brand tiers.
   Tyre condition is the car's existing tyre wear (o.w[1]); each tyre type wears at its own rate per race.
   Grip changes the 400 m time (more on high power-to-weight cars). Rim + tyre weight changes the mass in the 400 m time.
   Rims must fit: stock size -1 to +2 inch (15 to 22). A bigger or smaller rim size needs tyres in the new size.
   Prices are approximate global averages in USD (set of 4, no mounting), scaled by size and car class. Stats are game values.
   Saved on the car as o.wt (small integers, see save-schema.js). Loads after parts-market.js. */
(function () {
  'use strict';
  var W = window;
  var WH = (W.WH = W.WH || {});
  WH.pick = { rt: 1, rb: 1, ri: 0, rc: 0, tb: 1, car: 0, rbd: 0, tbd: 0 };

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { try { return fmt(n); } catch (e) { return String(n); } }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function owned(o) { try { return o && S.own.indexOf(o) >= 0; } catch (e) { return false; } }

  /* ---------- data ---------- */
  // Rims: price = USD for a set of 4 at 17 inch, standard tier. wt = kg per wheel at 17 inch, standard tier.
  var RIMS = [
    { en: 'Steel', ar: 'صاج (ستيل)', price: 260, wt: 10.5, note: ['Heavy and cheap. Tough.', 'تقيلة ورخيصة. جامدة.'] },
    { en: 'Alloy (cast)', ar: 'ألومنيوم (صب)', price: 800, wt: 8.5, note: ['Standard street wheel.', 'الجنط العادي للشارع.'] },
    { en: 'Forged', ar: 'مطروق (فورجد)', price: 4000, wt: 7.2, note: ['Light and strong. Expensive.', 'خفيف وقوي. غالي.'] },
    { en: 'Multi-piece', ar: 'متعدد القطع', price: 6500, wt: 7.8, note: ['Show and track build. Very expensive.', 'للعرض والتراك. غالي جدا.'] }
  ];
  var RTIER = [
    { en: 'Budget', ar: 'اقتصادي', m: .6, w: 1.08 }, { en: 'Standard', ar: 'عادي', m: 1, w: 1 }, { en: 'Premium', ar: 'ممتاز', m: 1.8, w: .93 }
  ];
  var FIN = [
    { en: 'Silver', ar: 'فضي', c: '#c8ccd2' }, { en: 'Black', ar: 'أسود', c: '#2b2d31' }, { en: 'Gunmetal', ar: 'رصاصي', c: '#7b8088' },
    { en: 'Gold', ar: 'دهبي', c: '#d4a548' }, { en: 'Bronze', ar: 'برونز', c: '#b87333' }, { en: 'Chrome', ar: 'كروم', c: '#eaf3ff' }
  ];
  // Tyres: price = USD for a set of 4 at 16 inch, standard tier. grip: dry grip vs all-season (1.00). wear: wear per race vs all-season.
  // wt = kg per tyre at 16 inch.
  var TYRES = [
    { en: 'All-season', ar: 'كل المواسم', price: 420, grip: 1.00, wear: 1.0, wt: 8.5, tr: 'ev', note: ['Does everything fine. Lasts.', 'كويسة في كل حاجة. بتعمّر.'] },
    { en: 'Summer', ar: 'صيفي', price: 500, grip: 1.06, wear: 1.25, wt: 8.5, tr: 'gr', note: ['More dry grip. Wears faster.', 'تماسك أعلى. بتتهلك أسرع.'] },
    { en: 'Performance (UHP)', ar: 'أداء عالي', price: 800, grip: 1.12, wear: 1.6, wt: 9, tr: 'vv', note: ['Sticky street tyre.', 'كاوتش شارع لازق.'] },
    { en: 'Semi-slick', ar: 'نص سليك', price: 1100, grip: 1.20, wear: 2.6, wt: 8.5, tr: 'sl', note: ['Track tyre (200 treadwear). Burns fast.', 'كاوتش تراك. بيخلص بسرعة.'] },
    { en: 'Winter', ar: 'شتوي', price: 520, grip: .93, wear: 1.15, wt: 9, tr: 'sn', note: ['Made for snow and cold. Weak on a dry strip. Snow is not in the game yet.', 'للتلج والبرد. ضعيف على أسفلت ناشف. التلج مش في اللعبة لسه.'] },
    { en: 'Off-road', ar: 'أوف رود', price: 700, grip: .88, wear: .9, wt: 12, tr: 'ob', note: ['Heavy and knobby. Slow on tarmac.', 'تقيل ومخرّش. بطيء على الأسفلت.'] },
    { en: 'Drag radial', ar: 'دراج راديال', price: 1000, grip: 1.28, wear: 3.2, wt: 9, tr: 'dr', note: ['Best launch. Wears very fast.', 'أحسن انطلاقة. بتتهلك جدا بسرعة.'] }
  ];
  var TTIER = [
    { en: 'Budget', ar: 'اقتصادي', m: .7, g: .95, w: 1.2 }, { en: 'Standard', ar: 'عادي', m: 1, g: 1, w: 1 }, { en: 'Premium', ar: 'ممتاز', m: 1.6, g: 1.04, w: .85 }
  ];
  // Real brand names per type and tier (text only, no logos). Cosmetic: same type + tier = same stats and price.
  var RBRANDS = [
    [['Local made', 'Dorman'], ['RTX', 'Dorman'], ['Pro Comp', 'Vision']],
    [['Replika', 'MSW', 'Japan Racing'], ['Enkei', 'Konig', 'Motegi Racing'], ['OZ Racing', 'Ronal', 'BBS (cast)']],
    [['Aodhan', 'ESR'], ['RAYS Volk Racing', 'WedsSport', 'Enkei Racing'], ['BBS', 'HRE', 'Vossen']],
    [['ESR', 'Aodhan'], ['Work', 'SSR', 'Weds'], ['BBS', 'HRE', 'Rotiform']]
  ];
  var TBRANDS = [
    [['Linglong', 'Sailun', 'Nexen'], ['Hankook', 'Kumho', 'General'], ['Michelin', 'Bridgestone', 'Continental']],
    [['Sailun', 'Westlake', 'Nexen'], ['Hankook', 'Yokohama', 'Kumho'], ['Michelin', 'Goodyear', 'Bridgestone']],
    [['Federal', 'Nexen', 'Kumho'], ['Hankook', 'Toyo', 'Falken'], ['Michelin Pilot Sport', 'Pirelli P Zero', 'Bridgestone Potenza']],
    [['Nankang', 'Federal'], ['Toyo', 'Yokohama Advan', 'Maxxis'], ['Michelin Pilot Sport Cup', 'Pirelli P Zero Trofeo', 'Bridgestone Potenza Race']],
    [['Sailun', 'Nexen Winguard'], ['Hankook', 'Nokian', 'Kumho'], ['Michelin X-Ice', 'Bridgestone Blizzak', 'Continental']],
    [['Atturo', 'Ironman'], ['Falken Wildpeak', 'Toyo Open Country', 'Maxxis'], ['BFGoodrich', 'Goodyear Wrangler', 'Mickey Thompson']],
    [['Nankang', 'Federal'], ['Nitto', 'Toyo'], ['Mickey Thompson', 'Hoosier']]
  ];
  function pickB(list, i) { return list[i % list.length]; }
  function rimBrand(rt, rb, rbd) { return pickB(RBRANDS[rt][rb], (rbd || 0)); }
  function tyreBrand(tt, tb, tbd) { return pickB(TBRANDS[tt][tb], (tbd || 0)); }

  /* ---------- stock setup per car ---------- */
  function val(cid) { try { return CARS[cid][5]; } catch (e) { return 20000; } }
  function stockIn(cid) {
    var v = val(cid);
    return v < 12000 ? 15 : v < 25000 ? 16 : v < 45000 ? 17 : v < 90000 ? 18 : v < 200000 ? 19 : v < 500000 ? 20 : 21;
  }
  function stockCfg(cid) {
    var v = val(cid);
    return { rt: v < 9000 ? 0 : 1, rb: 1, ri: stockIn(cid), rc: 0, tt: v < 60000 ? 0 : 1, tb: 1, rbd: 0, tbd: 0 };
  }
  function range(cid) { var s = stockIn(cid); return [Math.max(15, s - 1), Math.min(22, s + 2)]; }
  function okCfg(w) {
    return w && typeof w === 'object' && [w.rt, w.rb, w.ri, w.rc, w.tt, w.tb].every(Number.isInteger) &&
      w.rt >= 0 && w.rt <= 3 && w.rb >= 0 && w.rb <= 2 && w.ri >= 15 && w.ri <= 22 && w.rc >= 0 && w.rc <= 5 && w.tt >= 0 && w.tt <= 6 && w.tb >= 0 && w.tb <= 2;
  }
  function ensure(o) {
    if (!okCfg(o.wt)) o.wt = stockCfg(o.cid);
    var r = range(o.cid);
    o.wt.ri = clamp(o.wt.ri, r[0], r[1]);
    if (!Number.isInteger(o.wt.rbd) || o.wt.rbd < 0 || o.wt.rbd > 9) o.wt.rbd = 0;
    if (!Number.isInteger(o.wt.tbd) || o.wt.tbd < 0 || o.wt.tbd > 9) o.wt.tbd = 0;
    return o.wt;
  }
  // tyre size label: keeps the overall diameter near stock
  function sizeLabel(cid, inch) {
    var s = stockIn(cid), W0 = { 15: 185, 16: 205, 17: 225, 18: 245, 19: 265, 20: 285, 21: 305, 22: 315 }[s] || 225;
    var P0 = { 15: 65, 16: 55, 17: 50, 18: 45, 19: 40, 20: 35, 21: 35, 22: 30 }[s] || 45;
    var od = s * 25.4 + 2 * W0 * P0 / 100, w2 = W0 + 10 * (inch - s);
    var p = Math.round(((od - inch * 25.4) / (2 * w2) * 100) / 5) * 5;
    return w2 + '/' + clamp(p, 25, 80) + ' R' + inch;
  }

  /* ---------- stats and prices ---------- */
  function rimKg(w) { return RIMS[w.rt].wt * RTIER[w.rb].w * Math.pow(w.ri / 17, 1.7); }
  function tyreKg(w) { return TYRES[w.tt].wt * Math.pow(w.ri / 16, 1.2); }
  function setKg(w) { return 4 * (rimKg(w) + tyreKg(w)); }
  function gripOf(w) { return TYRES[w.tt].grip * TTIER[w.tb].g; }
  function wearMul(w) { return TYRES[w.tt].wear * TTIER[w.tb].w; }
  function classK(cid) { return clamp(Math.pow(val(cid) / 20000, .25), .8, 2.6); }
  function mech() { try { return has('mechanic') ? .75 : 1; } catch (e) { return 1; } }
  function rnd(c) { return c >= 500 ? Math.round(c / 10) * 10 : Math.max(1, Math.round(c / 5) * 5); }
  function rimPrice(cid, rt, rb, ri) { return rnd(RIMS[rt].price * RTIER[rb].m * Math.pow(ri / 17, 2) * classK(cid) * mech()); }
  function tyrePrice(cid, tt, tb, ri) { return rnd(TYRES[tt].price * TTIER[tb].m * Math.pow(ri / 16, 1.9) * classK(cid) * mech()); }
  // multiplier on 400 m time for a setup, compared with the factory setup of that car
  function etMul(cid, w) {
    var c = CARS[cid], s = stockCfg(cid), M = c[4];
    var dm = (setKg(w) - setKg(s)) * 1.4; // rotating mass counts a bit more than its weight
    var pw = c[3] * 1000 / M, sens = clamp(pw / 300, .6, 1.6);
    var g = gripOf(w) / gripOf(s);
    return Math.pow((M + dm) / M, 1 / 3) * (1 - .18 * sens * (g - 1));
  }
  W.WH.etMul = etMul;

  /* ---------- icons (simple drawings, free, made for the game) ---------- */
  function rimIcon(rt, color) {
    var h = '', i, a;
    if (rt === 0) { // steel: disc with nuts
      h += '<circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="5"/>';
      for (i = 0; i < 5; i++) { a = i * 72 * Math.PI / 180 - 1.57; h += '<circle cx="' + (24 + 11 * Math.cos(a)).toFixed(1) + '" cy="' + (24 + 11 * Math.sin(a)).toFixed(1) + '" r="2.4"/>'; }
    } else if (rt === 1) { // alloy: 5 fat spokes
      h += '<circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="4"/>';
      for (i = 0; i < 5; i++) { a = i * 72 * Math.PI / 180 - 1.57; h += '<path stroke-width="4.5" d="M24 24L' + (24 + 15 * Math.cos(a)).toFixed(1) + ' ' + (24 + 15 * Math.sin(a)).toFixed(1) + '"/>'; }
    } else if (rt === 2) { // forged: 6 thin spokes
      h += '<circle cx="24" cy="24" r="19"/><circle cx="24" cy="24" r="3.5"/>';
      for (i = 0; i < 6; i++) { a = i * 60 * Math.PI / 180 - 1.57; h += '<path stroke-width="2.4" d="M24 24L' + (24 + 17 * Math.cos(a)).toFixed(1) + ' ' + (24 + 17 * Math.sin(a)).toFixed(1) + '"/>'; }
    } else { // multi-piece: lip, mesh spokes, bolts
      h += '<circle cx="24" cy="24" r="20"/><circle cx="24" cy="24" r="16.5"/><circle cx="24" cy="24" r="3.5"/>';
      for (i = 0; i < 10; i++) { a = i * 36 * Math.PI / 180; h += '<path stroke-width="1.6" d="M24 24L' + (24 + 16 * Math.cos(a)).toFixed(1) + ' ' + (24 + 16 * Math.sin(a)).toFixed(1) + '"/>'; }
      for (i = 0; i < 12; i++) { a = i * 30 * Math.PI / 180; h += '<circle cx="' + (24 + 18.2 * Math.cos(a)).toFixed(1) + '" cy="' + (24 + 18.2 * Math.sin(a)).toFixed(1) + '" r=".9"/>'; }
    }
    return '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="' + color + '" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + h + '</svg>';
  }
  function tyreIcon(tr) {
    var h = '<circle cx="24" cy="24" r="21" stroke-width="3"/><circle cx="24" cy="24" r="12"/><circle cx="24" cy="24" r="3"/>', i, a, x1, y1, x2, y2, n = 20;
    for (i = 0; i < n; i++) {
      a = i * 360 / n * Math.PI / 180; x1 = 24 + 19.5 * Math.cos(a); y1 = 24 + 19.5 * Math.sin(a);
      if (tr === 'ev') { x2 = 24 + 16.5 * Math.cos(a + (i % 2 ? .12 : -.12)); y2 = 24 + 16.5 * Math.sin(a + (i % 2 ? .12 : -.12)); h += '<path stroke-width="1.6" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'; }
      else if (tr === 'vv') { x2 = 24 + 16.5 * Math.cos(a + .25); y2 = 24 + 16.5 * Math.sin(a + .25); h += '<path stroke-width="1.6" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'; }
      else if (tr === 'ob') { if (i % 2 === 0) { x2 = 24 + 15.5 * Math.cos(a); y2 = 24 + 15.5 * Math.sin(a); h += '<path stroke-width="3.6" d="M' + (24 + 20 * Math.cos(a)).toFixed(1) + ' ' + (24 + 20 * Math.sin(a)).toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'; } }
      else if (tr === 'sn') { x2 = 24 + 16.5 * Math.cos(a); y2 = 24 + 16.5 * Math.sin(a); h += '<path stroke-width="1.2" d="M' + x1.toFixed(1) + ' ' + y1.toFixed(1) + 'L' + x2.toFixed(1) + ' ' + y2.toFixed(1) + '"/>'; if (i % 2) h += '<circle cx="' + (24 + 14.4 * Math.cos(a)).toFixed(1) + '" cy="' + (24 + 14.4 * Math.sin(a)).toFixed(1) + '" r=".9"/>'; }
    }
    if (tr === 'gr') h += '<circle cx="24" cy="24" r="18.3" stroke-width="1.4"/><circle cx="24" cy="24" r="15.4" stroke-width="1.4"/>';
    if (tr === 'sl') h += '<circle cx="24" cy="24" r="16.8" stroke-width="1.4"/>';
    if (tr === 'dr') h += '<circle cx="24" cy="24" r="16.8" stroke-width="1" stroke-dasharray="2 3"/>';
    return '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">' + h + '</svg>';
  }

  /* ---------- UI ---------- */
  function css() {
    if (document.getElementById('whCss')) return;
    var s = document.createElement('style');
    s.id = 'whCss';
    s.textContent = '.whSw{display:inline-block;width:22px;height:22px;min-width:22px;border-radius:50%;border:2px solid rgba(255,255,255,.25);margin:0 4px;vertical-align:middle;cursor:pointer;padding:0}.whSw.on{outline:2px solid var(--accent,#ff7a2e)}' +
      '.whRow{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0;align-items:center}.whRow button.on{outline:2px solid var(--accent,#ff7a2e)}' +
      '.whBar{display:inline-block;width:70px;height:6px;border-radius:4px;background:rgba(255,255,255,.1);vertical-align:middle;overflow:hidden;margin:0 4px}.whBar i{display:block;height:100%}' +
      '.whIc{flex:0 0 46px;height:46px;display:flex;align-items:center;justify-content:center;border-radius:10px;background:rgba(255,255,255,.06);color:#ffb067}';
    document.head.appendChild(s);
  }
  function tabBtn() { return '<button class="' + (PM.view === 'wheels' ? 'on' : '') + '" onclick="PM.go(\'wheels\')">🛞 ' + esc(T('Wheels and tyres', 'جنوط وكاوتشات')) + '</button>'; }
  function N(x) { return '<bdi dir="ltr">' + x + '</bdi>'; }
  function fmtT(x) { return (x > 0.004 ? '+' : x < -0.004 ? '−' : '') + Math.abs(x).toFixed(2) + 's'; }
  function etDelta(o, cfg) { return ET0(o) * (etMul(o.cid, cfg) / etMul(o.cid, ensure(o)) - 1); }
  function view() {
    var tabs = '<div class="pmTabs"><button onclick="PM.go(\'cars\')">' + esc(T('Cars', 'عربيات')) + '</button><button onclick="PM.go(\'parts\')">🔧 ' + esc(T('Spare parts', 'قطع غيار')) + '</button>' + tabBtn() + '</div>';
    if (!S.own.length) return tabs + '<div class="card">' + esc(T('You own no cars yet. Buy one first, then fit wheels and tyres here.', 'مفيش عندك عربيات. اشتري عربية الأول وبعدين ركّب جنوط وكاوتشات من هنا.')) + '</div>';
    var o = S.own.filter(function (x) { return x.id === WH.pick.car; })[0] || S.own.filter(function (x) { return x.id === S.sel; })[0] || S.own[0];
    WH.pick.car = o.id;
    var w = ensure(o), r = range(o.cid), P = WH.pick;
    if (!P.ri || P.ri < r[0] || P.ri > r[1]) P.ri = w.ri;
    var cond = o.w[1], h = tabs + '<div class="card"><div class="eyebrow">' + esc(T('Pick a car', 'اختار عربية')) + '</div><div class="pmCars">' +
      S.own.map(function (x) { return '<button class="' + (x.id === o.id ? 'on' : '') + '" onclick="WH.car(' + x.id + ')">' + esc(CARS[x.cid][0]) + '</button>'; }).join('') + '</div>';
    var d = ET0(o) * (etMul(o.cid, w) - 1), kg = (setKg(w) - setKg(stockCfg(o.cid)));
    h += '<h2 dir="ltr">' + esc(CARS[o.cid][0]) + '</h2>' +
      '<div class="whRow"><span class="whIc">' + rimIcon(w.rt, FIN[w.rc].c) + '</span><span dir="ltr"><b>' + esc(rimBrand(w.rt, w.rb, w.rbd)) + '</b> ' + esc(RIMS[w.rt].en) + ' · ' + esc(RTIER[w.rb].en) + ' · ' + w.ri + '" · ' + rimKg(w).toFixed(1) + ' kg</span></div>' +
      '<div class="whRow"><span class="whIc">' + tyreIcon(TYRES[w.tt].tr) + '</span><span dir="ltr"><b>' + esc(tyreBrand(w.tt, w.tb, w.tbd)) + '</b> ' + esc(TYRES[w.tt].en) + ' · ' + esc(TTIER[w.tb].en) + ' · ' + sizeLabel(o.cid, w.ri) + '</span></div>' +
      '<div class="mut">' + esc(T('Tyre condition', 'حالة الكاوتش')) + ': <span class="whBar"><i style="width:' + cond + '%;background:' + (cond < 15 ? '#ff5470' : cond < 40 ? '#ffb454' : '#3ddc84') + '"></i></span>' + cond + '% · ' + esc(T('Wear per race', 'التهلك في السباق')) + ': ' + N('x' + wearMul(w).toFixed(2)) + '</div>' +
      '<div class="mut">' + esc(T('Grip', 'التماسك')) + ': ' + N('x' + gripOf(w).toFixed(2)) + '</div>' +
      '<div class="mut">' + esc(T('Wheel + tyre weight vs factory', 'وزن الجنط والكاوتش مقارنة بالأصلي')) + ': ' + N((kg >= 0 ? '+' : '−') + Math.abs(kg).toFixed(1) + ' kg') + '</div>' +
      '<div class="mut">' + esc(T('400 m time vs factory setup', 'زمن 400 متر مقارنة بالأصلي')) + ': <b>' + N(fmtT(d)) + '</b></div>' +
      '<div class="mut" style="font-size:11px">' + esc(T('Stats and prices are approximate game values (global averages, set of 4, no mounting). Picture icons are simple drawings, not real products.', 'الأرقام والأسعار تقريبية للعبة (متوسط عالمي، طقم 4، من غير تركيب). الصور رسومات بسيطة مش منتجات حقيقية.')) + '</div>';
    h += '<div class="pmSys">' + esc(T('Rim finish (free)', 'لون الجنط (مجاني)')) + '</div><div class="whRow">' +
      FIN.map(function (f, i) { return '<span role="button" class="whSw ' + (i === w.rc ? 'on' : '') + '" style="background:' + f.c + '" title="' + esc(f[isAr() ? 'ar' : 'en']) + '" onclick="WH.paint(' + o.id + ',' + i + ')"></span>'; }).join('') + '</div>';
    h += '<div class="pmSys">' + esc(T('Rims', 'جنوط')) + '</div>' +
      '<div class="whRow"><span>' + esc(T('Size (fits this car)', 'المقاس (اللي بيركب العربية دي)')) + ':</span>' + (function () { var b = ''; for (var i = r[0]; i <= r[1]; i++) b += '<button class="' + (i === P.ri ? 'on' : '') + '" onclick="WH.set(\'ri\',' + i + ')">' + i + '"</button>'; return b; })() + '</div>' +
      '<div class="whRow"><span>' + esc(T('Tier', 'الفئة')) + ':</span>' + RTIER.map(function (t, i) { return '<button class="' + (i === P.rb ? 'on' : '') + '" onclick="WH.set(\'rb\',' + i + ')">' + esc(t[isAr() ? 'ar' : 'en']) + '</button>'; }).join('') + '</div>' +
      '<div class="whRow"><span>' + esc(T('Brand', 'الماركة')) + ':</span>' + RBRANDS[w.rt][P.rb].map(function (b, i) { return '<button class="' + (i === P.rbd ? 'on' : '') + '" onclick="WH.set(\'rbd\',' + i + ')">' + esc(b) + '</button>'; }).join('') + '</div>';
    var chg = P.ri !== w.ri, tyAdd = chg ? tyrePrice(o.cid, w.tt, w.tb, P.ri) : 0;
    RIMS.forEach(function (rm, i) {
      var pr = rimPrice(o.cid, i, P.rb, P.ri), cfg = { rt: i, rb: P.rb, ri: P.ri, rc: w.rc, tt: w.tt, tb: w.tb };
      var same = (w.rt === i && w.rb === P.rb && w.ri === P.ri);
      var rebrand = same && rimBrand(i, P.rb, w.rbd) !== rimBrand(i, P.rb, P.rbd);
      h += '<div class="pmPart"><div class="whIc">' + rimIcon(i, FIN[w.rc].c) + '</div><div class="pmMain"><div class="pmName">' + esc(rimBrand(i, P.rb, P.rbd)) + ' ' + esc(rm[isAr() ? 'ar' : 'en']) + '</div>' +
        '<div class="mut" style="font-size:11px">' + esc(rm.note[isAr() ? 1 : 0]) + '</div>' +
        '<div class="mut" style="font-size:11px">' + N(P.ri + '"') + ' · ' + N((4 * (RIMS[i].wt * RTIER[P.rb].w * Math.pow(P.ri / 17, 1.7))).toFixed(1) + ' kg') + ' ' + esc(T('per set', 'للطقم')) + ' · ' + esc(T('400 m', '400 متر')) + ' ' + N(fmtT(etDelta(o, cfg))) + '</div>' +
        (chg ? '<div class="mut" style="font-size:11px">' + esc(T('New size needs matching tyres: ', 'المقاس الجديد محتاج كاوتش مناسب: ')) + sizeLabel(o.cid, P.ri) + ' +' + money(tyAdd) + '</div>' : '') + '</div>' +
        '<div class="pmBtns">' + (same && !rebrand
          ? '<button class="pri" disabled>' + esc(T('Fitted', 'راكبة')) + '</button>'
          : rebrand
            ? '<button onclick="WH.brand(' + o.id + ',0,' + i + ')">' + esc(T('Switch brand (free)', 'بدّل الماركة (مجانًا)')) + '</button>'
            : '<button class="pri" onclick="WH.buyRim(' + o.id + ',' + i + ')">' + esc(T('Fit', 'ركّب')) + ' ' + money(pr + tyAdd) + '</button>') + '</div></div>';
    });
    h += '<div class="pmSys">' + esc(T('Tyres', 'كاوتشات')) + ' · ' + sizeLabel(o.cid, w.ri) + '</div>' +
      '<div class="whRow"><span>' + esc(T('Tier', 'الفئة')) + ':</span>' + TTIER.map(function (t, i) { return '<button class="' + (i === P.tb ? 'on' : '') + '" onclick="WH.set(\'tb\',' + i + ')">' + esc(t[isAr() ? 'ar' : 'en']) + '</button>'; }).join('') + '</div>' +
      '<div class="whRow"><span>' + esc(T('Brand', 'الماركة')) + ':</span>' + TBRANDS[w.tt][P.tb].map(function (b, i) { return '<button class="' + (i === P.tbd ? 'on' : '') + '" onclick="WH.set(\'tbd\',' + i + ')">' + esc(b) + '</button>'; }).join('') + '</div>' +
      '<div class="mut" style="font-size:11px">' + esc(T('Brands are real; stats depend on the tier, not the brand. Fitting tyres replaces the ones on the car.', 'الماركات حقيقية؛ الأداء بيعتمد على الفئة مش الماركة. تركيب كاوتش جديد بيستبدل اللي على العربية.')) + '</div>';
    TYRES.forEach(function (ty, i) {
      var pr = tyrePrice(o.cid, i, P.tb, w.ri), up = Math.round(pr * .45), cfg = { rt: w.rt, rb: w.rb, ri: w.ri, rc: w.rc, tt: i, tb: P.tb };
      var gr = ty.grip * TTIER[P.tb].g, wr = ty.wear * TTIER[P.tb].w;
      var rebrandT = (w.tt === i && w.tb === P.tb) && tyreBrand(i, P.tb, w.tbd) !== tyreBrand(i, P.tb, P.tbd);
      h += '<div class="pmPart"><div class="whIc">' + tyreIcon(ty.tr) + '</div><div class="pmMain"><div class="pmName">' + esc(tyreBrand(i, P.tb, P.tbd)) + ' ' + esc(ty[isAr() ? 'ar' : 'en']) + '</div>' +
        '<div class="mut" style="font-size:11px">' + esc(ty.note[isAr() ? 1 : 0]) + '</div>' +
        '<div class="mut" style="font-size:11px">' + esc(T('Grip', 'تماسك')) + ' ' + N('x' + gr.toFixed(2)) + ' · ' + esc(T('Wear', 'تهلك')) + ' ' + N('x' + wr.toFixed(2)) + ' · ' + N((4 * ty.wt * Math.pow(w.ri / 16, 1.2)).toFixed(0) + ' kg') + ' ' + esc(T('per set', 'للطقم')) + ' · ' + esc(T('400 m', '400 متر')) + ' ' + N(fmtT(etDelta(o, cfg))) + '</div></div>' +
        '<div class="pmBtns">' + (rebrandT ? '<button onclick="WH.brand(' + o.id + ',1,' + i + ')">' + esc(T('Switch brand (free)', 'بدّل الماركة (مجانًا)')) + '</button>' : '') + '<button class="pri" onclick="WH.buyTyre(' + o.id + ',' + i + ',0)">' + esc(T('New', 'جديدة')) + ' ' + money(pr) + '</button>' +
        '<button onclick="WH.buyTyre(' + o.id + ',' + i + ',1)">' + esc(T('Used 55%', 'مستعملة 55%')) + ' ' + money(up) + '</button></div></div>';
    });
    return h + '</div>';
  }
  function busy() { try { return typeof racing !== 'undefined' && racing; } catch (e) { return false; } }
  WH.car = function (id) { WH.pick.car = id; WH.pick.ri = 0; render(); };
  WH.set = function (k, v) { WH.pick[k] = v; if (k === 'rb') WH.pick.rbd = 0; if (k === 'tb') WH.pick.tbd = 0; render(); };
  WH.brand = function (id, kind, idx) {
    var o = S.own.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    var w = ensure(o), P = WH.pick;
    if (kind === 0) { if (w.rt !== idx || w.rb !== P.rb) return; w.rbd = P.rbd % RBRANDS[idx][P.rb].length; }
    else { if (w.tt !== idx || w.tb !== P.tb) return; w.tbd = P.tbd % TBRANDS[idx][P.tb].length; }
    toast(T('Brand switched', 'الماركة اتبدلت')); try { save(); } catch (e) { } render();
  };
  WH.paint = function (id, c) {
    var o = S.own.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    ensure(o).rc = c; try { save(); } catch (e) { } render();
  };
  WH.buyRim = function (id, rt) {
    var o = S.own.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    if (busy()) return toast(T('Finish the race first', 'استنى السباق يخلص'));
    var w = ensure(o), P = WH.pick, r = range(o.cid), ri = clamp(P.ri || w.ri, r[0], r[1]), rb = P.rb;
    var chg = ri !== w.ri, c = rimPrice(o.cid, rt, rb, ri) + (chg ? tyrePrice(o.cid, w.tt, w.tb, ri) : 0);
    if (S.usd < c) return toast(T('Not enough money', 'الفلوس مش كفاية'));
    S.usd -= c; w.rt = rt; w.rb = rb; w.ri = ri; w.rbd = P.rbd % RBRANDS[rt][rb].length;
    if (chg) o.w[1] = 100; // matching new tyres are fitted with the new size
    toast(T('Rims fitted: ', 'الجنوط اتركبت: ') + rimBrand(rt, rb, w.rbd) + ' ' + RIMS[rt].en + ' ' + ri + '"');
    try { save(); } catch (e) { } render();
  };
  WH.buyTyre = function (id, tt, used) {
    var o = S.own.filter(function (x) { return x.id === id; })[0]; if (!o) return;
    if (busy()) return toast(T('Finish the race first', 'استنى السباق يخلص'));
    var w = ensure(o), tb = WH.pick.tb, c = Math.round(tyrePrice(o.cid, tt, tb, w.ri) * (used ? .45 : 1));
    if (S.usd < c) return toast(T('Not enough money', 'الفلوس مش كفاية'));
    S.usd -= c; w.tt = tt; w.tb = tb; w.tbd = WH.pick.tbd % TBRANDS[tt][tb].length; o.w[1] = used ? 55 : 100;
    toast(T('Tyres fitted: ', 'الكاوتش اتركب: ') + tyreBrand(tt, tb, w.tbd) + ' ' + TYRES[tt].en);
    try { save(); } catch (e) { } render();
  };

  /* ---------- hooks ---------- */
  var ET0 = null;
  function hook() {
    css();
    if (typeof et === 'function' && !et.__wh) {
      ET0 = et;
      var net = function (o) {
        var b = ET0(o);
        try { if (owned(o)) b *= etMul(o.cid, ensure(o)); } catch (e) { }
        return b;
      };
      net.__wh = 1; et = net;
    }
    if (typeof vMarket === 'function' && !vMarket.__wh) {
      var ovm = vMarket;
      var nvm = function () {
        if (PM.view === 'wheels') return view();
        var h = ovm.apply(this, arguments);
        return typeof h === 'string' ? h.replace('</div>', tabBtn() + '</div>') : h;
      };
      nvm.__wh = 1; vMarket = nvm;
    }
    if (typeof resolve === 'function' && !resolve.__wh) {
      var ores = resolve;
      var nres = function (token, o) {
        var was = false; try { was = resolved; } catch (e) { }
        var out = ores.apply(this, arguments);
        try {
          if (!was && resolved && o && owned(o) && pTotal !== -1) {
            var w = ensure(o), m = wearMul(w), d = Math.round(8 * (m - 1) * rr(.6, 1.4));
            o.w[1] = clamp(o.w[1] - d, 5, 100);
            try { save(); } catch (e) { }
            var el = document.getElementById('res');
            if (el) el.insertAdjacentHTML('beforeend', '<div class="mut" style="margin-top:6px">🛞 ' + esc(T('Tyres: ', 'الكاوتش: ') + TYRES[w.tt].en + ' ' + o.w[1] + '%') + (o.w[1] < 20 ? ' · ' + esc(T('nearly bald, replace them', 'قربت تخلص، بدّلها')) : '') + '</div>');
          }
        } catch (e) { }
        return out;
      };
      nres.__wh = 1; resolve = nres;
    }
    try { render(); } catch (e) { }
  }
  WH.RIMS = RIMS; WH.TYRES = TYRES; WH.ensure = ensure; WH.rimPrice = rimPrice; WH.tyrePrice = tyrePrice; WH.stockCfg = stockCfg; WH.sizeLabel = sizeLabel;
  hook();
})();
