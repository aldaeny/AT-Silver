/* ============================================================
   AT Silver — Elegance in Every Detail.
   Luxury motion film · 30 s · 9:16 · 30 fps.
   Everything is a pure function of time: window.__seek(t).
   ============================================================ */

const DUR = 30;
const $ = (id) => document.getElementById(id);

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, x) => a + (b - a) * x;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const smooth = (x) => { x = clamp(x); return x * x * (3 - 2 * x); };
const eOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eOutQuart = (x) => 1 - Math.pow(1 - clamp(x), 4);
const eInCubic = (x) => Math.pow(clamp(x), 3);
const eOutExpo = (x) => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); };
const eInOutCubic = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eInOutSine = (x) => -(Math.cos(Math.PI * clamp(x)) - 1) / 2;
const pulse = (t, a, d) => { const x = (t - a) / d; return x > 0 && x < 1 ? Math.sin(x * Math.PI) : 0; };
const fract = (x) => x - Math.floor(x);
const sf = (v) => (Number.isFinite(v) ? v.toFixed(2) : '0');
const rad = (d) => d * Math.PI / 180;

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- element handles ---------------- */
const stage = $('stage');
const scenes = { s1: $('s1'), s2: $('s2'), s3: $('s3'), s4: $('s4'), s5: $('s5'), s6: $('s6') };
const vig = $('vig');
const grain = $('grain');
const liquid = $('liquid');
const liquidG = $('liquidG');
const sweepGlobal = $('sweepGlobal');

/* S1 */
const s1Media = $('s1Media'), s1Glow = $('s1Glow'), s1Beam = $('s1Beam'), s1Veil = $('s1Veil');
const s1Card = $('s1Card'), s1CardShadow = $('s1CardShadow'), s1Sheen = $('s1Sheen');
/* S2 */
const s2Sun = $('s2Sun'), s2Sweep = $('s2Sweep');
const s2a = $('s2a'), s2aImg = $('s2aImg'), s2aDetail = $('s2aDetail'), s2aDetailImg = $('s2aDetailImg'), s2aStamp = $('s2aStamp');
const s2b = $('s2b'), s2bImg = $('s2bImg'), s2bDetail = $('s2bDetail'), s2bDetailImg = $('s2bDetailImg'), s2bStamp = $('s2bStamp'), s2bRule = $('s2bRule');
const s2c = $('s2c'), s2cImg = $('s2cImg'), s2cDetail = $('s2cDetail'), s2cDetailImg = $('s2cDetailImg'), s2cStamp = $('s2cStamp'), s2cRule = $('s2cRule');
/* S3 */
const s3Bg = $('s3Bg'), s3Stage = $('s3Stage'), s3Halo = $('s3Halo'), s3Pedestal = $('s3Pedestal'), s3Reflection = $('s3Reflection');
const s3CardWrap = $('s3CardWrap'), s3CardImg = $('s3CardImg'), s3CardSheen = $('s3CardSheen'), s3Sweep = $('s3Sweep');
const s3Macro = $('s3Macro'), s3MacroMedia = $('s3MacroMedia'), s3MacroImg = $('s3MacroImg'), s3MacroSweep = $('s3MacroSweep');
const s3LoupeWrap = $('s3LoupeWrap'), s3Loupe = $('s3Loupe');
/* S4 */
const s4Cam = $('s4Cam'), s4SheetA = $('s4SheetA'), s4SheetB = $('s4SheetB'), s4SheetC = $('s4SheetC'), s4Seal = $('s4Seal'), s4Sweep = $('s4Sweep');
/* S5 */
const s5a = $('s5a'), s5aImg = $('s5aImg');
const s5b = $('s5b'), s5bImg = $('s5bImg');
const s5c = $('s5c'), s5cBg = $('s5cBg'), s5cCard = $('s5cCard'), s5cSheen = $('s5cSheen'), s5cHalo = $('s5cHalo'), s5Sweep = $('s5Sweep');
const s5cImg = s5cCard.querySelector('img');
/* S6 */
const s6Light = $('s6Light'), s6Collage = $('s6Collage'), s6Sweep = $('s6Sweep');
const c0 = $('c0'), c1 = $('c1'), c2 = $('c2'), c3 = $('c3'), c4 = $('c4'), c5 = $('c5');
const c2Sheen = c2.querySelector('.cc-sheen');
const s6Finale = $('s6Finale'), s6BrandCard = $('s6BrandCard'), s6CardShadow = $('s6CardShadow'), s6Sheen = $('s6Sheen');
const s6Name = $('s6Name'), s6Rule = $('s6Rule'), s6Tl1 = $('s6Tl1'), s6Tl2 = $('s6Tl2');

/* ============================================================
   GENERATED LAYERS (dust · bokeh · sparks)
   ============================================================ */
function makeDust(container, count, seed) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'dust';
    const size = lerp(3.5, 12, Math.pow(r(), 1.7));
    el.style.width = size + 'px'; el.style.height = size + 'px';
    container.appendChild(el);
    arr.push({
      el, x: lerp(-30, 1110, r()), y: lerp(0, 1920, r()), size,
      vy: lerp(7, 22, r()), amp: lerp(10, 36, r()), sp: lerp(0.18, 0.55, r()),
      ph: r() * Math.PI * 2, base: lerp(0.18, 0.72, r())
    });
  }
  return arr;
}
function updateDust(arr, t, env, startY = 0) {
  for (const p of arr) {
    let y = (p.y - t * p.vy) % 1980; if (y < 0) y += 1980; y -= 30;
    const x = p.x + Math.sin(t * p.sp + p.ph) * p.amp;
    const o = env * p.base * (0.5 + 0.5 * Math.sin(t * p.sp * 2.1 + p.ph * 3.1));
    p.el.style.opacity = sf(clamp(o));
    p.el.style.transform = `translate3d(${sf(x)}px,${sf(y + startY)}px,0) scale(${sf(1 + 0.25 * Math.sin(t * 0.6 + p.ph))})`;
  }
}

