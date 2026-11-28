/* Garage Empire race scene v1 (Nov 28, 2026)
   Night drag strip drawn on a canvas, engine sound from the RPM, and a time slip after every run.
   Loads after the main game script. It only reads the race state that already exists
   (pRun, rTotal, greenAt, launched, shifts, pTotal) and wraps the race functions,
   so race logic, prizes, wear and the economy stay exactly as they were. */
(function () {
  'use strict';
  var W = window;
  var RS = (W.RS = W.RS || {});
  var SOUND_KEY = 'ge-race-sound';
  var BEST_KEY = 'ge-race-bests';
  var CURVE = 1.66;          // distance curve exponent, matches the 60 ft split below
  var TRAP_KMH = 2390;       // trap speed estimate: km/h at the finish line = 2390 / ET

  function isAr() { try { return S.lang === 'ar'; } catch (e) { return false; } }
  function T(en, ar) { return isAr() ? ar : en; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---------- race state access (the game's own variables) ---------- */
  function st() {
    try {
      return {
        S: S, CARS: CARS, R: R, pRun: pRun, rTotal: rTotal, rReactMs: rReactMs,
        greenAt: greenAt, launched: launched, gear: gear, GEARS: GEARS,
        shifts: shifts, pTotal: pTotal, racing: racing
      };
    } catch (e) { return null; }
  }
  function deltaSum(shifts) {
    var d = 0; for (var i = 0; i < shifts.length; i++) d += shifts[i].delta; return d;
  }
  function carOf() { try { return cur(); } catch (e) { return null; } }
  function carName(cid) { try { return CARS[cid][0] + ' ' + CARS[cid][1]; } catch (e) { return ''; } }
  function shapeKey(cid) {
    var s = 'sedan';
    try { s = shapeOf(cid) || 'sedan'; } catch (e) { }
    if (s === 'hatch') return 'hatch';
    if (s === 'suv' || s === 'ev' || s === 'truck') return 'suv';
    if (s === 'sedan') return 'sedan';
    return 'sport';
  }

  /* ---------- styles ---------- */
  function css() {
    if (document.getElementById('rsCss')) return;
    var el = document.createElement('style');
    el.id = 'rsCss';
    el.textContent = [
      '.rsStage{position:relative;width:100%;height:208px;margin:8px 0 4px;border-radius:10px;overflow:hidden;',
      'background:#04060d;border:1px solid var(--line);box-shadow:inset 0 0 46px #000,0 0 0 1px #19e3ff14}',
      '.rsStage canvas{display:block;width:100%;height:100%;touch-action:manipulation}',
      '.rsHud{position:absolute;top:7px;left:9px;right:9px;display:flex;justify-content:space-between;gap:8px;',
      'font:600 11px/1.2 ui-monospace,Menlo,Consolas,monospace;color:#d7ecff;letter-spacing:.6px;',
      'text-shadow:0 0 10px #19e3ff88;pointer-events:none;direction:ltr}',
      '.rsHud b{color:#19e3ff;font-weight:700}',
      '.rsMute{position:absolute;bottom:6px;right:6px;width:30px;height:30px;border-radius:50%;',
      'border:1px solid #ffffff22;background:#00000099;color:#fff;font-size:13px;line-height:1;padding:0;cursor:pointer}',
      '.rsMute:active{transform:scale(.94)}',
      '.rsLane{display:none!important}',
      '.rsSlip{direction:ltr;margin-top:9px;border:1px solid #2a3a4d;border-radius:8px;padding:9px 11px;',
      'background:linear-gradient(180deg,#0b1420,#070a11);font-family:ui-monospace,Menlo,Consolas,monospace;',
      'font-size:12px;color:#d8e6f5;animation:rsIn .35s ease-out both}',
      '@keyframes rsIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}',
      '.rsSlip h4{margin:0 0 7px;font-size:10px;letter-spacing:2.4px;color:#19e3ff;font-weight:700}',
      '.rsSlip table{width:100%;border-collapse:collapse}',
      '.rsSlip td{padding:3px 0;border-bottom:1px dashed #ffffff12}',
      '.rsSlip td:last-child{text-align:right;color:#fff;white-space:nowrap}',
      '.rsSlip .pb{margin-top:7px;color:#ffd166;font-size:11px}',
      '.rsSlip .pb.new{color:#4cc77d}',
      '@media (max-width:360px){.rsStage{height:186px}}'
    ].join('');
    document.head.appendChild(el);
  }

  /* ---------- stage markup ---------- */
  function stageHtml() {
    return '<div class="rsStage" id="rsStage"><canvas id="rsCanvas"></canvas>' +
      '<div class="rsHud"><span><b id="rsSpd">0</b> km/h</span><span><b id="rsDist">0</b> / 400 m</span></div>' +
      '<button class="rsMute" id="rsMute" type="button" aria-label="sound">' + (RS.muted ? '🔇' : '🔊') + '</button></div>';
  }

  function wireMute(mute) {
    if (mute.__rs) return;
    mute.__rs = 1;
    mute.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      setMuted(!RS.muted);
    });
  }

  function injectStage() {
    var all = document.querySelectorAll('.lane');
    for (var a = 0; a < all.length; a++) all[a].classList.add('rsLane');
    if (document.getElementById('rsStage')) {
      var m0 = document.getElementById('rsMute');
      if (m0 && !m0.__rs) wireMute(m0);
      return;
    }
    var lanes = document.querySelectorAll('.lane');
    if (lanes.length) {
      lanes[0].insertAdjacentHTML('beforebegin', stageHtml());
      for (var i = 0; i < lanes.length; i++) lanes[i].classList.add('rsLane');
    }
    var mute = document.getElementById('rsMute');
    if (mute) wireMute(mute);
  }

  /* ---------- sound ---------- */
  function setMuted(m) {
    RS.muted = !!m;
    try { localStorage.setItem(SOUND_KEY, RS.muted ? '0' : '1'); } catch (e) { }
    var b = document.getElementById('rsMute');
    if (b) b.textContent = RS.muted ? '🔇' : '🔊';
    if (RS.master && RS.ac) RS.master.gain.setTargetAtTime(RS.muted ? 0 : 1, RS.ac.currentTime, 0.05);
  }
  try { RS.muted = localStorage.getItem(SOUND_KEY) === '0'; } catch (e) { RS.muted = false; }

  function audioInit() {
    if (RS.ac) return;
    var AC = W.AudioContext || W.webkitAudioContext;
    if (!AC) return;
    try {
      var ac = new AC();
      RS.ac = ac;
      var master = ac.createGain(); master.gain.value = RS.muted ? 0 : 1; master.connect(ac.destination); RS.master = master;

      var eng = ac.createGain(); eng.gain.value = 0; eng.connect(master); RS.eng = eng;
      var filt = ac.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 900; filt.Q.value = 5;
      filt.connect(eng);
      var o1 = ac.createOscillator(); o1.type = 'sawtooth'; o1.frequency.value = 55;
      var o2 = ac.createOscillator(); o2.type = 'square'; o2.frequency.value = 82;
      var g2 = ac.createGain(); g2.gain.value = 0.22;
      o1.connect(filt); o2.connect(g2); g2.connect(filt); o1.start(); o2.start();
      RS.o1 = o1; RS.o2 = o2; RS.filt = filt;

      var eng2 = ac.createGain(); eng2.gain.value = 0; eng2.connect(master); RS.eng2 = eng2;
      var f2 = ac.createBiquadFilter(); f2.type = 'lowpass'; f2.frequency.value = 700; f2.connect(eng2);
      var o3 = ac.createOscillator(); o3.type = 'sawtooth'; o3.frequency.value = 48; o3.connect(f2); o3.start();
      RS.o3 = o3;

      var len = Math.floor(ac.sampleRate * 1.2);
      var buf = ac.createBuffer(1, len, ac.sampleRate);
      var d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
      RS.noise = buf;
    } catch (e) { RS.ac = null; }
  }
  function burst(dur, freq, gain, type) {
    if (!RS.ac || RS.muted) return;
    try {
      var ac = RS.ac, src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
      src.buffer = RS.noise; bp.type = type || 'bandpass'; bp.frequency.value = freq; bp.Q.value = 1.1;
      g.gain.setValueAtTime(gain, ac.currentTime);
      g.gain.exponentialRampToValueAtTime(0.0001, ac.currentTime + dur);
      src.connect(bp); bp.connect(g); g.connect(RS.master); src.start(); src.stop(ac.currentTime + dur + 0.02);
    } catch (e) { }
  }
  function chime() {
    if (!RS.ac || RS.muted) return;
    try {
      var ac = RS.ac;
      [660, 880].forEach(function (f, i) {
        var o = ac.createOscillator(), g = ac.createGain();
        o.type = 'sine'; o.frequency.value = f;
        var t0 = ac.currentTime + i * 0.11;
        g.gain.setValueAtTime(0.0001, t0);
        g.gain.exponentialRampToValueAtTime(0.16, t0 + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
        o.connect(g); g.connect(RS.master); o.start(t0); o.stop(t0 + 0.25);
      });
    } catch (e) { }
  }
  function engineTo(rpmP, on, rivalP, rivalOn) {
    if (!RS.ac || RS.muted) return;
    var t = RS.ac.currentTime;
    var f = 42 + clamp(rpmP, 0, 1) * 158;
    try {
      RS.o1.frequency.setTargetAtTime(f, t, 0.035);
      RS.o2.frequency.setTargetAtTime(f * 1.502, t, 0.035);
      RS.filt.frequency.setTargetAtTime(520 + rpmP * 1500, t, 0.05);
      RS.eng.gain.setTargetAtTime(on ? 0.2 : 0, t, 0.09);
      RS.o3.frequency.setTargetAtTime(38 + clamp(rivalP, 0, 1) * 120, t, 0.05);
      RS.eng2.gain.setTargetAtTime(rivalOn ? 0.09 : 0, t, 0.12);
    } catch (e) { }
  }

  /* ---------- canvas ---------- */
  function sizeCanvas() {
    var c = document.getElementById('rsCanvas');
    if (!c) return null;
    var r = c.getBoundingClientRect();
    var dpr = Math.min(2, W.devicePixelRatio || 1);
    var w = Math.max(240, Math.round(r.width)), h = Math.max(120, Math.round(r.height));
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr);
    RS.dpr = dpr; RS.w = w; RS.h = h;
    RS.ctx = c.getContext('2d');
    if (RS.ctx) RS.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return RS.ctx;
  }

  function reset() {
    RS.phase = 'idle';
    RS.launchT = 0; RS.pPos = 0; RS.rPos = 0; RS.pSpd = 0; RS.rSpd = 0;
    RS.cam = -8; RS.zoom = RS.w ? RS.w / 46 : 7;
    RS.parts = []; RS.flash = 0; RS.shake = 0; RS.etP = 0; RS.rpmP = 0.12;
    RS.wheel = 0; RS.finished = 0; RS.flame = 0;
  }

  function begin() {
    css();
    var c = document.getElementById('rsCanvas');
    if (!c) return;
    sizeCanvas();
    reset();
    RS.staticMode = false;
    audioInit();
    if (RS.ac && RS.ac.state === 'suspended') { try { RS.ac.resume(); } catch (e) { } }
    RS.running = true;
    RS.idleN = 0;
    if (!RS.raf) RS.raf = requestAnimationFrame(frame);
  }

  function stop() {
    RS.running = false;
    if (RS.raf) { cancelAnimationFrame(RS.raf); RS.raf = 0; }
    engineTo(0, false, 0, false);
  }

  /* ---------- helpers for the drawing ---------- */
  function posAt(t, et) {
    if (!(et > 0) || t <= 0) return 0;
    var u = Math.min(1, t / et);
    return 400 * Math.pow(u, CURVE);
  }
  function spdAt(t, et) {
    if (!(et > 0) || t <= 0) return 0;
    var u = Math.min(1, t / et);
    return (400 * CURVE / et) * Math.pow(Math.max(u, 0.0008), CURVE - 1);
  }
  function seed(n) { var x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

  /* ---------- the scene ---------- */
  function frame(now) {
    try { drawFrame(now); } catch (e) { RS.err = String(e && e.stack || e); if (!RS.errLogged) { RS.errLogged = 1; try { console.warn('race scene draw failed', e); } catch (e2) { } } }
  }

  function drawFrame(now) {
    var s = st();
    var c = document.getElementById('rsCanvas');
    if (!s || !c || !RS.ctx) { RS.raf = 0; RS.running = false; return; }
    var ctx = RS.ctx, w = RS.w, h = RS.h;
    var laneFar = h * 0.47, laneNear = h * 0.73;
    var roadTop = h * 0.30, roadBot = h * 0.94;

    var green = s.greenAt ? (now - s.greenAt) / 1000 : -1;
    var etP = Math.max(1, s.pRun + deltaSum(s.shifts));
    if (RS.etP <= 0) RS.etP = etP;
    RS.etP = lerp(RS.etP, etP, 0.12);
    var etR = Math.max(1, s.rTotal - s.rReactMs / 1000);

    var tP = RS.launchT ? (now - RS.launchT) / 1000 : -1;
    var tR = green > 0 ? green - s.rReactMs / 1000 : -1;

    if (!RS.staticMode) {
      RS.pPos = tP > 0 ? posAt(tP, RS.etP) : 0;
      RS.rPos = tR > 0 ? posAt(tR, etR) : 0;
      RS.pSpd = tP > 0 ? spdAt(tP, RS.etP) : 0;
      RS.rSpd = tR > 0 ? spdAt(tR, etR) : 0;
    }

    /* camera: follow the leader, pull back when the gap opens */
    var leader = Math.max(RS.pPos, RS.rPos);
    var gap = Math.abs(RS.pPos - RS.rPos);
    var need = clamp(46 + gap * 1.15, 46, 170);
    var wantZoom = w / need;
    var wantCam = clamp(leader - need * 0.62, -10, 400 - need * 0.30);
    RS.zoom = lerp(RS.zoom, wantZoom, 0.08);
    RS.cam = lerp(RS.cam, wantCam, 0.12);
    var z = RS.zoom, cam = RS.cam;
    var sx = function (m) { return (m - cam) * z; };

    /* wheel spin */
    RS.wheel += (RS.pSpd / 0.34) * 0.016;

    /* hud */
    var spdEl = document.getElementById('rsSpd'), dstEl = document.getElementById('rsDist');
    if (spdEl) spdEl.textContent = Math.round(RS.pSpd * 3.6);
    if (dstEl) dstEl.textContent = Math.round(Math.min(400, RS.pPos));

    ctx.save();
    ctx.direction = 'ltr';
    if (RS.shake > 0.2) { ctx.translate((Math.random() - 0.5) * RS.shake, (Math.random() - 0.5) * RS.shake); RS.shake *= 0.88; }

    /* sky */
    var sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#05070f'); sky.addColorStop(0.55, '#0b1024'); sky.addColorStop(1, '#160f22');
    ctx.fillStyle = sky; ctx.fillRect(0, 0, w, h);

    /* stars */
    for (var i = 0; i < 42; i++) {
      var sxp = (seed(i) * w * 1.4 - cam * 0.5) % (w * 1.4);
      if (sxp < 0) sxp += w * 1.4;
      var sy = seed(i + 99) * h * 0.42;
      ctx.globalAlpha = 0.25 + seed(i + 7) * 0.55;
      ctx.fillStyle = '#cfe8ff'; ctx.fillRect(sxp, sy, 1.2, 1.2);
    }
    ctx.globalAlpha = 1;

    /* city skyline (parallax) */
    var par = cam * 0.16;
    for (var b = -1; b < 14; b++) {
      var bx = b * 46 - (par % 46);
      var bh = 18 + seed(b + 3) * 46;
      var bw = 24 + seed(b + 11) * 16;
      ctx.fillStyle = '#0a0f1d';
      ctx.fillRect(bx, roadTop - bh + 6, bw, bh);
      ctx.fillStyle = '#19e3ff';
      for (var wy = 0; wy < Math.floor(bh / 12); wy++) {
        for (var wx = 0; wx < 3; wx++) {
          if (seed(b * 31 + wy * 7 + wx) > 0.62) {
            ctx.globalAlpha = 0.18 + seed(b + wy + wx) * 0.35;
            ctx.fillRect(bx + 4 + wx * 7, roadTop - bh + 10 + wy * 12, 3, 4);
          }
        }
      }
      ctx.globalAlpha = 1;
    }

    /* horizon haze */
    var haze = ctx.createLinearGradient(0, roadTop - 40, 0, roadTop + 6);
    haze.addColorStop(0, 'rgba(25,227,255,0)'); haze.addColorStop(1, 'rgba(25,227,255,0.10)');
    ctx.fillStyle = haze; ctx.fillRect(0, roadTop - 40, w, 46);

    /* road */
    var road = ctx.createLinearGradient(0, roadTop, 0, roadBot);
    road.addColorStop(0, '#14161c'); road.addColorStop(0.5, '#1a1d24'); road.addColorStop(1, '#0d0f14');
    ctx.fillStyle = road; ctx.fillRect(0, roadTop, w, roadBot - roadTop);

    /* lane surfaces */
    ctx.fillStyle = 'rgba(255,255,255,0.03)';
    ctx.fillRect(0, roadTop, w, (laneFar + laneNear) / 2 - roadTop);
    ctx.fillStyle = 'rgba(25,227,255,0.045)';
    ctx.fillRect(0, (laneFar + laneNear) / 2, w, roadBot - (laneFar + laneNear) / 2);
    var hor = ctx.createLinearGradient(0, roadTop - 2, 0, roadTop + 10);
    hor.addColorStop(0, 'rgba(25,227,255,0.35)'); hor.addColorStop(1, 'rgba(25,227,255,0)');
    ctx.fillStyle = hor; ctx.fillRect(0, roadTop - 2, w, 12);

    /* edge lines */
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1.5;
    [roadTop + 1, (laneFar + laneNear) / 2, roadBot - 1].forEach(function (y) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    });

    /* center dashes, moving with the camera */
    ctx.strokeStyle = 'rgba(255,255,255,0.16)'; ctx.lineWidth = 2;
    var dashStep = 9, dashOff = -((cam * z) % (dashStep * z));
    for (var dx = dashOff - dashStep * z; dx < w; dx += dashStep * z * 2) {
      ctx.beginPath(); ctx.moveTo(dx, (laneFar + laneNear) / 2); ctx.lineTo(dx + dashStep * z, (laneFar + laneNear) / 2); ctx.stroke();
    }

    /* start gantry */
    var x0g = sx(0);
    if (x0g > -80 && x0g < w + 80) {
      var gT = Math.max(24, roadTop - 28);
      ctx.strokeStyle = '#2b3a4d'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0g, roadTop); ctx.lineTo(x0g, gT + 12); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0g + 74, roadTop); ctx.lineTo(x0g + 74, gT + 12); ctx.stroke();
      ctx.fillStyle = '#0d1724'; ctx.fillRect(x0g - 2, gT, 78, 12);
      ctx.strokeStyle = '#19e3ff55'; ctx.lineWidth = 1; ctx.strokeRect(x0g - 2, gT, 78, 12);
      ctx.fillStyle = '#9fdcff'; ctx.font = '700 7px ui-monospace,Menlo,monospace'; ctx.textAlign = 'center';
      ctx.fillText('START', x0g + 37, gT + 8.5);
    }

    /* start line */
    var x0 = sx(0);
    if (x0 > -20 && x0 < w + 20) {
      ctx.strokeStyle = '#ffffffcc'; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(x0, roadTop); ctx.lineTo(x0, roadBot); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.06)'; ctx.fillRect(x0 - 26, roadTop, 26, roadBot - roadTop);
    }

    /* distance markers */
    [[18.288, '60 ft'], [201.17, '1/8 mi'], [400, '1/4 mi']].forEach(function (mk) {
      var x = sx(mk[0]);
      if (x < -30 || x > w + 30) return;
      ctx.strokeStyle = mk[0] === 400 ? '#19e3ff' : 'rgba(255,255,255,0.28)';
      ctx.lineWidth = mk[0] === 400 ? 3 : 1;
      ctx.beginPath(); ctx.moveTo(x, roadTop); ctx.lineTo(x, roadBot); ctx.stroke();
      ctx.fillStyle = mk[0] === 400 ? '#19e3ff' : 'rgba(255,255,255,0.42)';
      ctx.font = '600 8px ui-monospace,Menlo,monospace';
      ctx.textAlign = 'center';
      ctx.fillText(mk[1], x, roadTop + 12);
    });

    /* finish gantry + checkers */
    var xf = sx(400);
    if (xf > -60 && xf < w + 90) {
      var cw = 7, ch = (roadBot - roadTop) / 8;
      for (var r = 0; r < 8; r++) {
        for (var q = 0; q < 2; q++) {
          ctx.fillStyle = ((r + q) % 2) ? '#e9f6ff' : '#0a0f16';
          ctx.fillRect(xf + q * cw, roadTop + r * ch, cw, ch);
        }
      }
      ctx.strokeStyle = '#19e3ff'; ctx.lineWidth = 2;
      ctx.shadowColor = '#19e3ff'; ctx.shadowBlur = 14;
      var fT = Math.max(24, roadTop - 28);
      ctx.beginPath(); ctx.moveTo(xf + 2, roadTop - 2); ctx.lineTo(xf + 2, fT); ctx.lineTo(xf + 64, fT); ctx.lineTo(xf + 64, roadTop - 2); ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.fillStyle = '#19e3ff'; ctx.font = '700 9px ui-monospace,Menlo,monospace'; ctx.textAlign = 'left';
      ctx.fillText('FINISH', xf + 9, fT + 9);
    }

    /* smoke + skid particles (world space) */
    for (var pi = RS.parts.length - 1; pi >= 0; pi--) {
      var p = RS.parts[pi];
      p.life -= 0.016;
      if (p.life <= 0) { RS.parts.splice(pi, 1); continue; }
      p.m += p.vm * 0.016; p.y += p.vy * 0.016; p.vy += 0.02;
      var a = Math.max(0, p.life / p.max) * 0.5;
      ctx.globalAlpha = a;
      ctx.fillStyle = p.c;
      ctx.beginPath(); ctx.arc(sx(p.m), p.y, p.r * (1.6 - p.life / p.max), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    /* cars */
    var pCar = carOf();
    if (pCar) drawCar(ctx, sx(RS.pPos), laneNear, clamp(z * 0.52, 0.7, 1.5), pCar.col || '#ff2d55',
      { shape: shapeKey(pCar.cid), wheel: RS.wheel, spoiler: !!pCar.sp, glow: true, flip: false, speed: RS.pSpd, flame: RS.flame > 0 });
    if (s.R) drawCar(ctx, sx(RS.rPos), laneFar, clamp(z * 0.52, 0.7, 1.5) * 0.82, s.R.col || '#20242c',
      { shape: shapeKey(s.R.cid), wheel: RS.wheel * 0.9, spoiler: !!s.R.sp, glow: false, flip: false, speed: RS.rSpd, flame: false });

    /* speed streaks */
    var fast = clamp((RS.pSpd * 3.6) / 220, 0, 1);
    if (fast > 0.25) {
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.05 + fast * 0.16) + ')';
      ctx.lineWidth = 1;
      for (var k = 0; k < 10; k++) {
        var yy = roadTop + seed(k + Math.floor(now / 90)) * (roadBot - roadTop);
        var xx = (seed(k * 3 + Math.floor(now / 70)) * w * 1.3) - w * 0.15;
        ctx.beginPath(); ctx.moveTo(xx, yy); ctx.lineTo(xx - 40 - fast * 70, yy); ctx.stroke();
      }
    }

    /* finish flash */
    if (RS.flash > 0) {
      ctx.fillStyle = 'rgba(255,255,255,' + (RS.flash * 0.5) + ')';
      ctx.fillRect(0, 0, w, h);
      RS.flash *= 0.86;
    }

    /* vignette */
    var vg = ctx.createRadialGradient(w / 2, h / 2, h * 0.25, w / 2, h / 2, h * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = vg; ctx.fillRect(0, 0, w, h);
    ctx.restore();

    /* sound */
    var rpmP = 0.12;
    if (RS.launchT) {
      var fill = document.getElementById('rpmFill');
      if (fill && fill.style.width) rpmP = clamp(parseFloat(fill.style.width) / 100, 0, 1);
      else rpmP = clamp((RS.pSpd * 3.6) / Math.max(60, TRAP_KMH / Math.max(1, RS.etP)), 0, 1);
    } else if (green > 0) {
      rpmP = 0.35 + Math.sin(now / 220) * 0.05;
    }
    RS.rpmP = rpmP;
    if (!RS.staticMode) engineTo(rpmP, !!RS.launchT && RS.pPos < 400, clamp((RS.rSpd * 3.6) / 200, 0, 1), green > 0 && RS.rPos < 400);

    /* smoke while launching */
    if (RS.launchT && tP > 0 && tP < 0.85 && RS.parts.length < 90) {
      for (var q2 = 0; q2 < 3; q2++) {
        RS.parts.push({
          m: RS.pPos - 1.2 - Math.random() * 1.4, y: laneNear + 6 + Math.random() * 6,
          vm: -1.5 - Math.random() * 3, vy: -0.4 - Math.random() * 0.8,
          r: 2 + Math.random() * 4, life: 0.5 + Math.random() * 0.5, max: 1,
          c: 'rgba(220,225,235,1)'
        });
      }
    }
    if (RS.flame > 0) RS.flame -= 0.08;

    if (RS.running) RS.raf = requestAnimationFrame(frame); else RS.raf = 0;
  }

  function idleDraw() {
    RS.idleN = (RS.idleN || 0) + 1;
    if (!document.getElementById('rsCanvas')) return;
    if (RS.running) return;
    sizeCanvas();
    if (!RS.etP || !isFinite(RS.etP)) { RS.etP = 12; }
    RS.staticMode = true;
    RS.pPos = 0; RS.rPos = 0; RS.pSpd = 0; RS.rSpd = 0;
    RS.parts = RS.parts || [];
    RS.cam = -8; RS.zoom = RS.w ? RS.w / 46 : 7;
    frame(performance.now());
  }

  function finalDraw(won) {
    if (!document.getElementById('rsCanvas')) return;
    sizeCanvas();
    RS.staticMode = true;
    RS.parts = [];
    RS.pPos = won ? 400 : 396; RS.rPos = won ? 396 : 400;
    RS.pSpd = 0; RS.rSpd = 0;
    frame(performance.now());
  }

  /* ---------- car drawing ---------- */
  function drawCar(ctx, x, y, scale, color, o) {
    if (x < -160 || x > RS.w + 160) return;
    var L = 54 * scale, H = 17 * scale;
    ctx.save();
    ctx.translate(x, y);

    /* shadow */
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.beginPath(); ctx.ellipse(0, H * 0.62, L * 0.56, H * 0.34, 0, 0, Math.PI * 2); ctx.fill();

    /* underglow */
    if (o.glow) {
      var g = ctx.createRadialGradient(0, H * 0.6, 1, 0, H * 0.6, L * 0.7);
      g.addColorStop(0, hexA(color, 0.24)); g.addColorStop(1, hexA(color, 0));
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.ellipse(0, H * 0.66, L * 0.62, H * 0.3, 0, 0, Math.PI * 2); ctx.fill();
    }

    /* headlight beam */
    var beam = ctx.createLinearGradient(L * 0.4, 0, L * 1.5, 0);
    beam.addColorStop(0, 'rgba(255,246,214,0.28)'); beam.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(L * 0.38, -H * 0.05); ctx.lineTo(L * 1.6, -H * 0.55);
    ctx.lineTo(L * 1.6, H * 0.42); ctx.lineTo(L * 0.38, H * 0.12);
    ctx.closePath(); ctx.fill();

    /* body */
    var body = ctx.createLinearGradient(0, -H * 0.6, 0, H * 0.55);
    body.addColorStop(0, shade(color, 1.35)); body.addColorStop(0.45, color); body.addColorStop(1, shade(color, 0.55));
    ctx.fillStyle = body;
    ctx.beginPath();
    var half = L / 2;
    if (o.shape === 'suv') {
      ctx.moveTo(-half, H * 0.28);
      ctx.lineTo(-half, -H * 0.16);
      ctx.quadraticCurveTo(-half * 0.98, -H * 0.62, -half * 0.55, -H * 0.62);
      ctx.lineTo(half * 0.52, -H * 0.62);
      ctx.quadraticCurveTo(half * 0.9, -H * 0.58, half, -H * 0.14);
      ctx.lineTo(half, H * 0.28);
      ctx.closePath();
    } else if (o.shape === 'hatch') {
      ctx.moveTo(-half, H * 0.26);
      ctx.lineTo(-half, -H * 0.2);
      ctx.quadraticCurveTo(-half * 0.92, -H * 0.55, -half * 0.45, -H * 0.58);
      ctx.lineTo(half * 0.3, -H * 0.5);
      ctx.quadraticCurveTo(half * 0.8, -H * 0.38, half, -H * 0.02);
      ctx.lineTo(half, H * 0.26);
      ctx.closePath();
    } else if (o.shape === 'sedan') {
      ctx.moveTo(-half, H * 0.24);
      ctx.lineTo(-half * 0.96, -H * 0.1);
      ctx.quadraticCurveTo(-half * 0.8, -H * 0.46, -half * 0.4, -H * 0.48);
      ctx.lineTo(half * 0.22, -H * 0.44);
      ctx.quadraticCurveTo(half * 0.72, -H * 0.34, half, -H * 0.02);
      ctx.lineTo(half, H * 0.24);
      ctx.closePath();
    } else { /* sport */
      ctx.moveTo(-half, H * 0.22);
      ctx.lineTo(-half * 0.9, -H * 0.12);
      ctx.quadraticCurveTo(-half * 0.55, -H * 0.44, -half * 0.1, -H * 0.46);
      ctx.quadraticCurveTo(half * 0.3, -H * 0.46, half * 0.62, -H * 0.22);
      ctx.quadraticCurveTo(half * 0.92, -H * 0.1, half, H * 0.1);
      ctx.lineTo(half, H * 0.22);
      ctx.closePath();
    }
    ctx.fill();

    /* window */
    ctx.fillStyle = 'rgba(150,220,255,0.28)';
    ctx.beginPath();
    ctx.moveTo(-L * 0.28, -H * 0.14);
    ctx.lineTo(-L * 0.14, -H * 0.4);
    ctx.lineTo(L * 0.12, -H * 0.38);
    ctx.lineTo(L * 0.24, -H * 0.12);
    ctx.closePath(); ctx.fill();

    /* body line */
    ctx.strokeStyle = 'rgba(255,255,255,0.22)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(-L * 0.42, H * 0.02); ctx.lineTo(L * 0.42, H * 0.02); ctx.stroke();

    /* spoiler */
    if (o.spoiler) {
      ctx.fillStyle = shade(color, 0.5);
      ctx.fillRect(-L * 0.5, -H * 0.5, L * 0.1, H * 0.16);
      ctx.fillRect(-L * 0.56, -H * 0.56, L * 0.22, H * 0.08);
    }

    /* wheels */
    var wr = H * 0.42;
    [-L * 0.3, L * 0.3].forEach(function (wx) {
      ctx.fillStyle = '#0a0a0c';
      ctx.beginPath(); ctx.arc(wx, H * 0.3, wr, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(190,210,230,0.55)'; ctx.lineWidth = 1.4;
      ctx.beginPath(); ctx.arc(wx, H * 0.3, wr * 0.55, 0, Math.PI * 2); ctx.stroke();
      ctx.save(); ctx.translate(wx, H * 0.3); ctx.rotate(o.wheel);
      for (var i = 0; i < 3; i++) {
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(i * Math.PI / 3) * wr * 0.5, Math.sin(i * Math.PI / 3) * wr * 0.5);
        ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, 0);
        ctx.lineTo(-Math.cos(i * Math.PI / 3) * wr * 0.5, -Math.sin(i * Math.PI / 3) * wr * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    });

    /* lights */
    ctx.fillStyle = '#fff3c4';
    ctx.shadowColor = '#fff3c4'; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.ellipse(L * 0.44, -H * 0.06, L * 0.05, H * 0.09, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#ff3b30'; ctx.shadowColor = '#ff3b30';
    ctx.beginPath(); ctx.ellipse(-L * 0.46, -H * 0.04, L * 0.035, H * 0.07, 0, 0, Math.PI * 2); ctx.fill();
    ctx.shadowBlur = 0;

    /* exhaust flame on a shift */
    if (o.flame) {
      ctx.fillStyle = 'rgba(255,170,60,0.85)';
      ctx.beginPath();
      ctx.moveTo(-L * 0.5, H * 0.14); ctx.lineTo(-L * 0.78, H * 0.2); ctx.lineTo(-L * 0.5, H * 0.26);
      ctx.closePath(); ctx.fill();
    }
    ctx.restore();
  }

  function shade(hex, f) {
    var c = hexToRgb(hex);
    return 'rgb(' + clamp(Math.round(c[0] * f), 0, 255) + ',' + clamp(Math.round(c[1] * f), 0, 255) + ',' + clamp(Math.round(c[2] * f), 0, 255) + ')';
  }
  function hexA(hex, a) {
    var c = hexToRgb(hex);
    return 'rgba(' + c[0] + ',' + c[1] + ',' + c[2] + ',' + a + ')';
  }
  function hexToRgb(hex) {
    if (typeof hex !== 'string') return [200, 200, 200];
    var m = hex.replace('#', '');
    if (m.length === 3) m = m[0] + m[0] + m[1] + m[1] + m[2] + m[2];
    var n = parseInt(m, 16);
    if (isNaN(n)) return [200, 200, 200];
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  /* ---------- time slip ---------- */
  function bests() {
    try { return JSON.parse(localStorage.getItem(BEST_KEY) || '{}') || {}; } catch (e) { return {}; }
  }
  function saveBest(cid, et) {
    var b = bests(), prev = b[cid];
    if (!prev || et < prev) { b[cid] = Math.round(et * 100) / 100; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch (e) { } return { et: b[cid], isNew: true, prev: prev }; }
    return { et: prev, isNew: false, prev: prev };
  }
  function slipHtml(et, react) {
    var kmh = TRAP_KMH / et;
    var t60 = et * 0.155;
    var t8 = et * 0.635;
    var v8 = kmh * 0.79;
    var car = carOf();
    var best = car ? saveBest(car.cid, et) : null;
    var rows = [
      [T('Reaction', 'رد الفعل'), (react / 1000).toFixed(3) + ' s'],
      [T('60 ft', '٦٠ قدم'), t60.toFixed(2) + ' s'],
      [T('1/8 mile', '١/٨ ميل'), t8.toFixed(2) + ' s · ' + Math.round(v8) + ' km/h'],
      [T('1/4 mile', '١/٤ ميل'), et.toFixed(2) + ' s · ' + Math.round(kmh) + ' km/h']
    ];
    var h = '<div class="rsSlip" dir="ltr"><h4>' + T('TIME SLIP', 'ورقة الزمن') + '</h4><table>';
    rows.forEach(function (r) { h += '<tr><td>' + r[0] + '</td><td>' + r[1] + '</td></tr>'; });
    h += '</table>';
    if (best) {
      h += '<div class="pb' + (best.isNew ? ' new' : '') + '">' +
        (best.isNew ? T('New best for this car', 'أحسن زمن ليك بالعربية دي') : T('Best for this car', 'أحسن زمن بالعربية دي')) +
        ': ' + best.et.toFixed(2) + ' s</div>';
    }
    h += '<div class="pb" style="color:var(--mut);font-size:10px">' +
      T('Splits and trap speed are game estimates from the same ET.', 'الأنصاف والسرعة تقديرات اللعبة من نفس الزمن.') + '</div></div>';
    return h;
  }

  /* ---------- hooks ---------- */
  function hook() {
    css();
    if (typeof vRace === 'function' && !vRace.__rs) {
      var ov = vRace;
      var nv = function () {
        var html = ov.apply(this, arguments);
        try {
          if (html && html.indexOf('rsStage') === -1) {
            var marker = '<div class="lane"><i id="l1"></i></div>';
            if (html.indexOf(marker) >= 0) html = html.replace(marker, stageHtml() + marker);
            else html = html.replace('<div class="rpmWrap"', stageHtml() + '<div class="rpmWrap"');
          }
        } catch (e) { }
        return html;
      };
      nv.__rs = 1; vRace = nv;
    }

    if (typeof race === 'function' && !race.__rs) {
      var orace = race;
      var nrace = function () {
        var was = false;
        try { was = racing; } catch (e) { }
        var out = orace.apply(this, arguments);
        try { if (!was && racing) { begin(); injectStage(); RS.phase = 'lights'; } } catch (e) { }
        return out;
      };
      nrace.__rs = 1; race = nrace;
    }

    if (typeof launch === 'function' && !launch.__rs) {
      var olaunch = launch;
      var nlaunch = function () {
        var was = false;
        try { was = launched; } catch (e) { }
        var out = olaunch.apply(this, arguments);
        try {
          if (!was && launched) { RS.launchT = performance.now(); RS.phase = 'run'; RS.shake = 6; burst(0.55, 1600, 0.28); }
          else if (!was && !launched && !greenAt) { RS.phase = 'foul'; stop(); }
        } catch (e) { }
        return out;
      };
      nlaunch.__rs = 1; launch = nlaunch;
    }

    if (typeof doShift === 'function' && !doShift.__rs) {
      var oshift = doShift;
      var nshift = function () {
        var before = 0;
        try { before = shifts.length; } catch (e) { }
        var out = oshift.apply(this, arguments);
        try {
          if (shifts.length > before) {
            var k = shifts[shifts.length - 1].kind;
            RS.flame = 1;
            burst(0.09, k === 'perfect' ? 3400 : 2400, 0.16);
          }
        } catch (e) { }
        return out;
      };
      nshift.__rs = 1; doShift = nshift;
    }

    if (typeof resolve === 'function' && !resolve.__rs) {
      var oresolve = resolve;
      var nresolve = function (token, o) {
        var was = false;
        try { was = resolved; } catch (e) { }
        var out = oresolve.apply(this, arguments);
        try {
          if (!was && resolved) {
            var pT = pTotal, rT = rTotal, lr = lastReact;
            var won = pT !== null && pT !== -1 && pT < rT;
            if (pT !== null && pT > 0) {
              RS.phase = 'done'; RS.flash = 1; chime();
              var outEl = document.getElementById('res');
              if (outEl) outEl.insertAdjacentHTML('beforeend', slipHtml(pT, lr || 0));
              engineTo(0, false, 0, false);
              setTimeout(function () { stop(); }, 1500);
              finalDraw(won);
            } else { stop(); }
          }
        } catch (e) { }
        return out;
      };
      nresolve.__rs = 1; resolve = nresolve;
    }

    if (typeof render === 'function' && !render.__rs) {
      var orender = render;
      var nrender = function () {
        var out = orender.apply(this, arguments);
        try { if (S.tab === 'race') { injectStage(); idleDraw(); } } catch (e) { }
        return out;
      };
      nrender.__rs = 1; render = nrender;
    }

    if (typeof applyState === 'function' && !applyState.__rs) {
      var oapply = applyState;
      var napply = function () { var r = oapply.apply(this, arguments); try { stop(); } catch (e) { } return r; };
      napply.__rs = 1; applyState = napply;
    }

    if (!W.__rsResize) {
      W.__rsResize = true;
      W.addEventListener('resize', function () { if (document.getElementById('rsCanvas')) { sizeCanvas(); if (!RS.running) idleDraw(); } });
    }
  }

  RS.debug = { st: st, draw: drawFrame, idle: idleDraw, size: sizeCanvas };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', hook);
  else hook();
  setTimeout(hook, 600);
})();
