/* Garage Empire parts market v1 (Nov 29, 2026)
   Stock spare parts per car (all catalog cars). Parts live in the Market tab under
   "Spare parts". Every part has a condition (saved on the car as o.pp). Parts wear after each race. A dead start-critical
   part (battery, starter, block, crank...) means the car will not start until it is replaced. Worn parts cut power.
   Engine specs are approximate game data from general knowledge, not an official catalog. Loads after race-extras.js. */
(function () {
  'use strict';
  var W = window;
  var PM = (W.PM = W.PM || {});
  PM.view = 'cars';
  PM.car = 0;

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function esc(t) { return String(t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function money(n) { try { return fmt(n); } catch (e) { return String(n); } }
  function rr(a, b) { return a + Math.random() * (b - a); }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------- engine data (first batch) ---------- */
  // lay: I4 I6 V6 V8 H4 H6 EV; asp: NA, T (turbo), TT (twin turbo); tm: belt | chain
  var ENG = {
    'Chevrolet Lanos': { code: 'A15SMS', lay: 'I4', cyl: 4, l: 1.5, asp: 'NA', tm: 'belt' },
    'Hyundai Excel': { code: '1.5 SOHC', lay: 'I4', cyl: 4, l: 1.5, asp: 'NA', tm: 'belt' },
    'Nissan Sunny B14': { code: 'GA16DE', lay: 'I4', cyl: 4, l: 1.6, asp: 'NA', tm: 'chain' },
    'Honda Civic EK': { code: 'D16Y8', lay: 'I4', cyl: 4, l: 1.6, asp: 'NA', tm: 'belt' },
    'Kia Cerato': { code: 'G4FC', lay: 'I4', cyl: 4, l: 1.6, asp: 'NA', tm: 'chain' },
    'Mazda MX-5 NA': { code: 'B6ZE', lay: 'I4', cyl: 4, l: 1.6, asp: 'NA', tm: 'belt' },
    'Subaru Impreza WRX': { code: 'EJ205', lay: 'H4', cyl: 4, l: 2.0, asp: 'T', tm: 'belt' },
    'Ford Mustang GT': { code: 'Coyote 5.0', lay: 'V8', cyl: 8, l: 5.0, asp: 'NA', tm: 'chain' },
    'BMW M3 E46': { code: 'S54B32', lay: 'I6', cyl: 6, l: 3.2, asp: 'NA', tm: 'chain' },
    'Mitsubishi Lancer Evo IX': { code: '4G63T', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'belt' },
    'Nissan Skyline R34 GT-R': { code: 'RB26DETT', lay: 'I6', cyl: 6, l: 2.6, asp: 'TT', tm: 'belt' },
    'Toyota Supra A80': { code: '2JZ-GTE', lay: 'I6', cyl: 6, l: 3.0, asp: 'TT', tm: 'belt' },
    'Nissan GT-R R35': { code: 'VR38DETT', lay: 'V6', cyl: 6, l: 3.8, asp: 'TT', tm: 'chain' },
    'Porsche 911 GT3': { code: 'Flat-six', lay: 'H6', cyl: 6, l: 4.0, asp: 'NA', tm: 'chain' },
    'Toyota GR86': { code: 'FA24', lay: 'H4', cyl: 4, l: 2.4, asp: 'NA', tm: 'chain' },
    'Toyota GR Supra 2.0': { code: 'B48', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Toyota GR Supra 3.0': { code: 'B58', lay: 'I6', cyl: 6, l: 3.0, asp: 'T', tm: 'chain' },
    'Honda Civic Type R': { code: 'K20C1', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Toyota Corolla LE': { code: 'M20A-FKS', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Tesla Model 3 Performance': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' }
  };
  /* ---------- engine data (remaining cars, approximate) ---------- */
  Object.assign(ENG, {
    'Audi RS 3': { code: 'DAZA', lay: 'I5', cyl: 5, l: 2.5, asp: 'T', tm: 'chain' },
    'Audi RS 6 Avant performance': { code: 'DJP', lay: 'V8', cyl: 8, l: 4.0, asp: 'TT', tm: 'chain' },
    'Audi S3': { code: 'DNUE', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'BMW M2': { code: 'S58', lay: 'I6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'BMW M3 Competition M xDrive': { code: 'S58', lay: 'I6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'BMW M4 Competition M xDrive': { code: 'S58', lay: 'I6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'Bugatti Chiron': { code: 'Chiron', lay: 'W16', cyl: 16, l: 8.0, asp: 'QT', tm: 'chain' },
    'Chevrolet Camaro ZL1': { code: 'LT4', lay: 'V8', cyl: 8, l: 6.2, asp: 'T', tm: 'chain' },
    'Chevrolet Corvette E-Ray': { code: 'LT2', lay: 'V8', cyl: 8, l: 6.2, asp: 'NA', tm: 'chain' },
    'Chevrolet Corvette Stingray': { code: 'LT2', lay: 'V8', cyl: 8, l: 6.2, asp: 'NA', tm: 'chain' },
    'Chevrolet Corvette Z06': { code: 'LT6', lay: 'V8', cyl: 8, l: 5.5, asp: 'NA', tm: 'chain' },
    'Dodge Challenger SRT Hellcat': { code: 'Hellcat 6.2', lay: 'V8', cyl: 8, l: 6.2, asp: 'T', tm: 'chain' },
    'Dodge Viper GTS': { code: 'Viper V10', lay: 'V10', cyl: 10, l: 8.0, asp: 'NA', tm: 'chain' },
    'Ferrari 458 Italia': { code: 'F136', lay: 'V8', cyl: 8, l: 4.5, asp: 'NA', tm: 'chain' },
    'Ferrari SF90 Stradale': { code: 'F154FA', lay: 'V8', cyl: 8, l: 4.0, asp: 'TT', tm: 'chain' },
    'Fiat 127': { code: '903 cc', lay: 'I4', cyl: 4, l: 0.9, asp: 'NA', tm: 'belt' },
    'Fiat 128': { code: '1.1 SOHC', lay: 'I4', cyl: 4, l: 1.1, asp: 'NA', tm: 'belt' },
    'Fiat 131': { code: '1.3 SOHC', lay: 'I4', cyl: 4, l: 1.3, asp: 'NA', tm: 'belt' },
    'Fiat Uno': { code: '1.1 FIRE', lay: 'I4', cyl: 4, l: 1.1, asp: 'NA', tm: 'belt' },
    'Ford Mustang Dark Horse': { code: 'Coyote 5.0', lay: 'V8', cyl: 8, l: 5.0, asp: 'NA', tm: 'chain' },
    'Ford Mustang EcoBoost': { code: 'EcoBoost 2.3', lay: 'I4', cyl: 4, l: 2.3, asp: 'T', tm: 'chain' },
    'Honda Accord LX': { code: 'L15CA', lay: 'I4', cyl: 4, l: 1.5, asp: 'T', tm: 'chain' },
    'Honda Accord Sport Hybrid': { code: 'LFC-H4', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Honda Civic Sedan LX': { code: 'R18', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Honda Civic Sedan Sport Hybrid': { code: 'LFC-H4', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Honda Civic Si': { code: 'L15CB', lay: 'I4', cyl: 4, l: 1.5, asp: 'T', tm: 'chain' },
    'Honda NSX': { code: 'C30A', lay: 'V6', cyl: 6, l: 3.0, asp: 'NA', tm: 'chain' },
    'Honda S2000': { code: 'F20C', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Hyundai Elantra N': { code: 'G4KH', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Hyundai IONIQ 5 Standard Range': { code: 'Single motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Hyundai IONIQ 5 Long Range RWD': { code: 'Single motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Hyundai IONIQ 5 Long Range AWD': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Hyundai IONIQ 5 N': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Kia EV6 GT': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Koenigsegg Jesko': { code: 'Twin-turbo V8', lay: 'V8', cyl: 8, l: 5.0, asp: 'TT', tm: 'chain' },
    'Lada 2101': { code: 'VAZ-2101', lay: 'I4', cyl: 4, l: 1.2, asp: 'NA', tm: 'chain' },
    'Lada 2107': { code: 'VAZ-2107', lay: 'I4', cyl: 4, l: 1.5, asp: 'NA', tm: 'chain' },
    'Lada Niva': { code: 'VAZ-21213', lay: 'I4', cyl: 4, l: 1.7, asp: 'NA', tm: 'chain' },
    'Lamborghini Aventador': { code: 'L539', lay: 'V12', cyl: 12, l: 6.5, asp: 'NA', tm: 'chain' },
    'Lamborghini Revuelto': { code: 'L545', lay: 'V12', cyl: 12, l: 6.5, asp: 'NA', tm: 'chain' },
    'Lexus IS 500 F SPORT Performance': { code: '2UR-GSE', lay: 'V8', cyl: 8, l: 5.0, asp: 'NA', tm: 'chain' },
    'Mazda CX-5 2.5 S': { code: 'PY-RPS', lay: 'I4', cyl: 4, l: 2.5, asp: 'NA', tm: 'chain' },
    'Mazda CX-5 2.5 Turbo': { code: 'PY-VPTS', lay: 'I4', cyl: 4, l: 2.5, asp: 'T', tm: 'chain' },
    'Mazda MX-5 Miata RF Club': { code: 'PE-VPR', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Mazda MX-5 Miata Sport': { code: 'PE-VPR', lay: 'I4', cyl: 4, l: 2.0, asp: 'NA', tm: 'chain' },
    'Mazda Mazda3 2.5 S': { code: 'PY-RPS', lay: 'I4', cyl: 4, l: 2.5, asp: 'NA', tm: 'chain' },
    'Mazda Mazda3 2.5 Turbo': { code: 'PY-VPTS', lay: 'I4', cyl: 4, l: 2.5, asp: 'T', tm: 'chain' },
    'Mazda RX-7 FD Veilside': { code: '13B-REW', lay: 'Rotary', cyl: 2, l: 1.3, asp: 'TT', tm: 'belt' },
    'McLaren 720S': { code: 'M840T', lay: 'V8', cyl: 8, l: 4.0, asp: 'TT', tm: 'chain' },
    'McLaren 750S': { code: 'M840T', lay: 'V8', cyl: 8, l: 4.0, asp: 'TT', tm: 'chain' },
    'Mercedes-AMG C 43': { code: 'M139', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Mercedes-AMG C 63 S E PERFORMANCE': { code: 'M139 + motor', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Mitsubishi 3000GT VR-4': { code: '6G72TT', lay: 'V6', cyl: 6, l: 3.0, asp: 'TT', tm: 'belt' },
    'Nissan 350Z': { code: 'VQ35DE', lay: 'V6', cyl: 6, l: 3.5, asp: 'NA', tm: 'chain' },
    'Nissan Ariya e-4ORCE': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Nissan GT-R NISMO': { code: 'VR38DETT', lay: 'V6', cyl: 6, l: 3.8, asp: 'TT', tm: 'chain' },
    'Nissan GT-R Premium': { code: 'VR38DETT', lay: 'V6', cyl: 6, l: 3.8, asp: 'TT', tm: 'chain' },
    'Nissan Silvia S15': { code: 'SR20DET', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Nissan Z NISMO': { code: 'VR30DDTT', lay: 'V6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'Nissan Z Performance': { code: 'VR30DDTT', lay: 'V6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'Pagani Huayra': { code: 'M158', lay: 'V12', cyl: 12, l: 6.0, asp: 'TT', tm: 'chain' },
    'Porsche 718 Boxster': { code: 'MA2.82', lay: 'H4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Porsche 718 Boxster GTS 4.0': { code: 'MA2.85', lay: 'H6', cyl: 6, l: 4.0, asp: 'NA', tm: 'chain' },
    'Porsche 718 Boxster S': { code: 'MA2.82', lay: 'H4', cyl: 4, l: 2.5, asp: 'T', tm: 'chain' },
    'Porsche 718 Cayman': { code: 'MA2.82', lay: 'H4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Porsche 718 Cayman GT4': { code: 'MA2.80', lay: 'H6', cyl: 6, l: 4.0, asp: 'NA', tm: 'chain' },
    'Porsche 718 Cayman GTS 4.0': { code: 'MA2.85', lay: 'H6', cyl: 6, l: 4.0, asp: 'NA', tm: 'chain' },
    'Porsche 718 Cayman S': { code: 'MA2.82', lay: 'H4', cyl: 4, l: 2.5, asp: 'T', tm: 'chain' },
    'Porsche 718 Spyder': { code: 'MA2.80', lay: 'H6', cyl: 6, l: 4.0, asp: 'NA', tm: 'chain' },
    'Porsche 911 Carrera S': { code: 'MA1.02', lay: 'H6', cyl: 6, l: 3.0, asp: 'TT', tm: 'chain' },
    'Porsche 911 Turbo S': { code: 'MA1.01', lay: 'H6', cyl: 6, l: 3.7, asp: 'TT', tm: 'chain' },
    'Porsche Taycan Turbo GT': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Rimac Nevera': { code: 'Quad motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Subaru BRZ': { code: 'FA24', lay: 'H4', cyl: 4, l: 2.4, asp: 'NA', tm: 'chain' },
    'Subaru WRX': { code: 'FA24F', lay: 'H4', cyl: 4, l: 2.4, asp: 'T', tm: 'chain' },
    'Tesla Model S Plaid': { code: 'Tri motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' },
    'Toyota Camry LE': { code: 'A25A-FKS', lay: 'I4', cyl: 4, l: 2.5, asp: 'NA', tm: 'chain' },
    'Toyota Camry XSE AWD': { code: 'A25A-FXS', lay: 'I4', cyl: 4, l: 2.5, asp: 'NA', tm: 'chain' },
    'Toyota Chaser JZX100': { code: '1JZ-GTE', lay: 'I6', cyl: 6, l: 2.5, asp: 'T', tm: 'belt' },
    'Toyota GR Corolla Core': { code: 'G16E-GTS', lay: 'I3', cyl: 3, l: 1.6, asp: 'T', tm: 'chain' },
    'Toyota GR Yaris': { code: 'G16E-GTS', lay: 'I3', cyl: 3, l: 1.6, asp: 'T', tm: 'chain' },
    'Toyota Land Cruiser': { code: 'T24A-FTS', lay: 'I4', cyl: 4, l: 2.4, asp: 'T', tm: 'chain' },
    'Toyota MR2 SW20': { code: '3S-GTE', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'belt' },
    'Volkswagen Golf GTI': { code: 'EA888', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'Volkswagen Golf R': { code: 'EA888', lay: 'I4', cyl: 4, l: 2.0, asp: 'T', tm: 'chain' },
    'BMW i4 M50': { code: 'Dual motor', lay: 'EV', cyl: 0, l: 0, asp: 'EV', tm: '' }
  });
  function engOf(cid) { try { return ENG[CARS[cid][0]] || null; } catch (e) { return null; } }

  /* ---------- icons (hand-drawn SVG, 48x48) ---------- */
  var IC = {
    block: '<rect x="6" y="14" width="36" height="22" rx="3"/><circle cx="14" cy="25" r="4"/><circle cx="24" cy="25" r="4"/><circle cx="34" cy="25" r="4"/><path d="M10 14v-4h28v4M12 36v4h24v-4"/>',
    crank: '<path d="M3 24h9M12 24v-8h6v8M18 24h4M22 24v8h6v-8M28 24h4M32 24v-8h6v8M38 24h7"/><circle cx="15" cy="31" r="4"/><circle cx="25" cy="16" r="4"/><circle cx="35" cy="31" r="4"/>',
    rods: '<circle cx="24" cy="36" r="8"/><circle cx="24" cy="36" r="3"/><circle cx="24" cy="9" r="4"/><path d="M21 12l-2 17M27 12l2 17"/>',
    pistons: '<rect x="12" y="6" width="24" height="17" rx="2"/><path d="M12 11h24M12 15h24M24 23v9"/><circle cx="24" cy="37" r="5"/>',
    rings: '<ellipse cx="24" cy="24" rx="17" ry="9"/><ellipse cx="24" cy="24" rx="11" ry="5"/><path d="M38 17l5-3"/>',
    head: '<rect x="5" y="16" width="38" height="16" rx="2"/><path d="M5 32l3 6h32l3-6M12 16v-6h8v6M28 16v-6h8v6"/><circle cx="14" cy="24" r="3"/><circle cx="24" cy="24" r="3"/><circle cx="34" cy="24" r="3"/>',
    gasket: '<rect x="5" y="14" width="38" height="20" rx="3"/><circle cx="14" cy="24" r="4"/><circle cx="24" cy="24" r="4"/><circle cx="34" cy="24" r="4"/><path d="M9 17h2M37 17h2M9 31h2M37 31h2"/>',
    cams: '<path d="M3 31h42"/><path d="M10 31c0-11 7-11 7-11s7 0 7 11M28 31c0-9 4-9 4-9s5 0 5 9"/>',
    valves: '<path d="M24 5v24"/><path d="M9 35c7-7 23-7 30 0z"/><path d="M20 12h8"/>',
    timing: '<circle cx="13" cy="24" r="8"/><circle cx="36" cy="24" r="6"/><path d="M13 16h23M13 32h23" stroke-dasharray="2 2"/><circle cx="13" cy="24" r="2"/>',
    oilpump: '<path d="M24 5c8 10 13 16 13 23a13 13 0 0 1-26 0c0-7 5-13 13-23z"/><path d="M17 30a7 7 0 0 0 7 7"/>',
    waterpump: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="3"/><path d="M24 21c0-8 6-8 6-8M27 24c8 0 8 6 8 6M24 27c0 8-6 8-6 8M21 24c-8 0-8-6-8-6"/>',
    fuelpump: '<rect x="12" y="7" width="24" height="31" rx="5"/><path d="M12 17h24M24 38v6M5 13h7M36 33h7"/><path d="M20 25l4 6 4-6z"/>',
    injectors: '<rect x="17" y="5" width="14" height="14" rx="2"/><path d="M20 19v12l4 9 4-9V19"/><path d="M11 36l-4 4M37 36l4 4M24 43v3"/>',
    intake: '<rect x="6" y="9" width="36" height="8" rx="3"/><path d="M12 17v12M20 17v12M28 17v12M36 17v12"/><path d="M8 29h32v6H8z"/>',
    airfilter: '<rect x="7" y="13" width="34" height="22" rx="3"/><path d="M13 13v22M19 13v22M25 13v22M31 13v22M36 13v22"/>',
    exhaust: '<path d="M3 28h9"/><rect x="12" y="17" width="23" height="16" rx="8"/><path d="M35 25h10M19 17v16M27 17v16"/>',
    turbo: '<circle cx="21" cy="27" r="14"/><circle cx="21" cy="27" r="4"/><path d="M21 13c10-3 19 7 13 15M35 14h8v7M21 23l3 4-3 4-3-4z"/>',
    battery: '<rect x="4" y="16" width="40" height="23" rx="3"/><path d="M11 16v-5h7v5M30 16v-5h7v5M12 28h8M33 24v8M29 28h8"/>',
    starter: '<rect x="4" y="18" width="24" height="15" rx="3"/><path d="M28 22h7M10 18v-5h9v5"/><circle cx="39" cy="25" r="6"/><path d="M39 17v3M39 30v3M31 25h2"/>',
    alternator: '<circle cx="22" cy="26" r="15"/><circle cx="22" cy="26" r="6"/><path d="M37 26h8M22 11V5M11 15l-4-4M12 36l-4 4"/>',
    plugs: '<rect x="18" y="3" width="12" height="8" rx="1"/><rect x="16" y="11" width="16" height="12" rx="1"/><path d="M19 23v11h10V23M24 34v8M19 42h10"/>',
    ecu: '<rect x="7" y="10" width="34" height="28" rx="3"/><rect x="16" y="18" width="16" height="12"/><path d="M12 10V5M20 10V5M28 10V5M36 10V5M12 38v5M20 38v5M28 38v5M36 38v5"/>',
    radiator: '<rect x="7" y="11" width="34" height="27" rx="2"/><path d="M13 11v27M19 11v27M25 11v27M31 11v27M36 11v27M7 17H3M41 32h4"/>',
    clutch: '<circle cx="24" cy="24" r="18"/><circle cx="24" cy="24" r="9"/><circle cx="24" cy="24" r="3"/><path d="M24 6v4M24 38v4M6 24h4M38 24h4"/>',
    gearbox: '<path d="M7 13h24l9 9v14H7z"/><circle cx="19" cy="26" r="6"/><circle cx="32" cy="27" r="4"/><path d="M3 22h4M40 28h5"/>',
    evbattery: '<rect x="4" y="14" width="40" height="24" rx="3"/><path d="M11 14v24M18 14v24M25 14v24M32 14v24M39 14v24M20 8h8"/>',
    motor: '<circle cx="24" cy="24" r="17"/><circle cx="24" cy="24" r="6"/><path d="M24 7v11M24 30v11M7 24h11M30 24h11M12 12l7 7M29 29l7 7"/>',
    inverter: '<rect x="5" y="12" width="38" height="24" rx="3"/><path d="M10 24c3-7 6-7 9 0s6 7 9 0 5-5 8-3"/>',
    charger: '<rect x="13" y="11" width="22" height="22" rx="3"/><path d="M19 11V5M29 11V5M24 33v9M22 18h5l-3 6h5"/>',
    gears: '<circle cx="18" cy="26" r="11"/><circle cx="36" cy="20" r="7"/><circle cx="18" cy="26" r="3"/><path d="M18 13v3M18 36v3M5 26h3M31 26h3M30 20h2M40 20h3"/>'
  };
  function icon(k) {
    return '<svg viewBox="0 0 48 48" width="44" height="44" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[k] || IC.block) + '</svg>';
  }

  /* ---------- part list per car ---------- */
  var SYS = {
    eng: ['Engine internals', 'داخل الماتور'], cool: ['Cooling', 'التبريد'], fuel: ['Fuel and air', 'الوقود والهواء'],
    elec: ['Electrical and ignition', 'الكهربا والإشعال'], drv: ['Drivetrain', 'الدفع والجير'],
    bat: ['Battery and charging', 'البطارية والشحن'], mot: ['Motor and power', 'الموتور والقدرة']
  };
  function partsFor(cid) {
    var e = engOf(cid);
    if (!e) return null;
    var P = [];
    // k, icon, system, en, ar, price fraction of car value, min price, wear per race, mode (start|power), power weight
    function add(k, ic, sys, en, ar, fr, mn, rate, mode, w) { P.push({ k: k, ic: ic, sys: sys, en: en, ar: ar, fr: fr, mn: mn, rate: rate, mode: mode, w: w }); }
    if (e.lay === 'EV') {
      add('batt', 'evbattery', 'bat', 'Traction battery pack', 'بطارية الجر (الباك)', .25, 3000, .5, 'start', .15);
      add('b12', 'battery', 'bat', '12V battery', 'بطارية 12 فولت', .002, 30, 2, 'start', .01);
      add('chrg', 'charger', 'bat', 'Onboard charger', 'الشاحن الداخلي', .02, 200, .8, 'power', .03);
      add('mot', 'motor', 'mot', 'Drive motor', 'موتور الدفع', .1, 1500, .6, 'start', .12);
      add('invt', 'inverter', 'mot', 'Inverter', 'الإنفرتر', .06, 800, .7, 'start', .08);
      add('red', 'gears', 'mot', 'Reduction gear', 'جير التخفيض', .04, 500, .5, 'power', .04);
      add('cpmp', 'waterpump', 'cool', 'Coolant pump', 'طلمبة التبريد', .008, 60, 1.2, 'power', .04);
      add('ecu', 'ecu', 'elec', 'Control unit (BMS)', 'وحدة التحكم (BMS)', .03, 150, .3, 'start', .02);
      return P;
    }
    var n = e.cyl, tt = e.asp === 'TT', tb = e.asp === 'T' || tt || e.asp === 'QT';
    var belt = e.tm === 'belt';
    add('block', 'block', 'eng', 'Engine block ' + e.code, 'بلوك الماتور ' + e.code, .12, 150, .25, 'start', .02);
    add('crank', 'crank', 'eng', 'Crankshaft', 'الكرنك', .06, 80, .4, 'start', .02);
    add('rods', 'rods', 'eng', 'Connecting rods x' + n, 'ذراع التوصيل (البيل) ×' + n, .04, 60, .5, 'start', .02);
    add('pist', 'pistons', 'eng', 'Pistons x' + n, 'بساتم ×' + n, .04, 60, .7, 'start', .02);
    add('ring', 'rings', 'eng', 'Piston rings', 'شنابر البساتم', .01, 15, 1.5, 'power', .05);
    add('head', 'head', 'eng', 'Cylinder head', 'رأس السلندر (الوش)', .08, 100, .5, 'start', .02);
    add('gask', 'gasket', 'eng', 'Head gasket', 'جوان الوش', .008, 10, 1.5, 'power', .05);
    add('cams', 'cams', 'eng', 'Camshafts', 'عمود الكامات', .04, 50, .8, 'power', .04);
    add('valv', 'valves', 'eng', 'Valves x' + (n * 4 > 24 ? n * 2 : n * 4), 'سوبابات', .03, 40, .9, 'power', .04);
    add('timg', 'timing', 'eng', belt ? 'Timing belt' : 'Timing chain', belt ? 'سير التايمن' : 'جنزير التايمن', .015, 25, belt ? 1.5 : .6, 'start', .03);
    add('oilp', 'oilpump', 'eng', 'Oil pump', 'طلمبة الزيت', .01, 20, .8, 'start', .02);
    add('wpmp', 'waterpump', 'cool', 'Water pump', 'طلمبة الميه', .008, 15, 1.3, 'start', .03);
    add('rad', 'radiator', 'cool', 'Radiator', 'الردياتير', .01, 40, 1, 'power', .04);
    add('fpmp', 'fuelpump', 'fuel', 'Fuel pump', 'طلمبة البنزين', .01, 25, 1.2, 'start', .02);
    add('inj', 'injectors', 'fuel', 'Fuel injectors x' + n, 'بشبورات البنزين ×' + n, .02, 40, 1.2, 'power', .04);
    add('intk', 'intake', 'fuel', 'Intake manifold', 'مانيفولد الشفط', .02, 40, .5, 'power', .02);
    add('air', 'airfilter', 'fuel', 'Air filter', 'فلتر الهوا', .002, 5, 6, 'power', .02);
    add('exh', 'exhaust', 'fuel', 'Exhaust system', 'الشكمان', .03, 50, 1, 'power', .03);
    if (tb) add('turb', 'turbo', 'fuel', tt ? 'Twin turbochargers' : 'Turbocharger', tt ? 'تيربو مزدوج' : 'التيربو', tt ? .1 : .06, tt ? 700 : 400, 2.5, 'power', tt ? .12 : .1);
    add('batt', 'battery', 'elec', 'Battery', 'البطارية', .004, 40, 2.5, 'start', .01);
    add('strt', 'starter', 'elec', 'Starter motor', 'المارش', .008, 40, 1.2, 'start', .01);
    add('alt', 'alternator', 'elec', 'Alternator', 'الدينامو', .01, 40, 1.2, 'start', .01);
    add('plug', 'plugs', 'elec', 'Spark plugs x' + n, 'بوجيهات ×' + n, .003, 10, 4, 'power', .04);
    add('ecu', 'ecu', 'elec', 'Engine ECU', 'كمبيوتر الماتور', .03, 80, .3, 'start', .02);
    add('clth', 'clutch', 'drv', 'Clutch and flywheel', 'الدبرياج والفلايويل', .02, 60, 4, 'power', .03);
    add('gbx', 'gearbox', 'drv', 'Gearbox', 'علبة التروس (الجير)', .1, 200, .6, 'start', .02);
    return P;
  }

  /* ---------- state on the car ---------- */
  function ensure(o) {
    var P = partsFor(o.cid);
    if (!P) return null;
    if (!o.pp || typeof o.pp !== 'object') {
      o.pp = {};
      var base = o.w ? o.w[0] : 100;
      P.forEach(function (p) { o.pp[p.k] = clamp(Math.round(base + rr(-10, 6)), 25, 100); });
    }
    P.forEach(function (p) { if (typeof o.pp[p.k] !== 'number') o.pp[p.k] = 100; });
    return P;
  }
  function owned(o) { try { return o && S.own.indexOf(o) >= 0; } catch (e) { return false; } }
  function blockers(o) {
    var P = owned(o) ? ensure(o) : null, out = [];
    if (!P) return out;
    P.forEach(function (p) { if (p.mode === 'start' && o.pp[p.k] <= 0) out.push(p); });
    return out;
  }
  function factor(o) {
    if (!owned(o)) return 1;
    var P = ensure(o);
    if (!P) return 1;
    var pen = 0;
    P.forEach(function (p) { pen += p.w * Math.pow(1 - o.pp[p.k] / 100, 1.3); });
    return clamp(1 - pen, .35, 1);
  }
  function pName(p) { return isAr() ? p.ar : p.en; }
  // Approximate global average prices (USD, new part only, no labor) for a mainstream 4-cylinder car, from public
  // repair-cost and parts-catalog ranges (RepairPal, AutoZone, CarParts.com, Sachs, ECS Tuning, Recurrent, BloombergNEF).
  // They are scaled by car class (value) and by cylinder count for parts sold as a set. Game estimates, not quotes.
  var BASE = { block: 1200, crank: 450, rods: 300, pist: 350, ring: 90, head: 1100, gask: 120, cams: 350, valv: 250, timg: 250, oilp: 200, wpmp: 170, rad: 450, fpmp: 450, inj: 400, intk: 500, air: 35, exh: 700, turb: 1500, batt: 180, strt: 400, alt: 500, plug: 60, ecu: 1000, clth: 700, gbx: 2500 };
  var BASE_EV = { batt: 14000, b12: 180, chrg: 2000, mot: 3500, invt: 1500, red: 1500, cpmp: 250, ecu: 1000 };
  var PER_CYL = { rods: 1, pist: 1, ring: 1, valv: 1, inj: 1, plug: 1 };
  function price(o, p) {
    var e = engOf(o.cid), v = CARS[o.cid][5], c;
    if (e && e.lay === 'EV') c = BASE_EV[p.k] || 300;
    else {
      c = BASE[p.k] || 300;
      if (p.k === 'timg' && e.tm === 'chain') c = 450;
      if (PER_CYL[p.k]) c *= e.cyl / 4;
      if (p.k === 'turb' && e.asp === 'TT') c *= 1.6;
      if (p.k === 'turb' && e.asp === 'QT') c *= 2.6;
      c *= clamp(Math.pow(v / 20000, .45), .55, 5);
    }
    try { if (has('mechanic')) c *= .75; } catch (x) { }
    return c >= 500 ? Math.round(c / 10) * 10 : Math.max(1, Math.round(c / 5) * 5);
  }
  function status(c) {
    if (c <= 0) return ['bad', T('BROKEN', 'باظت')];
    if (c < 15) return ['bad', T('Critical', 'على وشك الموت')];
    if (c < 40) return ['warn', T('Worn', 'مهلكة')];
    return ['ok', T('Good', 'سليمة')];
  }

  /* ---------- UI ---------- */
  function css() {
    if (document.getElementById('pmCss')) return;
    var s = document.createElement('style');
    s.id = 'pmCss';
    s.textContent = '.pmTabs{display:flex;gap:8px;margin-bottom:10px}.pmTabs button.on{outline:2px solid var(--accent,#ff7a2e)}' +
      '.pmCars{display:flex;gap:6px;flex-wrap:wrap;margin:6px 0}.pmCars button.on{outline:2px solid var(--accent,#ff7a2e)}' +
      '.pmSys{margin:12px 0 4px;font-weight:700;opacity:.8;font-size:12px;letter-spacing:.04em;text-transform:uppercase}' +
      '.pmPart{display:flex;gap:10px;align-items:center;padding:8px 0;border-top:1px solid rgba(255,255,255,.08)}' +
      '.pmIc{flex:0 0 46px;height:46px;display:flex;align-items:center;justify-content:center;border-radius:10px;background:rgba(255,255,255,.06);color:#ffb067}' +
      '.pmMain{flex:1;min-width:0}.pmName{font-weight:700;font-size:13px}' +
      '.pmBar{height:6px;border-radius:4px;background:rgba(255,255,255,.1);margin:4px 0;overflow:hidden}.pmBar i{display:block;height:100%}' +
      '.pmBtns{display:flex;flex-direction:column;gap:4px}.pmBtns button{font-size:11px;padding:5px 8px;white-space:nowrap}' +
      '.pmOk{color:var(--good,#3ddc84)}.pmWarnT{color:#ffb454}.pmBad{color:var(--bad,#ff5470)}' +
      '.pmWarn{border:1px solid var(--bad,#ff5470);border-radius:10px;padding:10px;margin:8px 0;color:var(--bad,#ff5470)}' +
      '.pmSum{display:flex;gap:14px;flex-wrap:wrap;margin:6px 0}';
    document.head.appendChild(s);
  }
  function barColor(c) { return c < 15 ? '#ff5470' : c < 40 ? '#ffb454' : '#3ddc84'; }
  function tabsHtml() {
    return '<div class="pmTabs"><button class="' + (PM.view === 'cars' ? 'on' : '') + '" onclick="PM.go(\'cars\')">' + esc(T('Cars', 'عربيات')) + '</button>' +
      '<button class="' + (PM.view === 'parts' ? 'on' : '') + '" onclick="PM.go(\'parts\')">🔧 ' + esc(T('Spare parts', 'قطع غيار')) + '</button></div>';
  }
  function partsView() {
    if (!S.own.length) return '<div class="card">' + esc(T('You own no cars yet. Buy one first, then buy its parts here.', 'مفيش عندك عربيات. اشتري عربية الأول وبعدين اشتري قطعها من هنا.')) + '</div>';
    var o = S.own.filter(function (x) { return x.id === PM.car; })[0] || S.own.filter(function (x) { return x.id === S.sel; })[0] || S.own[0];
    PM.car = o.id;
    var h = '<div class="card"><div class="eyebrow">' + esc(T('Pick a car', 'اختار عربية')) + '</div><div class="pmCars">' +
      S.own.map(function (x) { return '<button class="' + (x.id === o.id ? 'on' : '') + '" onclick="PM.sel(' + x.id + ')">' + esc(CARS[x.cid][0]) + '</button>'; }).join('') + '</div>';
    var P = ensure(o), e = engOf(o.cid);
    if (!P) {
      return h + '<p class="mut">' + esc(T('Parts for this car are coming soon. The first batch covers 20 popular cars.', 'قطع غيار العربية دي جاية قريب. أول دفعة بتغطي 20 عربية مشهورة.')) + '</p></div>';
    }
    var b = blockers(o), f = Math.round(factor(o) * 100);
    var eng = e.lay === 'EV' ? T('Electric: dual motor, battery pack', 'كهربا: موتورين وبطارية') :
      e.code + ' · ' + e.lay + ' · ' + e.l.toFixed(1) + 'L · ' + (e.asp === 'NA' ? T('naturally aspirated', 'من غير تيربو') : e.asp === 'QT' ? T('quad turbo', 'تيربو رباعي') : e.asp === 'TT' ? T('twin turbo', 'تيربو مزدوج') : T('turbo', 'تيربو')) + ' · ' + (e.tm === 'belt' ? T('timing belt', 'سير تايمن') : T('timing chain', 'جنزير تايمن'));
    h += '<h2 dir="ltr">' + esc(CARS[o.cid][0]) + '</h2><div class="mut" dir="ltr">' + esc(eng) + '</div>' +
      '<div class="mut" style="font-size:11px">' + esc(T('Engine specs are approximate game data, not an official catalog.', 'مواصفات الماتور تقريبية للعبة، مش كتالوج رسمي.')) + '</div>' +
      '<div class="pmSum"><span>' + esc(T('Power from parts', 'القوة من القطع')) + ': <b class="' + (f >= 80 ? 'pmOk' : f >= 55 ? 'pmWarnT' : 'pmBad') + '">' + f + '%</b></span>' +
      '<span>' + esc(T('Start', 'التشغيل')) + ': <b class="' + (b.length ? 'pmBad' : 'pmOk') + '">' + (b.length ? esc(T('Will not start', 'مش بتدور')) : esc(T('OK', 'تمام'))) + '</b></span></div>';
    if (b.length) h += '<div class="pmWarn">⚠ ' + esc(T('The car will not start. Replace: ', 'العربية مش هتدور. بدّل: ')) + esc(b.map(pName).join(isAr() ? '، ' : ', ')) + '</div>';
    var last = '';
    P.forEach(function (p) {
      if (p.sys !== last) { last = p.sys; h += '<div class="pmSys">' + esc(SYS[p.sys][isAr() ? 1 : 0]) + '</div>'; }
      var c = Math.round(o.pp[p.k]), st = status(c), pr = price(o, p), up = Math.round(pr * .45);
      h += '<div class="pmPart"><div class="pmIc">' + icon(p.ic) + '</div><div class="pmMain"><div class="pmName">' + esc(pName(p)) + '</div>' +
        '<div class="pmBar"><i style="width:' + c + '%;background:' + barColor(c) + '"></i></div>' +
        '<div class="mut" style="font-size:11px">' + c + '% · <span class="' + (st[0] === 'ok' ? 'pmOk' : st[0] === 'warn' ? 'pmWarnT' : 'pmBad') + '">' + esc(st[1]) + '</span>' +
        (p.mode === 'start' ? ' · ' + esc(T('needed to start', 'لازم عشان تدور')) : '') + '</div></div>' +
        '<div class="pmBtns"><button class="pri" onclick="PM.buy(' + o.id + ',\'' + p.k + '\',0)" ' + (c >= 100 ? 'disabled' : '') + '>' + esc(T('New', 'جديدة')) + ' ' + money(pr) + '</button>' +
        '<button onclick="PM.buy(' + o.id + ',\'' + p.k + '\',1)" ' + (c >= 55 ? 'disabled' : '') + '>' + esc(T('Used 55%', 'مستعملة 55%')) + ' ' + money(up) + '</button></div></div>';
    });
    return h + '</div>';
  }
  PM.go = function (v) { PM.view = v; render(); };
  PM.sel = function (id) { PM.car = id; render(); };
  PM.buy = function (id, k, used) {
    var o = S.own.filter(function (x) { return x.id === id; })[0];
    if (!o) return;
    var P = ensure(o), p = P && P.filter(function (x) { return x.k === k; })[0];
    if (!p) return;
    var c = Math.round(price(o, p) * (used ? .45 : 1));
    if (S.usd < c) return toast(T('Not enough money', 'الفلوس مش كفاية'));
    S.usd -= c;
    o.pp[k] = used ? Math.max(o.pp[k], 55) : 100;
    toast(T('Installed: ', 'اتركبت: ') + pName(p));
    render();
  };

  /* ---------- wear after a race ---------- */
  function wearAfter(o) {
    var P = ensure(o);
    if (!P) return [];
    var broke = [], mech = false;
    try { mech = has('mechanic'); } catch (e) { }
    var stress = 1 + (100 - (o.w ? o.w[0] : 100)) / 125;
    P.forEach(function (p) {
      var d = p.rate * rr(.5, 1.5) * stress * (mech ? .8 : 1), fl = Math.floor(d);
      d = fl + (Math.random() < d - fl ? 1 : 0);
      var before = o.pp[p.k];
      o.pp[p.k] = Math.max(0, before - d);
      if (before > 0 && o.pp[p.k] <= 0) broke.push(p);
    });
    return broke;
  }

  /* ---------- hooks ---------- */
  function hook() {
    css();
    if (typeof vMarket === 'function' && !vMarket.__pm) {
      var ovm = vMarket;
      var nvm = function () { return tabsHtml() + (PM.view === 'parts' ? partsView() : ovm.apply(this, arguments)); };
      nvm.__pm = 1; vMarket = nvm;
    }
    if (typeof vRace === 'function' && !vRace.__pm) {
      var ovr = vRace;
      var nvr = function () {
        var html = ovr.apply(this, arguments);
        try {
          var o = cur(), b = o ? blockers(o) : [];
          if (b.length && typeof html === 'string') {
            var i = html.indexOf('<div class="card">');
            if (i >= 0) {
              var w = '<div class="pmWarn">⚠ ' + esc(T('The car will not start. Replace: ', 'العربية مش هتدور. بدّل: ')) + esc(b.map(pName).join(isAr() ? '، ' : ', ')) + ' <button onclick="PM.view=\'parts\';S.tab=\'market\';render()">' + esc(T('Open spare parts', 'افتح قطع الغيار')) + '</button></div>';
              var j = i + '<div class="card">'.length;
              html = html.slice(0, j) + w + html.slice(j);
            }
          }
        } catch (e) { }
        return html;
      };
      nvr.__pm = 1; vRace = nvr;
    }
    if (typeof race === 'function' && !race.__pm) {
      var orace = race;
      var nrace = function () {
        try {
          var o = cur();
          if (o && !(typeof racing !== 'undefined' && racing)) {
            var b = blockers(o);
            if (b.length) {
              toast(T('The car will not start. Replace: ', 'العربية مش بتدور. بدّل: ') + b.map(pName).join(isAr() ? '، ' : ', '));
              return;
            }
          }
        } catch (e) { }
        return orace.apply(this, arguments);
      };
      nrace.__pm = 1; race = nrace;
    }
    if (typeof resolve === 'function' && !resolve.__pm) {
      var ores = resolve;
      var nres = function (token, o) {
        var was = false; try { was = resolved; } catch (e) { }
        var out = ores.apply(this, arguments);
        try {
          if (!was && resolved && o && owned(o) && pTotal !== -1) {
            var broke = wearAfter(o);
            try { save(); } catch (e) { }
            var el = document.getElementById('res');
            if (el && broke.length) el.insertAdjacentHTML('beforeend', '<div class="pmWarn">🔧 ' + esc(T('Broke during the race: ', 'باظت في السباق: ')) + esc(broke.map(pName).join(isAr() ? '، ' : ', ')) + '</div>');
          }
        } catch (e) { }
        return out;
      };
      nres.__pm = 1; resolve = nres;
    }
    if (typeof hpOf === 'function' && !hpOf.__pm) {
      var ohp = hpOf;
      var nhp = function (o) {
        var b = ohp(o);
        try { return Math.round(b * factor(o)); } catch (e) { return b; }
      };
      nhp.__pm = 1; hpOf = nhp;
    }
    try { render(); } catch (e) { }
  }
  PM.partsFor = partsFor; PM.ensure = ensure; PM.blockers = blockers; PM.factor = factor; PM.wearAfter = wearAfter; PM.engOf = engOf; PM.price = price;
  hook();
})();