function makeBokeh(container, count, seed, opt) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'bokeh';
    const size = lerp(opt.min, opt.max, Math.pow(r(), 1.4));
    el.style.width = el.style.height = size + 'px';
    el.style.left = lerp(opt.x0, opt.x1, r()) + 'px';
    el.style.top = lerp(opt.y0, opt.y1, r()) + 'px';
    if (opt.blur) el.style.filter = `blur(${opt.blur}px)`;
    container.appendChild(el);
    arr.push({
      el, ampX: lerp(10, 36, r()), ampY: lerp(8, 28, r()), sp: lerp(0.1, 0.32, r()),
      ph: r() * Math.PI * 2, base: lerp(opt.opMin, opt.opMax, r())
    });
  }
  return arr;
}
function updateBokeh(arr, t, factor = 1) {
  for (const b of arr) {
    const dx = Math.sin(t * b.sp + b.ph) * b.ampX;
    const dy = Math.cos(t * b.sp * 0.8 + b.ph * 1.3) * b.ampY;
    const o = b.base * factor * (0.74 + 0.26 * Math.sin(t * b.sp * 1.6 + b.ph));
    b.el.style.opacity = sf(clamp(o));
    b.el.style.transform = `translate3d(${sf(dx)}px,${sf(dy)}px,0) scale(${sf(1 + 0.04 * Math.sin(t * b.sp + b.ph * 2))})`;
  }
}

function makeSparks(container, count, seed) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div');
    el.className = 'spark';
    const ang = r() * Math.PI * 2, radius = lerp(70, 300, Math.sqrt(r()));
    const x = 540 + Math.cos(ang) * radius;
    const y = 902 + Math.sin(ang) * radius * 1.02;
    const size = lerp(26, 84, Math.pow(r(), 2));
    el.style.left = x + 'px'; el.style.top = y + 'px';
    el.style.width = size + 'px'; el.style.height = size + 'px';
    el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    container.appendChild(el);
    arr.push({ el, ph: r() * Math.PI * 2, period: lerp(1.15, 1.9, r()), off: r(), rot0: r() * 360 });
  }
  return arr;
}
function updateSparks(arr, t, env) {
  for (const s of arr) {
    const local = fract((t - 12.22) / s.period + s.off);
    let p = 0, o = 0;
    if (local < 0.42) { p = local / 0.42; o = Math.pow(Math.sin(Math.PI * p), 1.5); }
    s.el.style.opacity = sf(clamp(o * env));
    s.el.style.transform = `rotate(${sf(s.rot0 + p * 110)}deg) scale(${sf(0.3 + 1.15 * Math.sin(Math.PI * p))})`;
  }
}

const s1Dust = makeDust($('s1Dust'), 26, 9173);
const s3Bokeh = makeBokeh($('s3Bokeh'), 13, 4112, { min: 46, max: 190, x0: -60, x1: 1040, y0: 80, y1: 1840, opMin: 0.07, opMax: 0.24, blur: 0 });
const s3Bokeh2 = makeBokeh($('s3Bokeh2'), 9, 8123, { min: 120, max: 300, x0: -120, x1: 960, y0: 60, y1: 1860, opMin: 0.09, opMax: 0.24, blur: 0 });
const s5cBokeh = makeBokeh($('s5cBokeh'), 12, 5521, { min: 50, max: 200, x0: -50, x1: 1020, y0: 80, y1: 1840, opMin: 0.08, opMax: 0.24, blur: 0 });
const s6Bokeh = makeBokeh($('s6Bokeh'), 12, 6612, { min: 50, max: 190, x0: -50, x1: 1030, y0: 80, y1: 1840, opMin: 0.07, opMax: 0.22, blur: 0 });
const s3Sparks = makeSparks($('s3Sparks'), 14, 3271);
const s3SparkLayer = $('s3Sparks');

/* ============================================================
   LIQUID SILVER TRANSITION — wavy chrome sheet geometry
   ============================================================ */
(function buildLiquid() {
  const N = 46, y0 = -90, y1 = 2010, dy = (y1 - y0) / N;
  const xl = (y) => -230 + 72 * Math.sin(y / 172 + 0.4) + 26 * Math.sin(y / 63 + 1.1);
  const xr = (y) => 1340 + 84 * Math.sin(y / 152 + 1.7) + 30 * Math.sin(y / 69 + 0.2);
  const ys = []; for (let i = 0; i <= N; i++) ys.push(y0 + dy * i);

  let d = `M ${xl(ys[0]).toFixed(1)} ${ys[0].toFixed(1)}`;
  for (let i = 1; i <= N; i++) d += ` L ${xl(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  for (let i = N; i >= 0; i--) d += ` L ${xr(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  $('liquidBand').setAttribute('d', d + ' Z');
  $('liquidShadow').setAttribute('d', d + ' Z');
  $('liquidShadow').setAttribute('transform', 'translate(70 0)');

  let e1 = '';
  for (let i = 0; i <= N; i++) e1 += `${i ? ' L' : 'M'} ${xl(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  for (let i = N; i >= 0; i--) e1 += ` L ${(xl(ys[i]) + 26 + 10 * Math.sin(ys[i] / 41)).toFixed(1)} ${ys[i].toFixed(1)}`;
  $('liquidEdge').setAttribute('d', e1 + ' Z');

  let e2 = '';
  for (let i = 0; i <= N; i++) e2 += `${i ? ' L' : 'M'} ${(xr(ys[i]) - 34 - 12 * Math.sin(ys[i] / 47 + 0.9)).toFixed(1)} ${ys[i].toFixed(1)}`;
  for (let i = N; i >= 0; i--) e2 += ` L ${xr(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  $('liquidEdge2').setAttribute('d', e2 + ' Z');
})();

/* ============================================================
   DATA — bento cards, collage cards, beats
   ============================================================ */
const bento = [
  { el: $('bc1'), start: 15.02, rot: -1.4, sx: -80, sy: 220, srot: -6, pan: 8, pany: -10, dx: -5, dy: -5 },
  { el: $('bc2'), start: 15.12, rot: 1.5, sx: 150, sy: -90, srot: 7, pan: -10, pany: 0, dx: 5, dy: -4 },
  { el: $('bc3'), start: 15.65, rot: -1.0, sx: 160, sy: 120, srot: 6, pan: 8, pany: 8, dx: 6, dy: 2 },
  { el: $('bc4'), start: 15.75, rot: 1.2, sx: -100, sy: 180, srot: -6, pan: -6, pany: 8, dx: -5, dy: 4 },
  { el: $('bc5'), start: 16.27, rot: -1.2, sx: 90, sy: 200, srot: 5, pan: 10, pany: -6, dx: 5, dy: 4 },
  { el: $('bc6'), start: 16.37, rot: 0.5, sx: 0, sy: 220, srot: 1.5, pan: 0, pany: -14, dx: 0, dy: 6 }
];
bento.forEach((c) => { c.img = c.el.querySelector('img'); c.sheen = c.el.querySelector('.bc-sheen'); });

const collage = [
  { el: c0, start: 25.14, sx: 0, sy: -150, r0: 8, r1: 0, ph: 0.4 },
  { el: c1, start: 25.20, sx: -250, sy: 40, r0: -14, r1: -4.5, ph: 1.9 },
  { el: c3, start: 25.28, sx: 250, sy: 40, r0: 14, r1: 4.5, ph: 3.2 },
  { el: c4, start: 25.34, sx: -180, sy: 130, r0: 12, r1: 3.5, ph: 4.6 },
  { el: c5, start: 25.42, sx: 180, sy: 130, r0: -12, r1: -3.5, ph: 5.8 }
];

const elS1 = [s1Media, s1Glow, s1Beam, s1Veil, s1Card, s1CardShadow, s1Sheen];
const elS2 = [s2a, s2b, s2c, s2Sweep, s2aDetail, s2bDetail, s2cDetail, s2aStamp, s2bStamp, s2cStamp, s2bRule, s2cRule];
const elS3 = [s3Bg, s3Stage, s3Halo, s3Pedestal, s3Reflection, s3CardWrap, s3CardSheen, s3Sweep, s3Macro, s3MacroMedia, s3MacroSweep, s3LoupeWrap, s3Loupe];
const elS4 = [s4Cam, s4SheetA, s4SheetB, s4SheetC, s4Seal, s4Sweep];
const elS5 = [s5a, s5b, s5c, s5aImg, s5bImg, s5cCard, s5cSheen, s5cHalo, s5Sweep];
const elS6 = [s6Light, s6Collage, s6Sweep, s6Finale, s6BrandCard, s6CardShadow, s6Sheen, s6Name, s6Rule, s6Tl1, s6Tl2];

/* helper: diagonal light sweep across the whole canvas */
function sweepPass(el, t, a, b, peak = 0.55, rot = 9, x0 = -780, x1 = 1200) {
  if (t <= a || t >= b) { el.style.opacity = '0'; return; }
  const p = eInOutSine(seg(t, a, b));
  el.style.opacity = sf(Math.sin(Math.PI * p) * peak);
  el.style.transform = `translate3d(${sf(lerp(x0, x1, p))}px,0,0) rotate(${rot}deg)`;
}

/* ============================================================
   SCENE 1 · LUXURY CINEMATIC OPENING  (0 – 5.0 s)
   ============================================================ */
function drawS1(t) {
  const inP = eInOutSine(seg(t, 0.02, 1.45));
  const beamP = eInOutSine(seg(t, 0.12, 1.95));
  const cardP = eOutQuart(seg(t, 1.42, 2.42));
  const cardTilt = eOutCubic(seg(t, 1.42, 2.65));
  const holdP = eInOutSine(seg(t, 2.4, 4.6));
  const dimP = eInOutCubic(seg(t, 1.34, 2.46));

  s1Media.style.opacity = sf(inP * lerp(1, 0.46, dimP));
  s1Media.style.transform =
    `translate3d(${sf(lerp(-18, 0, inP) + 10 * holdP)}px,${sf(lerp(28, 0, inP))}px,0) ` +
    `scale(${sf(lerp(1.16, 1.04, inP) + 0.06 * dimP + 0.028 * holdP)})`;

  s1Glow.style.opacity = sf(inP * lerp(0.95, 0.3, dimP));
  s1Glow.style.transform = `translate3d(${sf(lerp(-560, 620, beamP))}px,${sf(lerp(-30, 20, beamP))}px,0)`;

  const beamOp = Math.pow(Math.sin(Math.PI * beamP), 0.75);
  s1Beam.style.opacity = sf(beamOp * 0.9);
  s1Beam.style.transform = `translate3d(${sf(lerp(-660, 1140, beamP))}px,0,0) rotate(16deg)`;

  s1Veil.style.opacity = sf(clamp(0.14 * inP + 0.82 * dimP * (1 - 0.16 * eInOutCubic(seg(t, 2.5, 3.5)))));

  s1Card.style.opacity = sf(cardP);
  s1Card.style.transform =
    `translate3d(0,${sf((1 - cardP) * 74 - 6 * holdP)}px,0) ` +
    `rotateX(${sf((1 - cardTilt) * 9)}deg) rotateY(${sf((1 - cardTilt) * -5)}deg) ` +
    `scale(${sf(lerp(0.9, 1, cardP) + 0.018 * holdP)})`;
  s1Card.style.filter = cardP < 0.999 ? `blur(${sf((1 - cardP) * 8)}px)` : 'none';

  s1CardShadow.style.opacity = sf(cardP * 0.95);
  s1CardShadow.style.transform = `translate3d(0,${sf((1 - cardP) * 40)}px,0) scaleX(${sf(0.9 + 0.1 * cardP)})`;

  const shP = seg(t, 2.34, 3.25);
  if (shP > 0 && shP < 1) {
    s1Sheen.style.opacity = sf(Math.sin(Math.PI * shP) * 0.85);
    s1Sheen.style.transform = `translate3d(${sf(lerp(-440, 800, eInOutSine(shP)))}px,0,0) rotate(12deg)`;
  } else s1Sheen.style.opacity = '0';

  updateDust(s1Dust, t, inP * (0.95 - 0.4 * dimP));
}

/* ============================================================
   SCENE 2 · EDITORIAL FASHION  (5.0 – 10.0 s)
   ============================================================ */
function drawS2(t) {
  s2Sun.style.transform = `translate3d(${sf(lerp(-70, 70, eInOutSine(seg(t, 5, 10))))}px,0,0)`;

  /* --- spread A : sunlit cream editorial --- */
  if (t >= 4.98 && t < 6.98) {
    s2a.style.display = 'block';
    const inP = eOutQuart(seg(t, 5.0, 5.56));
    const outP = eInOutCubic(seg(t, 6.54, 6.92));
    const vis = inP * (1 - outP);
    s2a.style.opacity = sf(vis);
    s2a.style.transform = `translate3d(0,${sf((1 - inP) * 46 - outP * 22)}px,0) scale(${sf(1.04 - 0.04 * inP + 0.035 * outP)})`;

    const drift = eInOutSine(seg(t, 5.0, 6.95));
    s2aImg.style.transform = `scale(${sf(1.015 + 0.075 * drift)}) translate(${sf(lerp(8, -10, drift))}px,${sf(lerp(-6, 8, drift))}px)`;

    const detP = eOutQuart(seg(t, 5.42, 5.94));
    s2aDetail.style.opacity = sf(detP * (1 - outP));
    s2aDetail.style.transform =
      `translate3d(${sf((1 - detP) * 86)}px,${sf((1 - detP) * 96)}px,0) ` +
      `rotate(${sf(4 + (1 - detP) * 9 - eInOutSine(seg(t, 5.95, 6.9)) * 1.6)}deg) scale(${sf(0.9 + 0.1 * detP)})`;
    s2aDetailImg.style.transform = `scale(${sf(1.04 + 0.06 * eInOutSine(seg(t, 5.4, 6.9)))})`;

    const stP = eOutQuart(seg(t, 5.14, 5.66));
    s2aStamp.style.opacity = sf(stP * 0.92 * (1 - outP));
    s2aStamp.style.transform = `translate3d(${sf((1 - stP) * -22)}px,0,0)`;
  } else s2a.style.display = 'none';

  /* --- spread B : velvet diptych --- */
  if (t >= 6.72 && t < 8.84) {
    s2b.style.display = 'block';
    const inP = eOutQuart(seg(t, 6.78, 7.36));
    const outP = eInOutCubic(seg(t, 8.42, 8.78));
    s2b.style.opacity = sf(inP * (1 - outP));
    s2b.style.transform = `translate3d(0,${sf((1 - inP) * 44 - outP * 20)}px,0) scale(${sf(1.06 - 0.06 * inP + 0.035 * outP)})`;

    const drift = eInOutSine(seg(t, 6.8, 8.8));
    s2bImg.style.transform = `scale(${sf(1.02 + 0.065 * drift)}) translate(${sf(lerp(-7, 7, drift))}px,${sf(lerp(10, -8, drift))}px)`;

    const detP = eOutQuart(seg(t, 7.32, 7.84));
    s2bDetail.style.opacity = sf(detP * (1 - outP));
    s2bDetail.style.transform =
      `translate3d(${sf((1 - detP) * 78)}px,${sf((1 - detP) * 88)}px,0) ` +
      `rotate(${sf(-4 - (1 - detP) * 8 + eInOutSine(seg(t, 7.85, 8.65)) * 1.4)}deg) scale(${sf(0.9 + 0.1 * detP)})`;
    s2bDetailImg.style.transform = `scale(${sf(1.02 + 0.05 * eInOutSine(seg(t, 7.3, 8.7)))})`;

    const stP = eOutQuart(seg(t, 7.1, 7.62));
    s2bStamp.style.opacity = sf(stP * 0.92 * (1 - outP));
    s2bStamp.style.transform = `translate3d(${sf((1 - stP) * -20)}px,0,0)`;
    s2bRule.style.opacity = sf(stP * 0.9 * (1 - outP));
    s2bRule.style.transform = `scaleX(${sf(eOutQuart(seg(t, 7.14, 7.78)))})`;
  } else s2b.style.display = 'none';

  /* --- spread C : macro detail, pushing into the mask reveal --- */
  if (t >= 8.66 && t < 10.14) {
    s2c.style.display = 'block';
    const inP = eOutQuart(seg(t, 8.72, 9.26));
    const zoom = eInOutCubic(seg(t, 9.44, 10.12));
    const outP = zoom;
    s2c.style.opacity = sf(inP * (1 - 0.93 * outP));
    s2c.style.transform = `translate3d(0,${sf((1 - inP) * 40 - zoom * 34)}px,0) scale(${sf(1.04 - 0.04 * inP + 0.22 * zoom)})`;
    s2c.style.filter = zoom > 0.001 ? `blur(${sf(zoom * 6)}px)` : 'none';

    const drift = eInOutSine(seg(t, 8.75, 10.1));
    s2cImg.style.transform = `scale(${sf(1.015 + 0.06 * drift + 0.08 * zoom)}) translate(${sf(lerp(-6, 6, drift))}px,${sf(lerp(8, -6, drift))}px)`;

    const detP = eOutQuart(seg(t, 9.12, 9.64));
    s2cDetail.style.opacity = sf(detP * (1 - 0.85 * zoom));
    s2cDetail.style.transform =
      `translate3d(${sf((1 - detP) * 78)}px,${sf((1 - detP) * 88)}px,0) ` +
      `rotate(${sf(3 + (1 - detP) * 8 - eInOutSine(seg(t, 9.6, 10.05)) * 1.4)}deg) scale(${sf(0.9 + 0.1 * detP)})`;
    s2cDetailImg.style.transform = `scale(${sf(1.42 + 0.1 * eInOutSine(seg(t, 9.1, 10.0)))})`;

    const stP = eOutQuart(seg(t, 9.06, 9.56));
    s2cStamp.style.opacity = sf(stP * 0.92 * (1 - 0.85 * zoom));
    s2cStamp.style.transform = `translate3d(${sf((1 - stP) * -20)}px,0,0)`;
    s2cRule.style.opacity = sf(stP * 0.9 * (1 - 0.85 * zoom));
    s2cRule.style.transform = `scaleX(${sf(eOutQuart(seg(t, 9.1, 9.72)))})`;
  } else s2c.style.display = 'none';

  /* soft light sweep on the two internal beats */
  if (t > 8.06 && t < 8.72) {
    const p = eInOutSine(seg(t, 8.06, 8.72));
    s2Sweep.style.opacity = sf(Math.sin(Math.PI * p) * 0.62);
    s2Sweep.style.transform = `translate3d(${sf(lerp(-740, 1160, p))}px,0,0) rotate(11deg)`;
  } else if (t > 9.34 && t < 10.04) {
    const p = eInOutSine(seg(t, 9.34, 10.04));
    s2Sweep.style.opacity = sf(Math.sin(Math.PI * p) * 0.5);
    s2Sweep.style.transform = `translate3d(${sf(lerp(-740, 1160, p))}px,0,0) rotate(11deg)`;
  } else s2Sweep.style.opacity = '0';
}

/* ============================================================
   SCENE 3 · 3D MOTION GRAPHICS  (10.0 – 15.0 s)
   ============================================================ */
function drawS3(t) {
  /* iris / mask reveal at 10.0 s */
  const mp = eInOutCubic(seg(t, 9.72, 10.34));
  if (mp < 1) {
    const rx = lerp(3.5, 130, mp), ry = lerp(1.2, 145, mp);
    scenes.s3.style.clipPath = `ellipse(${sf(rx)}% ${sf(ry)}% at 50% 47%)`;
    scenes.s3.style.webkitClipPath = scenes.s3.style.clipPath;
  } else {
    scenes.s3.style.clipPath = 'none';
    scenes.s3.style.webkitClipPath = 'none';
  }

  const exitP = eInOutCubic(seg(t, 14.25, 15.05));
  updateBokeh(s3Bokeh, t, 1);
  updateBokeh(s3Bokeh2, t, 1);

  const stageOn = t < 12.46;
  const macroOn = t >= 12.02;

  if (stageOn) {
    /* ---- 3D turntable stage ---- */
    s3Stage.style.display = 'block';
    const inP = eOutQuart(seg(t, 10.02, 10.82));
    const rotP = eInOutSine(seg(t, 10.5, 11.92));
    const zP = eInOutCubic(seg(t, 11.82, 12.34));

    const ry = lerp(-34, -8, inP) + 21 * rotP;
    const rx = lerp(10, 1.5, inP) - 1.5 * rotP;
    const ty = (1 - inP) * 190 - 6 * rotP + zP * 44;
    const sc = (0.86 + 0.14 * inP) * (1 + 0.025 * rotP) * (1 + zP * 0.82);
    const fadeOut = 1 - eInOutCubic(seg(t, 12.04, 12.38));

    s3CardWrap.style.opacity = sf(inP * fadeOut);
    s3CardWrap.style.transform = `translate3d(0,${sf(ty)}px,0) rotateY(${sf(ry)}deg) rotateX(${sf(rx)}deg) scale(${sf(sc)})`;
    s3CardImg.style.transform = `scale(${sf(1.02 + 0.055 * rotP)})`;

    s3Stage.style.opacity = sf(1 - eInOutCubic(seg(t, 12.1, 12.44)));
    s3Stage.style.transform = `translate3d(0,${sf(zP * 66 - exitP * 170)}px,0) scale(${sf(1 + zP * 0.15 - exitP * 0.02)})`;

    s3Reflection.style.opacity = sf(inP * 0.32 * (1 - zP * 0.85));
    s3Reflection.style.transform = `scaleX(${sf(Math.cos(rad(ry)) * 0.9 + 0.1)})`;
    s3Pedestal.style.opacity = sf(inP * (1 - zP));
    s3Halo.style.opacity = sf(inP * (1 - zP * 0.5));
    s3Bg.style.opacity = sf(0.5 * (1 - 0.35 * zP));

    const shP = seg(t, 10.48, 11.32);
    if (shP > 0 && shP < 1) {
      s3CardSheen.style.opacity = sf(Math.sin(Math.PI * shP) * 0.85);
      s3CardSheen.style.transform = `translate3d(${sf(lerp(-360, 680, eInOutSine(shP)))}px,0,0) rotate(10deg)`;
    } else s3CardSheen.style.opacity = '0';

    sweepPass(s3Sweep, t, 10.56, 11.42, 0.5, 10);
  } else {
    s3Stage.style.display = 'none';
    s3Sweep.style.opacity = '0';
    s3Bg.style.opacity = '0.2';
  }

  if (macroOn) {
    /* ---- macro loupe shot (fades in over the zooming card, no dark gap) ---- */
    s3Macro.style.display = 'block';
    const mIn = eInOutCubic(seg(t, 11.94, 12.34));
    s3Macro.style.opacity = sf(mIn);
    s3Macro.style.transform = `translate3d(0,${sf(-exitP * 130)}px,0) scale(${sf(1 + exitP * 0.035)})`;

    const k1 = eOutCubic(seg(t, 12.0, 13.45));
    const k2 = eInOutSine(seg(t, 13.45, 14.5));
    const ms = lerp(2.84, 2.5, k1) + 0.09 * k2;
    const fx = 540 + lerp(12, -8, k1);
    const fy = 900 + lerp(-12, 12, k1);
    const tx = fx - 0.70 * 928 * ms;
    const ty = fy - 0.69 * 1152 * ms;
    s3MacroMedia.style.transform = `translate3d(${sf(tx)}px,${sf(ty)}px,0) scale(${sf(ms)})`;

    const lp = eOutCubic(seg(t, 12.22, 12.84)) * (1 - eInOutCubic(seg(t, 14.16, 14.52)));
    s3LoupeWrap.style.opacity = sf(lp);
    const lscale = lerp(0.86, 1, eOutCubic(seg(t, 12.22, 12.92)));
    const lrot = 18 + 24 * eInOutSine(seg(t, 12.1, 14.62));
    s3Loupe.style.transform = `rotate(${sf(lrot)}deg) scale(${sf(lscale)})`;

    sweepPass(s3MacroSweep, t, 12.86, 13.7, 0.55, 10);
    s3SparkLayer.style.opacity = '1';
    updateSparks(s3Sparks, t, mIn * (1 - exitP));
  } else {
    s3Macro.style.display = 'none';
    s3Macro.style.opacity = '0';
    s3SparkLayer.style.opacity = '0';
  }
}

/* ============================================================
   SCENE 4 · LUXURY PAPER & BENTO COLLAGE  (15.0 – 20.0 s)
   ============================================================ */
function drawS4(t) {
  const enterP = eOutQuart(seg(t, 14.7, 15.34));
  const exitP = eInOutCubic(seg(t, 19.66, 20.2));
  scenes.s4.style.transform = `translate3d(0,${sf((1 - enterP) * 1920)}px,0)`;
  scenes.s4.style.opacity = sf(1 - exitP);

  const camP = eInOutSine(seg(t, 15.25, 19.7));
  s4Cam.style.transform = `translate3d(0,${sf(-14 * camP - 18 * exitP)}px,0) scale(${sf(1 + 0.035 * camP + 0.045 * exitP)})`;

  const driftP = eInOutSine(seg(t, 15.0, 20.0));
  s4SheetA.style.transform = `translate3d(${sf(-24 * driftP)}px,${sf(26 * (1 - enterP) + 26 * driftP)}px,0) rotate(-2.4deg)`;
  s4SheetB.style.transform = `translate3d(${sf(18 * driftP)}px,${sf(90 * (1 - enterP) - 60 * driftP)}px,0) rotate(7deg)`;
  s4SheetC.style.transform = `translate3d(${sf(36 * driftP)}px,${sf(-34 * (1 - enterP) - 22 * driftP)}px,0) rotate(-12deg)`;

  for (let i = 0; i < bento.length; i++) {
    const c = bento[i];
    const p = eOutQuart(seg(t, c.start, c.start + 0.66));
    c.el.style.opacity = sf(p);
    c.el.style.transform =
      `translate3d(${sf((1 - p) * c.sx + c.dx * driftP)}px,${sf((1 - p) * c.sy + c.dy * driftP)}px,0) ` +
      `rotate(${sf(c.rot * (0.4 + 0.6 * p) + (1 - p) * c.srot)}deg) scale(${sf(0.9 + 0.1 * p + 0.008 * driftP)})`;
    const imgP = eInOutSine(seg(t, 15.2 + i * 0.05, 19.9));
    c.img.style.transform = `scale(${sf(1.035 + 0.07 * imgP)}) translate(${sf(c.pan * imgP)}px,${sf(c.pany * imgP)}px)`;

    /* soft beat-synced sheen, every two beats */
    const local = fract((t - 17.0) / 1.25 - i * 0.17);
    if (t > 17.0 && local < 0.42) {
      const q = local / 0.42;
      c.sheen.style.opacity = sf(Math.sin(Math.PI * q) * 0.6);
      c.sheen.style.transform = `translate3d(${sf(lerp(-70, 70, eInOutSine(q)))}%,0,0)`;
    } else c.sheen.style.opacity = '0';
  }

  const sealP = eOutQuart(seg(t, 16.85, 17.4));
  s4Seal.style.opacity = sf(sealP);
  s4Seal.style.transform =
    `translate3d(0,${sf((1 - sealP) * 44)}px,0) rotate(${sf(-2.5 - (1 - sealP) * 6 + 0.8 * driftP)}deg) ` +
    `scale(${sf(0.86 + 0.14 * sealP)})`;

  sweepPass(s4Sweep, t, 17.64, 18.78, 0.72, 10);
}

/* ============================================================
   SCENE 5 · MINIMALIST PRODUCT SHOWCASE  (20.0 – 25.0 s)
   ============================================================ */
function drawS5(t) {
  scenes.s5.style.opacity = sf(eInOutCubic(seg(t, 19.72, 20.22)));

  /* shot A — walnut & velvet (circle pavé on chocolate velvet) */
  if (t < 21.82) {
    s5a.style.display = 'block';
    const outP = eInOutCubic(seg(t, 21.46, 21.78));
    const k = eInOutSine(seg(t, 19.8, 21.8));
    s5a.style.opacity = sf(1 - outP);
    const s = lerp(2.12, 2.3, k) + outP * 0.04;
    const fx = lerp(600, 588, k), fy = lerp(840, 820, k);
    const tx = fx - 0.692 * 928 * s;
    const ty = fy - 0.638 * 1152 * s;
    s5aImg.style.transform = `translate3d(${sf(tx)}px,${sf(ty)}px,0) scale(${sf(s)})`;
  } else s5a.style.display = 'none';

  /* shot B — sunlit cream */
  if (t >= 21.42 && t < 23.48) {
    s5b.style.display = 'block';
    const inP = eInOutCubic(seg(t, 21.5, 21.88));
    const outP = eInOutCubic(seg(t, 23.1, 23.44));
    const k = eInOutSine(seg(t, 21.5, 23.45));
    s5b.style.opacity = sf(inP * (1 - outP));
    s5b.style.transform = `scale(${sf(lerp(1.04, 1.11, k))})`;
    s5bImg.style.transform = `translate3d(${sf(lerp(30, -30, k))}px,0,0) scale(${sf(1.035)})`;
  } else s5b.style.display = 'none';

  /* shot C — butterfly velvet, shrinking into the finale match card */
  if (t >= 23.14) {
    s5c.style.display = 'block';
    const bgOp = eOutCubic(seg(t, 23.16, 23.54));
    s5c.style.opacity = sf(bgOp);
    updateBokeh(s5cBokeh, t, bgOp);

    const drift = eOutCubic(seg(t, 23.22, 24.25));
    const k = eInOutCubic(seg(t, 24.25, 25.0));
    const opIn = eOutCubic(seg(t, 23.22, 23.72));
    const sc0 = lerp(2.36, 2.12, drift);
    const sc = sc0 * lerp(1, 1 / 2.12, k);
    const ty = lerp(186, 174, drift) * lerp(1, 0, k);

    s5cCard.style.opacity = sf(opIn);
    s5cCard.style.transform = `translate3d(0,${sf(ty)}px,0) scale(${sf(sc)})`;
    s5cCard.style.filter = opIn < 0.999 ? `blur(${sf((1 - opIn) * 6)}px)` : 'none';
    s5cImg.style.transform = `scale(${sf(1.06 - 0.06 * k)})`;
    s5cHalo.style.opacity = sf(bgOp * (0.78 - 0.22 * k));
    s5cHalo.style.transform = `scale(${sf(lerp(1.12, 0.9, k))})`;

    const shP = eInOutSine(seg(t, 24.34, 24.96));
    if (shP > 0 && shP < 1) {
      s5cSheen.style.opacity = sf(Math.sin(Math.PI * shP) * 0.8);
      s5cSheen.style.transform = `translate3d(${sf(lerp(-320, 560, shP))}px,0,0) rotate(12deg)`;
    } else s5cSheen.style.opacity = '0';
  } else s5c.style.display = 'none';

  /* light sweeps on the two internal cuts */
  if (t > 21.44 && t < 22.04) sweepPass(s5Sweep, t, 21.44, 22.04, 0.6, 10);
  else if (t > 23.1 && t < 23.72) sweepPass(s5Sweep, t, 23.1, 23.72, 0.55, 10);
  else s5Sweep.style.opacity = '0';
}

/* ============================================================
   SCENE 6 · PREMIUM BRAND FINALE  (25.0 – 30.0 s)
   ============================================================ */
function drawS6(t) {
  s6Light.style.transform = `translate3d(${sf(Math.sin(t * 0.35) * 40)}px,${sf(Math.cos(t * 0.3) * 24)}px,0)`;
  s6Light.style.opacity = sf(0.85 + 0.15 * Math.sin(t * 0.5));
  updateBokeh(s6Bokeh, t, 1);

  /* --- collage: the match card recedes, the other pieces gather around it --- */
  const centerK = eInOutCubic(seg(t, 25.0, 26.08));
  c2.style.opacity = '1';
  c2.style.transform = `translate3d(0,${sf(-86 * centerK + Math.sin(t * 0.7) * 1.1)}px,0) scale(${sf(lerp(1, 0.72, centerK))})`;
  c2.style.filter = 'none';

  for (const c of collage) {
    const p = eOutQuart(seg(t, c.start, c.start + 0.82));
    const drift = Math.sin(t * 0.85 + c.ph) * 2.2;
    c.el.style.opacity = sf(p);
    c.el.style.transform =
      `translate3d(${sf((1 - p) * c.sx + drift * 0.6)}px,${sf((1 - p) * c.sy + Math.cos(t * 0.7 + c.ph) * 2.0)}px,0) ` +
      `rotate(${sf(lerp(c.r0, c.r1, p) + (1 - p) * 0)}deg) scale(${sf(0.78 + 0.22 * p)})`;
    c.el.style.filter = p < 0.999 ? `blur(${sf((1 - p) * 8)}px)` : 'none';
  }

  /* soft sheen on the centre card as the camera pulls back */
  const c2s = eInOutSine(seg(t, 25.38, 26.12));
  if (c2s > 0 && c2s < 1) {
    c2Sheen.style.opacity = sf(Math.sin(Math.PI * c2s) * 0.78);
    c2Sheen.style.transform = `translate3d(${sf(lerp(-320, 560, c2s))}px,0,0) rotate(12deg)`;
  } else c2Sheen.style.opacity = '0';

  sweepPass(s6Sweep, t, 26.02, 26.84, 0.68, 10);

  const colOut = eInOutCubic(seg(t, 26.48, 27.2));
  s6Collage.style.opacity = sf(1 - colOut);
  s6Collage.style.transform =
    `translate3d(0,${sf(-26 * colOut)}px,0) scale(${sf(1 - 0.055 * colOut + 0.012 * eInOutSine(seg(t, 25.0, 26.55)))})`;
  s6Collage.style.filter = colOut > 0.001 ? `blur(${sf(colOut * 9)}px)` : 'none';

  /* --- brand lockup --- */
  const cardP = eOutQuart(seg(t, 26.92, 27.74));
  const tiltP = eOutCubic(seg(t, 26.92, 27.95));
  const driftP = eInOutSine(seg(t, 27.65, 30.0));

  s6BrandCard.style.opacity = sf(cardP);
  s6BrandCard.style.transform =
    `translate3d(0,${sf((1 - cardP) * 38)}px,0) rotateX(${sf((1 - tiltP) * 9)}deg) rotateY(${sf((1 - tiltP) * -4)}deg) ` +
    `scale(${sf(0.92 + 0.08 * cardP)})`;
  s6BrandCard.style.filter = cardP < 0.999 ? `blur(${sf((1 - cardP) * 7)}px)` : 'none';

  s6CardShadow.style.opacity = sf(cardP * 0.9);
  s6CardShadow.style.transform = `translate3d(0,${sf((1 - cardP) * 22)}px,0) scaleX(${sf(0.9 + 0.1 * cardP)})`;

  const shP = eInOutSine(seg(t, 27.62, 28.36));
  if (shP > 0 && shP < 1) {
    s6Sheen.style.opacity = sf(Math.sin(Math.PI * shP) * 0.82);
    s6Sheen.style.transform = `translate3d(${sf(lerp(-440, 800, shP))}px,0,0) rotate(12deg)`;
  } else s6Sheen.style.opacity = '0';

  const nameP = eOutQuart(seg(t, 27.5, 28.04));
  s6Name.style.opacity = sf(nameP);
  s6Name.style.transform = `translate3d(0,${sf((1 - nameP) * 18)}px,0)`;
  s6Name.style.filter = nameP < 0.999 ? `blur(${sf((1 - nameP) * 4)}px)` : 'none';

  const ruleP = eOutCubic(seg(t, 27.72, 28.2));
  s6Rule.style.opacity = sf(ruleP * 0.9);
  s6Rule.style.transform = `scaleX(${sf(ruleP)})`;

  const tl1P = eOutQuart(seg(t, 27.84, 28.46));
  s6Tl1.style.opacity = sf(tl1P);
  s6Tl1.style.transform = `translate3d(0,${sf((1 - tl1P) * 24)}px,0)`;
  s6Tl1.style.filter = tl1P < 0.999 ? `blur(${sf((1 - tl1P) * 5)}px)` : 'none';

  const tl2P = eOutQuart(seg(t, 28.04, 28.66));
  s6Tl2.style.opacity = sf(tl2P);
  s6Tl2.style.transform = `translate3d(0,${sf((1 - tl2P) * 26)}px,0)`;
  s6Tl2.style.filter = tl2P < 0.999 ? `blur(${sf((1 - tl2P) * 5)}px)` : 'none';

  s6Finale.style.transform = `translate3d(0,${sf(-6 * driftP)}px,0) scale(${sf(1 + 0.022 * driftP)})`;
}

/* ============================================================
   GLOBAL ORCHESTRATION
   ============================================================ */
function blend(a, b, t, t0, d = 0.34) {
  if (t <= t0 - d / 2) return a;
  if (t >= t0 + d / 2) return b;
  return lerp(a, b, smooth((t - (t0 - d / 2)) / d));
}

function drawGlobals(t) {
  /* vignette tuned per world */
  let v = 0.68;
  v = blend(v, 0.3, t, 5.0);
  v = blend(v, 0.72, t, 10.0);
  v = blend(v, 0.28, t, 15.0);
  v = blend(v, 0.6, t, 20.0);
  v = blend(v, 0.76, t, 25.0);
  vig.style.opacity = sf(v);
  grain.style.opacity = '0.068';

  /* liquid silver sweep across the opening → editorial cut */
  const lp = seg(t, 4.42, 5.58);
  if (lp > 0 && lp < 1) {
    liquid.style.opacity = '1';
    const off = lp < 0.5
      ? -1720 + 1720 * eInOutSine(lp * 2)
      : 1720 * eInOutSine((lp - 0.5) * 2);
    liquidG.setAttribute('transform', `translate(${off.toFixed(1)} ${(Math.sin(lp * Math.PI * 2) * 26).toFixed(1)})`);
  } else {
    liquid.style.opacity = '0';
  }

  /* warm light sweep on the bento → showcase dissolve */
  sweepPass(sweepGlobal, t, 19.68, 20.4, 0.55, 10);
}

function apply(t) {
  t = clamp(t, 0, DUR);

  const on = {
    s1: t < 5.0,
    s2: t >= 5.0 && t < 10.14,
    s3: t >= 9.7 && t < 15.5,
    s4: t >= 14.66 && t < 20.24,
    s5: t >= 19.7 && t < 25.0,
    s6: t >= 25.0
  };

  /* hide every scene first, then show and draw the active ones */
  for (const k in scenes) scenes[k].style.display = on[k] ? 'block' : 'none';

  if (on.s1) drawS1(t);
  if (on.s2) drawS2(t);
  if (on.s3) drawS3(t);
  if (on.s4) drawS4(t);
  if (on.s5) drawS5(t);
  if (on.s6) drawS6(t);
  drawGlobals(t);
}

/* ============================================================
   PLAYER + RENDER HOOKS
   ============================================================ */
const params = new URLSearchParams(location.search);
const isRender = params.has('render') || params.has('frame');
let currentT = clamp(parseFloat(params.get('t') || '0') || 0, 0, DUR);

const uiPlay = $('uiPlay'), uiScrub = $('uiScrub'), uiTime = $('uiTime'), uiSound = $('uiSound'), bgm = $('bgm');
let playing = false, raf = 0, lastNow = 0, soundOn = true;

function seek(t) {
  currentT = clamp(t, 0, DUR);
  apply(currentT);
  if (uiScrub) uiScrub.value = String(currentT);
  if (uiTime) uiTime.textContent = currentT.toFixed(1) + 's';
  return currentT;
}
window.__seek = seek;
window.__film = { duration: DUR, fps: 30 };

function fitStage() {
  const k = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
  document.documentElement.style.setProperty('--k', String(k));
}
window.addEventListener('resize', fitStage);

function setupUI() {
  document.body.classList.add('preview');
  uiPlay.addEventListener('click', () => {
    if (playing) {
      playing = false; cancelAnimationFrame(raf); bgm.pause(); uiPlay.textContent = 'Play';
      return;
    }
    if (currentT >= DUR - 0.03) seek(0);
    playing = true; uiPlay.textContent = 'Pause'; lastNow = performance.now();
    if (soundOn) { try { bgm.currentTime = currentT; } catch (e) {} bgm.play().catch(() => {}); }
    raf = requestAnimationFrame(tick);
  });
  uiScrub.addEventListener('input', () => {
    seek(parseFloat(uiScrub.value));
    if (playing && soundOn) { try { bgm.currentTime = currentT; } catch (e) {} }
  });
  uiSound.addEventListener('click', () => {
    soundOn = !soundOn;
    uiSound.textContent = soundOn ? 'Sound on' : 'Sound off';
    if (!soundOn) bgm.pause();
    else if (playing) { try { bgm.currentTime = currentT; } catch (e) {} bgm.play().catch(() => {}); }
  });
}

function tick(now) {
  if (!playing) return;
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  let nt = currentT + dt;
  if (nt >= DUR) { nt = DUR; playing = false; bgm.pause(); uiPlay.textContent = 'Play'; }
  seek(nt);
  if (playing) raf = requestAnimationFrame(tick);
}

async function boot() {
  fitStage();
  if (document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch (e) {} }
  const imgs = Array.from(document.images);
  await Promise.all(imgs.map((img) => (img.complete && img.naturalWidth ? Promise.resolve() : new Promise((res) => {
    img.addEventListener('load', res, { once: true });
    img.addEventListener('error', res, { once: true });
  }))));
  if (isRender) {
    document.body.classList.add('render');
    document.body.classList.remove('preview');
  } else {
    setupUI();
  }
  seek(currentT);
  window.__ready = true;
}

boot();
