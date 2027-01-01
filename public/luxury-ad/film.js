/* ============================================================
   AT Silver — Elegance in Every Detail. · v2 “Silver, Unframed”
   30 s · 9:16 · 30 fps. Everything is a pure function of time.
   ============================================================ */

const DUR = 30;
const $ = (id) => document.getElementById(id);

const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
const lerp = (a, b, x) => a + (b - a) * x;
const seg = (t, a, b) => clamp((t - a) / (b - a));
const eOutCubic = (x) => 1 - Math.pow(1 - clamp(x), 3);
const eOutQuart = (x) => 1 - Math.pow(1 - clamp(x), 4);
const eInCubic = (x) => Math.pow(clamp(x), 3);
const eOutExpo = (x) => { x = clamp(x); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); };
const eInOutCubic = (x) => { x = clamp(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eInOutSine = (x) => -(Math.cos(Math.PI * clamp(x)) - 1) / 2;
const fract = (x) => x - Math.floor(x);
const sf = (v) => (Number.isFinite(v) ? v.toFixed(2) : '0');

function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ---------------- key beats ---------------- */
const CUT_COVER = 6.875;     // cover → storm
const CUT_CHROME = 9.375;    // storm → chrome ring (match cut)
const CUT_PAPER = 14.375;    // chrome → atelier
const CUT_EDIT = 19.375;     // atelier → the edit
const CUT_POSTER = 24.375;   // the edit → poster finale
const BEAT = 0.625;

/* ---------------- refs ---------------- */
const scenes = { s1: $('s1'), s2: $('s2'), s3: $('s3'), s4: $('s4'), s5: $('s5'), s6: $('s6') };
const vig = $('vig'), grain = $('grain');

/* S1 */
const s1Chrome = $('s1Chrome'), s1ChromeG = $('s1ChromeG');
const s1Outline = $('s1Outline'), s1AT = $('s1AT'), s1Photo = $('s1Photo'), s1PhotoImg = $('s1PhotoImg');
const s1MicroL = $('s1MicroL'), s1Sweep = $('s1Sweep');
const s1Cream = $('s1Cream'), s1cSilver = $('s1cSilver'), s1cLogo = $('s1cLogo'), s1c925 = $('s1c925'), s1cSheen = $('s1cSheen'), s1cMq = $('s1cMq');
/* S2 */
const s2Sheet = $('s2Sheet'), s2Cover = $('s2Cover'), s2Storm = $('s2Storm'), s2Flash = $('s2Flash');
const s2Masthead = $('s2Masthead'), s2Choc = $('s2Choc'), s2CoverPhoto = $('s2CoverPhoto'), s2CoverImg = $('s2CoverImg');
const s2PhotoSheen = $('s2PhotoSheen'), s2CoverAT = $('s2CoverAT'), s2CoverMicro = $('s2CoverMicro');
const s2CoverLogo = $('s2CoverLogo'), s2CoverSilver = $('s2CoverSilver'), s2Sweep = $('s2Sweep');
const mastSpans = Array.from(s2Masthead.children);
const stormPanels = [$('st0'), $('st1'), $('st2'), $('st3')];
const st0Img = $('st0Img'), st1Img = $('st1Img'), st2Img = $('st2Img'), st3Img = $('st3Img');
const st0Type = $('st0Type'), st1Type = $('st1Type'), st2Type = $('st2Type'), st3Type = $('st3Type');
/* S3 */
const s3Bg = $('s3Bg'), s3Word = $('s3Word'), s3Word2 = $('s3Word2');
const s3RingWrap = $('s3RingWrap'), s3Ring = $('s3Ring'), s3RingOutline = $('s3RingOutline');
const s3Window = $('s3Window'), s3Sweep = $('s3Sweep'), s3Flash = $('s3Flash'), s3Index = $('s3Index'), s3SparkLayer = $('s3Sparks');
const s3CornerTL = scenes.s3.querySelector('.s3-corner-tl'), s3CornerTR = scenes.s3.querySelector('.s3-corner-tr');
const s3w = [$('s3w0'), $('s3w1'), $('s3w2'), $('s3w3')];
/* S4 */
const s4Sheet = $('s4Sheet'), s4BgType = $('s4BgType'), s4Outline = $('s4Outline'), s4Chrome = $('s4Chrome'), s4Sheen = $('s4Sheen'), s4Mq = $('s4Mq');
const clip3 = $('clip3'), clip3Img = $('clip3Img'), clip6 = $('clip6');
/* S5 */
const s5Wrap = $('s5Wrap'), s5Flash = $('s5Flash');
const s5A = $('s5A'), s5B = $('s5B'), s5C = $('s5C'), s5D = $('s5D');
const s5aImg = $('s5aImg'), s5aType = $('s5aType'), s5aRule = $('s5aRule'), s5aSweep = $('s5aSweep');
const s5bImg = $('s5bImg'), s5bType = $('s5bType'), s5b925 = $('s5b925'), s5bRule = $('s5bRule');
const s5cBig = $('s5cBig'), s5cL = $('s5cL'), s5cR = $('s5cR'), s5cTick = $('s5cTick');
const s5dImg = $('s5dImg'), s5dMq = $('s5dMq'), s5dSweep = $('s5dSweep'), s5dLogo = s5D.querySelector('.s5d-logo');
/* S6 */
const s6Sheet = $('s6Sheet'), s6Masthead = $('s6Masthead'), s6Logo = $('s6Logo'), s6Chrome = $('s6Chrome');
const s6TopRule = $('s6TopRule'), s6Side = $('s6Side'), s6BandMicro = $('s6BandMicro');
const s6c = [$('s6c0'), $('s6c1'), $('s6c2')], s6cImg = [$('s6c0Img'), $('s6c1Img'), $('s6c2Img')];
const s6Overline = $('s6Overline'), s6Rule2 = $('s6Rule2'), s6Tag1 = $('s6Tag1'), s6Tag2 = $('s6Tag2'), s6Sheen = $('s6Sheen'), s6Mq = $('s6Mq');
const s6TopL = s6Sheet.querySelector('.s6-top-l'), s6TopR = s6Sheet.querySelector('.s6-top-r');

/* ---------------- image helpers ---------------- */
function initFx() {
  document.querySelectorAll('img.fx').forEach((img) => {
    img.style.width = (img.naturalWidth || 1) + 'px';
    img.style.height = (img.naturalHeight || 1) + 'px';
  });
}
function fxSet(img, px, py, s, ox, oy) {
  const W = img.naturalWidth || 1, H = img.naturalHeight || 1;
  img.style.transform = `translate3d(${sf(ox - px * W * s)}px,${sf(oy - py * H * s)}px,0) scale(${sf(s)})`;
}
function fxCenter(img, px, py, s, dx = 0, dy = 0) {
  const W = img.naturalWidth || 1, H = img.naturalHeight || 1;
  img.style.transform = `translate3d(${sf(dx - px * W * s)}px,${sf(dy - py * H * s)}px,0) scale(${sf(s)})`;
}
function scrollMq(track, t, speed) {
  const frac = fract(t * speed);
  track.style.transform = `translate3d(${(-frac * 33.3333).toFixed(3)}%,0,0)`;
}
function sweepPass(el, t, a, b, peak = 0.55, rot = 9, x0 = -780, x1 = 1200) {
  if (t <= a || t >= b) { el.style.opacity = '0'; return; }
  const p = eInOutSine(seg(t, a, b));
  el.style.opacity = sf(Math.sin(Math.PI * p) * peak);
  el.style.transform = `translate3d(${sf(lerp(x0, x1, p))}px,0,0) rotate(${rot}deg)`;
}
function hitFlash(t, edges, dur = 0.075, peak = 0.85) {
  for (const e of edges) {
    const d = t - e;
    if (d >= 0 && d < dur) return sf((1 - d / dur) * peak);
  }
  return '0';
}

/* ============================================================
   GENERATED LAYERS
   ============================================================ */
function makeDust(container, count, seed) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div'); el.className = 'dust';
    const size = lerp(3.5, 11, Math.pow(r(), 1.7));
    el.style.width = size + 'px'; el.style.height = size + 'px';
    container.appendChild(el);
    arr.push({ el, x: lerp(-30, 1110, r()), y: lerp(0, 1920, r()), vy: lerp(7, 22, r()), amp: lerp(10, 34, r()), sp: lerp(0.18, 0.5, r()), ph: r() * Math.PI * 2, base: lerp(0.18, 0.7, r()) });
  }
  return arr;
}
function updateDust(arr, t, env) {
  for (const p of arr) {
    let y = (p.y - t * p.vy) % 1980; if (y < 0) y += 1980; y -= 30;
    const x = p.x + Math.sin(t * p.sp + p.ph) * p.amp;
    p.el.style.opacity = sf(clamp(env * p.base * (0.5 + 0.5 * Math.sin(t * p.sp * 2.1 + p.ph * 3.1))));
    p.el.style.transform = `translate3d(${sf(x)}px,${sf(y)}px,0) scale(${sf(1 + 0.25 * Math.sin(t * 0.6 + p.ph))})`;
  }
}
function makeBokeh(container, count, seed, opt) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div'); el.className = 'bokeh';
    const size = lerp(opt.min, opt.max, Math.pow(r(), 1.4));
    el.style.width = el.style.height = size + 'px';
    el.style.left = lerp(opt.x0, opt.x1, r()) + 'px';
    el.style.top = lerp(opt.y0, opt.y1, r()) + 'px';
    container.appendChild(el);
    arr.push({ el, ampX: lerp(10, 34, r()), ampY: lerp(8, 26, r()), sp: lerp(0.1, 0.3, r()), ph: r() * Math.PI * 2, base: lerp(opt.opMin, opt.opMax, r()) });
  }
  return arr;
}
function updateBokeh(arr, t, factor = 1) {
  for (const b of arr) {
    const dx = Math.sin(t * b.sp + b.ph) * b.ampX;
    const dy = Math.cos(t * b.sp * 0.8 + b.ph * 1.3) * b.ampY;
    b.el.style.opacity = sf(clamp(b.base * factor * (0.74 + 0.26 * Math.sin(t * b.sp * 1.6 + b.ph))));
    b.el.style.transform = `translate3d(${sf(dx)}px,${sf(dy)}px,0) scale(${sf(1 + 0.04 * Math.sin(t * b.sp + b.ph * 2))})`;
  }
}
function makeSparks(container, count, seed, cx, cy) {
  const r = rng(seed), arr = [];
  for (let i = 0; i < count; i++) {
    const el = document.createElement('div'); el.className = 'spark';
    const ang = r() * Math.PI * 2, radius = lerp(70, 330, Math.sqrt(r()));
    el.style.left = (cx + Math.cos(ang) * radius) + 'px';
    el.style.top = (cy + Math.sin(ang) * radius) + 'px';
    const size = lerp(24, 78, Math.pow(r(), 2));
    el.style.width = size + 'px'; el.style.height = size + 'px';
    el.style.margin = `${-size / 2}px 0 0 ${-size / 2}px`;
    container.appendChild(el);
    arr.push({ el, period: lerp(1.1, 1.8, r()), off: r(), rot0: r() * 360 });
  }
  return arr;
}
function updateSparks(arr, t, env, t0 = 12.4) {
  for (const s of arr) {
    const local = fract((t - t0) / s.period + s.off);
    let p = 0, o = 0;
    if (local < 0.42) { p = local / 0.42; o = Math.pow(Math.sin(Math.PI * p), 1.5); }
    s.el.style.opacity = sf(clamp(o * env));
    s.el.style.transform = `rotate(${sf(s.rot0 + p * 110)}deg) scale(${sf(0.3 + 1.15 * Math.sin(Math.PI * p))})`;
  }
}

const s1Bokeh = makeBokeh($('s1Bokeh'), 7, 1907, { min: 90, max: 280, x0: -80, x1: 1000, y0: 80, y1: 1800, opMin: 0.05, opMax: 0.15 });
const s3Bokeh = makeBokeh($('s3Bokeh'), 12, 4112, { min: 50, max: 200, x0: -60, x1: 1000, y0: 80, y1: 1820, opMin: 0.06, opMax: 0.2 });
const s1Dust = makeDust($('s1Dust'), 24, 9173);
const s3Sparks = makeSparks(s3SparkLayer, 14, 3271, 540, 905);

/* ============================================================
   S1 CHROME RIBBON PATH
   ============================================================ */
(function buildS1Chrome() {
  const N = 46, y0 = -120, y1 = 2060, dy = (y1 - y0) / N;
  const ys = []; for (let i = 0; i <= N; i++) ys.push(y0 + dy * i);
  const xl = (y) => 40 + 112 * Math.sin(y / 186 + 0.5) + 40 * Math.sin(y / 68 + 1.2);
  const xr = (y) => 700 + 132 * Math.sin(y / 158 + 2.1) + 46 * Math.sin(y / 63 + 0.4);
  let d = `M ${xl(ys[0]).toFixed(1)} ${ys[0].toFixed(1)}`;
  for (let i = 1; i <= N; i++) d += ` L ${xl(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  for (let i = N; i >= 0; i--) d += ` L ${xr(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  d += ' Z';
  $('s1ChromeBand').setAttribute('d', d);
  $('s1ChromeShadow').setAttribute('d', d);
  $('s1ChromeShadow').setAttribute('transform', 'translate(52 0)');
  let e = '';
  for (let i = 0; i <= N; i++) e += `${i ? ' L' : 'M'} ${xl(ys[i]).toFixed(1)} ${ys[i].toFixed(1)}`;
  for (let i = N; i >= 0; i--) e += ` L ${(xl(ys[i]) + 34 + 11 * Math.sin(ys[i] / 42)).toFixed(1)} ${ys[i].toFixed(1)}`;
  $('s1ChromeEdge').setAttribute('d', e + ' Z');
})();

/* ============================================================
   01 · COLD OPEN  (0 – 4.375)
   ============================================================ */
function drawS1(t) {
  const chromeIn = eOutExpo(seg(t, 0.0, 1.05));
  const chromeOut = eInCubic(seg(t, 1.5, 2.5));
  const cx = lerp(-1680, -250, chromeIn) + chromeOut * 1720;
  s1ChromeG.setAttribute('transform', `translate(${sf(cx)} ${sf(Math.sin(t * 0.8) * 18)} )`);
  s1Chrome.style.opacity = sf(1 - 0.25 * chromeOut);

  s1Outline.style.transform = `translate3d(${sf(lerp(560, -1090, eInOutSine(seg(t, 0, 3.5))))}px,0,0) rotate(-3deg)`;
  s1Outline.style.opacity = sf(eOutCubic(seg(t, 0.0, 0.45)));

  const atP = eOutExpo(seg(t, 0.5, 1.08));
  const atDrift = eInOutSine(seg(t, 1.15, 2.5));
  s1AT.style.opacity = sf(eOutCubic(seg(t, 0.48, 0.76)));
  s1AT.style.transform = `translate3d(${sf((1 - atP) * -140 + atDrift * 18)}px,${sf((1 - atP) * 84 - atDrift * 14)}px,0) scale(${sf(1.28 - 0.28 * atP + 0.018 * atDrift)})`;
  s1AT.style.filter = atP < 0.999 ? `blur(${sf((1 - atP) * 16)}px)` : 'none';

  const phP = eOutExpo(seg(t, 0.98, 1.55));
  s1Photo.style.opacity = sf(eOutCubic(seg(t, 0.94, 1.22)));
  s1Photo.style.transform = `translate3d(${sf((1 - phP) * 440)}px,0,0)`;
  fxSet(s1PhotoImg, 0.68, 0.5, 2.35 + 0.06 * eInOutSine(seg(t, 1.0, 2.6)), 215, 960);

  s1MicroL.style.opacity = sf(eOutCubic(seg(t, 0.35, 0.75)));
  updateBokeh(s1Bokeh, t, 1);
  updateDust(s1Dust, t, eOutCubic(seg(t, 0.1, 1.0)) * (1 - 0.6 * eInOutCubic(seg(t, 2.0, 2.6))));
  sweepPass(s1Sweep, t, 1.16, 1.96, 0.6, 11, -660, 1160);

  /* cream sheet with the original logo rises over the dark stage */
  const shP = eInOutCubic(seg(t, 2.02, 2.7));
  s1Cream.style.transform = `translate3d(0,${sf((1 - shP) * 2040)}px,0)`;

  const logoP = eOutExpo(seg(t, 2.5, 3.12));
  s1cLogo.style.opacity = sf(eOutCubic(seg(t, 2.5, 2.82)));
  s1cLogo.style.transform = `translate3d(0,${sf((1 - logoP) * 44)}px,0) rotate(${sf(-5 + 3.6 * logoP)}deg) scale(${sf(0.86 + 0.14 * logoP)})`;
  s1cLogo.style.filter = logoP < 0.999 ? `blur(${sf((1 - logoP) * 8)}px)` : 'none';

  const oP = eOutCubic(seg(t, 2.74, 3.34));
  s1c925.style.opacity = sf(oP * 0.96);
  s1c925.style.transform = `translate3d(${sf((1 - oP) * 90)}px,0,0)`;
  s1cSilver.style.transform = `translate3d(${sf(eInOutSine(seg(t, 2.6, 4.2)) * -18)}px,0,0)`;

  scrollMq(s1cMq, t, 0.05);
  sweepPass(s1cSheen, t, 3.16, 3.95, 0.55, 10, -720, 1180);
}

/* ============================================================
   02 · THE COVER / EDITORIAL STORM  (4.375 – 9.375)
   ============================================================ */
function drawS2(t) {
  const enterP = eOutExpo(seg(t, 4.05, 4.5));
  s2Sheet.style.transform = `translate3d(0,${sf((1 - enterP) * 2040)}px,0)`;

  const inStorm = t >= CUT_COVER;

  if (!inStorm) {
    s2Cover.style.display = 'block';
    s2Storm.style.display = 'none';

    for (let k = 0; k < mastSpans.length; k++) {
      const p = eOutExpo(seg(t, 4.12 + k * 0.032, 4.66 + k * 0.032));
      mastSpans[k].style.transform = `translate3d(${sf((1 - p) * 110)}px,0,0) skewX(${sf((1 - p) * 9)}deg)`;
      mastSpans[k].style.opacity = sf(eOutCubic(seg(t, 4.08 + k * 0.032, 4.4 + k * 0.032)));
    }

    const chocP = eOutQuart(seg(t, 4.22, 4.82));
    s2Choc.style.opacity = sf(chocP);
    s2Choc.style.transform = `translate3d(${sf((1 - chocP) * 380)}px,${sf((1 - chocP) * 160)}px,0) rotate(2.2deg)`;

    const photoP = eOutExpo(seg(t, 4.3, 4.96));
    s2CoverPhoto.style.opacity = sf(eOutCubic(seg(t, 4.27, 4.55)));
    s2CoverPhoto.style.transform = `translate3d(${sf((1 - photoP) * 520)}px,0,0) rotate(${sf(-3.2 + (1 - photoP) * 11)}deg)`;
    fxSet(s2CoverImg, 0.68, 0.48, 1.82 + 0.06 * eInOutSine(seg(t, 4.8, 6.9)), 322, 582);

    const sh1 = eInOutSine(seg(t, 5.32, 6.06));
    if (sh1 > 0 && sh1 < 1) {
      s2PhotoSheen.style.opacity = sf(Math.sin(Math.PI * sh1) * 0.85);
      s2PhotoSheen.style.transform = `translate3d(${sf(lerp(-460, 500, sh1))}px,0,0) rotate(8deg)`;
    } else s2PhotoSheen.style.opacity = '0';

    const atP = eOutExpo(seg(t, 4.5, 5.02));
    s2CoverAT.style.opacity = sf(eOutCubic(seg(t, 4.45, 4.74)));
    s2CoverAT.style.transform = `translate3d(${sf((1 - atP) * -150)}px,0,0) scale(${sf(1.12 - 0.12 * atP)})`;

    s2CoverMicro.style.opacity = sf(eOutCubic(seg(t, 4.8, 5.14)));

    const logoP = eOutExpo(seg(t, 4.92, 5.38));
    s2CoverLogo.style.opacity = sf(eOutCubic(seg(t, 4.9, 5.16)));
    s2CoverLogo.style.transform = `translate3d(0,${sf((1 - logoP) * 46)}px,0) rotate(${sf(-4.5 + 2.5 * logoP)}deg) scale(${sf(0.88 + 0.12 * logoP)})`;

    const silP = eOutExpo(seg(t, 5.1, 5.64));
    s2CoverSilver.style.opacity = sf(silP);
    s2CoverSilver.style.transform = `translate3d(${sf((1 - silP) * -130)}px,0,0) rotate(-6deg) scale(${sf(1.04 - 0.04 * silP)})`;
    s2CoverSilver.style.left = `${sf(260 + (1 - silP) * -130)}px`;

    sweepPass(s2Sweep, t, 5.42, 6.2, 0.68, 10, -720, 1180);

    const outP = eInOutCubic(seg(t, 6.44, 6.86));
    s2Cover.style.opacity = sf(1 - 0.96 * outP);
    s2Cover.style.transform = `translate3d(${sf(-220 * outP)}px,0,0) scale(${sf(1 + 0.075 * outP)})`;
    s2Flash.style.opacity = '0';
  } else {
    s2Cover.style.display = 'none';
    s2Storm.style.display = 'block';

    const step = clamp(Math.floor((t - CUT_COVER) / BEAT), 0, 3);
    for (let i = 0; i < 4; i++) {
      const el = stormPanels[i];
      if (i !== step) { el.style.display = 'none'; continue; }
      el.style.display = 'block';
      const start = CUT_COVER + BEAT * i;
      const local = clamp((t - start) / BEAT, 0, 1);
      el.style.transform = `scale(${sf(1 + 0.018 * local)})`;
    }

    const l0 = clamp((t - CUT_COVER) / BEAT, 0, 1);
    fxSet(st0Img, 0.50, 0.62, 1.95 + 0.06 * l0, 540, 900 + 22 * l0);
    st0Type.style.transform = `translate3d(${sf(lerp(70, -16, eOutCubic(l0)))}px,0,0)`;
    st0Type.style.opacity = sf(eOutCubic(seg(l0, 0.0, 0.25)));

    const l1 = clamp((t - (CUT_COVER + BEAT)) / BEAT, 0, 1);
    fxSet(st1Img, 0.60, 0.50, 1.72 + 0.07 * l1, 600, 960 - 18 * l1);
    st1Type.style.transform = `translate3d(${sf(lerp(70, -70, l1))}px,0,0) rotate(-4deg)`;
    st1Type.style.opacity = sf(eOutCubic(seg(l1, 0.0, 0.25)));

    const l2 = clamp((t - (CUT_COVER + BEAT * 2)) / BEAT, 0, 1);
    fxSet(st2Img, 0.525, 0.65, 2.05 + 0.06 * l2, 540, 940 - 16 * l2);
    st2Type.style.transform = `translate3d(${sf(lerp(60, -40, l2))}px,0,0) rotate(-5deg)`;
    st2Type.style.opacity = sf(eOutCubic(seg(l2, 0.0, 0.25)));

    const l3 = clamp((t - (CUT_COVER + BEAT * 3)) / BEAT, 0, 1);
    fxCenter(st3Img, 0.692, 0.638, 3.6);
    st3Type.style.transform = `translate3d(${sf(lerp(50, -90, l3))}px,0,0)`;
    st3Type.style.opacity = sf(eOutCubic(seg(l3, 0.0, 0.25)));

    s2Flash.style.opacity = hitFlash(t, [CUT_COVER, CUT_COVER + BEAT, CUT_COVER + BEAT * 2, CUT_COVER + BEAT * 3], 0.075, 0.88);
  }
}

/* ============================================================
   03 · CHROME OBJECTS  (9.375 – 14.375)
   ============================================================ */
const S3_PRODS = [
  { img: s3w[0], px: 0.692, py: 0.638, s: 3.6, beat: CUT_CHROME },
  { img: s3w[1], px: 0.50, py: 0.60, s: 1.12, beat: 10.625 },
  { img: s3w[2], px: 0.525, py: 0.635, s: 1.15, beat: 11.25 },
  { img: s3w[3], px: 0.70, py: 0.668, s: 3.0, beat: 11.875 }
];

function drawS3(t) {
  /* window: starts as the full frame (match cut) and closes around the pendant */
  const closeP = eInOutCubic(seg(t, CUT_CHROME, 10.05));
  const openP = eInOutCubic(seg(t, 12.45, 13.05));
  const size = t < 12.45 ? lerp(2400, 720, closeP) : lerp(720, 2400, openP);
  s3Window.style.width = sf(size) + 'px';
  s3Window.style.height = sf(size) + 'px';
  s3Window.style.marginLeft = sf(-size / 2) + 'px';
  s3Window.style.marginTop = sf(-size / 2) + 'px';

  /* active product */
  let idx = 0;
  if (t >= 11.875) idx = 3;
  else if (t >= 11.25) idx = 2;
  else if (t >= 10.625) idx = 1;

  for (let i = 0; i < 4; i++) s3w[i].style.display = i === idx ? 'block' : 'none';

  const p = S3_PRODS[idx];
  const age = t - p.beat;
  let appear, punch, sc, dx = 0, dy = 0;
  if (idx === 3) {
    appear = 1;
    punch = 1;
    if (t < 12.45) sc = p.s;
    else if (t < 13.05) sc = lerp(3.0, 4.35, eInOutCubic(seg(t, 12.45, 13.05)));
    else sc = 4.35 + 0.12 * eInOutSine(seg(t, 13.05, 14.4));
    dy = -16 * eInOutSine(seg(t, 13.05, 14.3));
    dx = -10 * eInOutSine(seg(t, 13.05, 14.3));
  } else {
    appear = eOutCubic(seg(age, 0, 0.16));
    punch = 1 + 0.085 * (1 - eOutCubic(seg(age, 0, 0.32)));
    sc = p.s * punch;
  }
  p.img.style.opacity = sf(appear);
  fxCenter(p.img, p.px, p.py, sc, dx, dy);

  /* chrome ring: reveals around the pendant, then expands away with the macro */
  const ringIn = eOutCubic(seg(t, 9.72, 10.14));
  const ringOut = eInOutCubic(seg(t, 12.45, 13.0));
  let bonus = 0;
  for (const sw of [10.625, 11.25, 11.875]) bonus += 24 * eOutCubic(seg(t, sw, sw + 0.42));
  const angle = 34 + (t - CUT_CHROME) * 46 + bonus;
  const ringOp = ringIn * (1 - ringOut);
  const ringScale = lerp(1.24, 1, eOutExpo(seg(t, 9.72, 10.22))) + 0.045 * Math.sin(Math.PI * clamp((t - 10.625) / 0.42)) * (t < 12.4 ? 1 : 0) + 0.55 * ringOut;
  s3RingWrap.style.opacity = sf(ringOp);
  s3RingWrap.style.transform = `scale(${sf(ringScale)})`;
  s3Ring.style.transform = `rotate(${sf(angle)}deg)`;
  s3RingOutline.style.transform = `rotate(${sf(-angle * 0.55)}deg) scale(${sf(1 + 0.02 * Math.sin(t * 2.2))})`;

  /* type & atmosphere */
  s3Bg.style.display = 'block';
  const slide = eInOutSine(seg(t, CUT_CHROME, 14.2));
  s3Word.style.transform = `translate3d(${sf(lerp(260, -520, slide))}px,0,0)`;
  s3Word2.style.transform = `translate3d(${sf(lerp(-70, 110, slide))}px,0,0)`;
  updateBokeh(s3Bokeh, t, t > 13.0 ? 0.7 : 1);

  const swapFlash = hitFlash(t, [10.625, 11.25, 11.875], 0.07, 0.5);
  s3Flash.style.opacity = swapFlash;

  const label = idx === 0 ? '01 / 04' : idx === 1 ? '02 / 04' : idx === 2 ? '03 / 04' : '04 / 04';
  if (s3Index.textContent !== label) s3Index.textContent = label;
  const labOp = sf(eOutCubic(seg(t, 9.44, 9.98)) * 0.86);
  s3CornerTL.style.opacity = labOp; s3CornerTR.style.opacity = labOp; s3Index.style.opacity = labOp;

  /* sweeps */
  if (t > 9.95 && t < 10.72) sweepPass(s3Sweep, t, 9.95, 10.72, 0.55, 10, -680, 1180);
  else if (t > 12.95 && t < 13.8) sweepPass(s3Sweep, t, 12.95, 13.8, 0.6, 10, -680, 1180);
  else s3Sweep.style.opacity = '0';

  /* diamond glints around the sapphire macro */
  const spEnv = eOutCubic(seg(t, 12.85, 13.25)) * (1 - eInOutCubic(seg(t, 13.9, 14.25)));
  s3SparkLayer.style.opacity = '1';
  updateSparks(s3Sparks, t, spEnv, 12.5);
}

/* ============================================================
   04 · ATELIER / DECONSTRUCTED COLLAGE  (14.375 – 19.375)
   ============================================================ */
const clips = [
  { el: $('clip1'), img: $('clip1Img'), start: 14.48, baseRot: -2.2, inX: -120, inY: 140, inRot: -9, dx: -7, dy: -8, dr: -0.5, fx: [0.68, 0.48, 1.9, 274, 394], zoom: 0.06 },
  { el: $('clip2'), img: $('clip2Img'), start: 14.76, baseRot: 4.2, inX: 130, inY: -110, inRot: 10, dx: 6, dy: -5, dr: 0.6, fx: [0.50, 0.61, 0.51, 211, 189], zoom: 0.05 },
  { el: clip3, img: clip3Img, start: 15.08, baseRot: 0, inX: 150, inY: 90, inRot: 18, dx: 5, dy: 5, dr: 8, fx: [0.525, 0.635, 0.62, 0, 0], zoom: 0.06, center: true },
  { el: $('clip4'), img: $('clip4Img'), start: 15.36, baseRot: 2.0, inX: -110, inY: 160, inRot: -8, dx: -5, dy: 6, dr: -0.6, fx: [0.68, 0.64, 0.85, 229, 176], zoom: 0.06 },
  { el: $('clip5'), img: $('clip5Img'), start: 15.68, baseRot: -2.4, inX: 130, inY: 170, inRot: 8, dx: 6, dy: 5, dr: 0.5, fx: [0, 0, 0.42, -42, -8], zoom: 0.05 },
  { el: clip6, img: null, start: 16.04, baseRot: -4, inX: 0, inY: 130, inRot: 10, dx: 0, dy: 5, dr: 1.2, zoom: 0 }
];

function drawS4(t) {
  const enterP = eInOutCubic(seg(t, 13.98, 14.55));
  const exitP = eOutExpo(seg(t, 18.95, 19.45));
  s4Sheet.style.transform =
    `translate3d(${sf(-300 * exitP)}px,${sf((1 - enterP) * 2040)}px,0) scale(${sf(1 - 0.035 * exitP)})`;

  const drift = eInOutSine(seg(t, 15.0, 19.2));

  s4BgType.style.transform = `translate3d(${sf(lerp(34, -34, drift))}px,0,0)`;
  s4Outline.style.transform = `translate3d(${sf(lerp(-24, 24, drift))}px,0,0)`;

  const chP = eInOutSine(seg(t, 16.4, 17.4));
  if (chP > 0 && chP < 1) s4Chrome.style.opacity = sf(Math.sin(Math.PI * chP) * 0.95);
  else s4Chrome.style.opacity = chP >= 1 ? '0.9' : '0';
  s4Chrome.style.transform = `translate3d(${sf(lerp(-520, 380, eInOutSine(seg(t, 15.9, 17.4))))}px,0,0) rotate(-32deg)`;

  for (const c of clips) {
    const p = eOutExpo(seg(t, c.start, c.start + 0.5));
    c.el.style.display = 'block';
    c.el.style.opacity = sf(eOutCubic(seg(t, c.start, c.start + 0.2)));
    c.el.style.transform =
      `translate3d(${sf((1 - p) * c.inX + c.dx * drift)}px,${sf((1 - p) * c.inY + c.dy * drift)}px,0) ` +
      `rotate(${sf(c.baseRot + (1 - p) * c.inRot + c.dr * drift)}deg) scale(${sf(0.9 + 0.1 * p)})`;

    if (c.img) {
      const z = 1 + c.zoom * drift;
      if (c.center) fxCenter(c.img, c.fx[0], c.fx[1], c.fx[2] * z);
      else fxSet(c.img, c.fx[0], c.fx[1], c.fx[2] * z, c.fx[3], c.fx[4]);
    }
  }

  scrollMq(s4Mq, t, 0.055);
  sweepPass(s4Sheen, t, 16.72, 17.72, 0.66, 9, -760, 1220);
}

/* ============================================================
   05 · THE EDIT  (19.375 – 24.375)
   ============================================================ */
const S5_A_END = 20.625, S5_B_END = 21.875, S5_C_END = 23.125;

function drawS5(t) {
  const enterP = eOutExpo(seg(t, 18.95, 19.45));
  s5Wrap.style.transform = `translate3d(${sf((1 - enterP) * 1080)}px,0,0)`;

  const showA = t < S5_A_END;
  const showB = t >= S5_A_END && t < S5_B_END;
  const showC = t >= S5_B_END && t < S5_C_END;
  const showD = t >= S5_C_END;
  s5A.style.display = showA ? 'block' : 'none';
  s5B.style.display = showB ? 'block' : 'none';
  s5C.style.display = showC ? 'block' : 'none';
  s5D.style.display = showD ? 'block' : 'none';

  if (showA) {
    const local = clamp((t - CUT_EDIT) / (S5_A_END - CUT_EDIT), 0, 1);
    const p = eOutExpo(seg(t, 19.42, 19.88));
    fxSet(s5aImg, 0.60, 0.50, 1.8 + 0.08 * eInOutSine(seg(t, CUT_EDIT, 20.7)), 330, 960 - 22 * local);
    s5aType.style.opacity = sf(eOutCubic(seg(t, 19.42, 19.7)));
    s5aType.style.transform = `translate3d(0,${sf((1 - p) * 54 - 8 * local)}px,0)`;
    s5aRule.style.opacity = sf(eOutCubic(seg(t, 19.6, 19.85)));
    s5aRule.style.transform = `scaleX(${sf(eOutExpo(seg(t, 19.6, 20.02)))})`;
    sweepPass(s5aSweep, t, 19.78, 20.48, 0.55, 10, -680, 1160);
  }

  if (showB) {
    const local = clamp((t - S5_A_END) / (S5_B_END - S5_A_END), 0, 1);
    const p = eOutExpo(seg(t, S5_A_END + 0.02, S5_A_END + 0.42));
    fxSet(s5bImg, 0.692, 0.638, 3.0 - 0.08 * local, 310, 1000 - 16 * local);
    s5bType.style.opacity = sf(eOutCubic(seg(t, S5_A_END + 0.02, S5_A_END + 0.28)));
    s5bType.style.transform = `translate3d(${sf((1 - p) * -150 + 18 * local)}px,0,0) scale(${sf(1.03 - 0.03 * p)})`;
    s5b925.style.transform = `translate3d(${sf(lerp(70, -40, local))}px,0,0)`;
    s5b925.style.opacity = sf(eOutCubic(seg(t, S5_A_END + 0.05, S5_A_END + 0.35)));
    s5bRule.style.transform = `scaleX(${sf(eOutExpo(seg(t, S5_A_END + 0.08, S5_A_END + 0.5)))})`;
  }

  if (showC) {
    const local = clamp((t - S5_B_END) / (S5_C_END - S5_B_END), 0, 1);
    const pL = eOutExpo(seg(t, S5_B_END + 0.02, S5_B_END + 0.42));
    const pR = eOutExpo(seg(t, S5_B_END + 0.1, S5_B_END + 0.5));
    const lEl = s5C.querySelector('.s5c-panel.left'), rEl = s5C.querySelector('.s5c-panel.right');
    lEl.style.transform = `translate3d(0,${sf((1 - pL) * -70)}px,0) scale(${sf(1.03 - 0.03 * pL)})`;
    rEl.style.transform = `translate3d(0,${sf((1 - pR) * 80)}px,0) scale(${sf(1.03 - 0.03 * pR)})`;
    fxSet(s5cL, 0.38, 0.64, 1.9 + 0.05 * local, 222, 620 - 20 * local);
    fxSet(s5cR, 0.68, 0.48, 1.75 + 0.05 * local, 222, 620 - 20 * local);
    s5cBig.style.transform = `translate3d(${sf(lerp(80, -60, local))}px,0,0)`;
    s5cTick.style.transform = `translate3d(0,${sf(-30 - local * 430)}px,0)`;
  }

  if (showD) {
    const local = clamp((t - S5_C_END) / (CUT_POSTER - S5_C_END), 0, 1);
    fxSet(s5dImg, 0.70, 0.668, 4.2 + 0.18 * local, 540, 980 - 12 * local);
    scrollMq(s5dMq, t, 0.08);
    s5dLogo.style.opacity = sf(eOutCubic(seg(t, S5_C_END + 0.16, S5_C_END + 0.5)));
    s5dLogo.style.transform = `translate3d(0,${sf((1 - eOutExpo(seg(t, S5_C_END + 0.16, S5_C_END + 0.55))) * 36)}px,0) rotate(-2deg)`;
    sweepPass(s5dSweep, t, S5_C_END + 0.3, S5_C_END + 1.02, 0.55, 10, -680, 1180);
  }

  s5Flash.style.opacity = hitFlash(t, [S5_A_END, S5_B_END, S5_C_END], 0.075, 0.9);
}

/* ============================================================
   06 · POSTER FINALE  (24.375 – 30)
   ============================================================ */
const s6cards = [
  { el: s6c[0], img: s6cImg[0], start: 25.62, finalRot: -3.5, inX: -150, inY: 150, inRot: -13, fx: [0.50, 0.64, 0.42, 0], z: 0.015 },
  { el: s6c[1], img: s6cImg[1], start: 25.28, finalRot: 0, inX: 0, inY: 210, inRot: 7, fx: [0.68, 0.48, 1.25], z: 0.05 },
  { el: s6c[2], img: s6cImg[2], start: 25.9, finalRot: 3.5, inX: 150, inY: 150, inRot: 13, fx: [0.525, 0.635, 0.52, 0], z: 0.015 }
];

function drawS6(t) {
  const enterP = eOutQuart(seg(t, 24.02, 24.5));
  const drift = eInOutSine(seg(t, 27.6, 30.0));
  s6Sheet.style.transform = `translate3d(0,${sf((1 - enterP) * 2040)}px,0) scale(${sf(1 + 0.022 * drift)})`;

  const topOp = eOutCubic(seg(t, 24.16, 24.5));
  s6TopL.style.opacity = sf(topOp); s6TopR.style.opacity = sf(topOp);
  s6TopRule.style.opacity = sf(topOp);
  s6TopRule.style.transform = `scaleX(${sf(eOutExpo(seg(t, 24.18, 24.74)))})`;

  const mP = eOutExpo(seg(t, 24.16, 24.9));
  s6Masthead.style.opacity = sf(eOutCubic(seg(t, 24.12, 24.38)));
  s6Masthead.style.transform = `translate3d(${sf((1 - mP) * 430 - 10 * drift)}px,0,0) skewX(${sf((1 - mP) * 8)}deg)`;

  const lP = eOutExpo(seg(t, 24.56, 25.2));
  s6Logo.style.opacity = sf(eOutCubic(seg(t, 24.54, 24.84)));
  s6Logo.style.transform = `translate3d(0,${sf((1 - lP) * 70)}px,0) rotate(${sf(lerp(-9, -1.2, lP))}deg) scale(${sf(0.88 + 0.12 * lP)})`;
  s6Logo.style.filter = lP < 0.985 ? `blur(${sf((1 - lP) * 8)}px)` : 'none';

  s6Side.style.opacity = sf(eOutCubic(seg(t, 24.86, 25.3)) * 0.85);

  /* chrome ribbon passes behind the photo band */
  const chP = seg(t, 25.58, 26.62);
  if (chP > 0 && chP < 1) {
    s6Chrome.style.opacity = sf(Math.sin(Math.PI * chP) * 0.95);
    s6Chrome.style.transform = `translate3d(${sf(lerp(-520, 420, eInOutSine(chP)))}px,0,0) rotate(-16deg)`;
  } else s6Chrome.style.opacity = '0';

  /* photo triptych */
  for (const c of s6cards) {
    const p = eOutExpo(seg(t, c.start, c.start + 0.5));
    c.el.style.opacity = sf(eOutCubic(seg(t, c.start, c.start + 0.2)));
    c.el.style.transform =
      `translate3d(${sf((1 - p) * c.inX)}px,${sf((1 - p) * c.inY + Math.sin(t * 0.8 + c.start) * 2)}px,0) ` +
      `rotate(${sf(c.finalRot + (1 - p) * c.inRot)}deg) scale(${sf(0.8 + 0.2 * p)})`;
    fxCenter(c.img, c.fx[0], c.fx[1], c.fx[2] + c.z * drift);
  }

  s6BandMicro.style.opacity = sf(eOutCubic(seg(t, 26.54, 26.9)) * 0.9);
  s6Overline.style.opacity = sf(eOutCubic(seg(t, 26.52, 26.86)));
  s6Rule2.style.opacity = sf(eOutCubic(seg(t, 26.62, 26.9)));
  s6Rule2.style.transform = `scaleX(${sf(eOutExpo(seg(t, 26.62, 27.12)))})`;

  const t1P = eOutExpo(seg(t, 26.9, 27.5));
  s6Tag1.style.opacity = sf(eOutCubic(seg(t, 26.9, 27.2)));
  s6Tag1.style.transform = `translate3d(0,${sf((1 - t1P) * 34)}px,0)`;
  s6Tag1.style.filter = t1P < 0.985 ? `blur(${sf((1 - t1P) * 6)}px)` : 'none';

  const t2P = eOutExpo(seg(t, 27.25, 27.92));
  s6Tag2.style.opacity = sf(eOutCubic(seg(t, 27.25, 27.58)));
  s6Tag2.style.transform = `translate3d(0,${sf((1 - t2P) * 40)}px,0) scale(${sf(1.06 - 0.06 * t2P)})`;
  s6Tag2.style.filter = t2P < 0.985 ? `blur(${sf((1 - t2P) * 7)}px)` : 'none';

  scrollMq(s6Mq, t, 0.045);
  sweepPass(s6Sheen, t, 27.86, 28.62, 0.7, 9, -760, 1220);
}

/* ============================================================
   ORCHESTRATION
   ============================================================ */
function apply(t) {
  t = clamp(t, 0, DUR);

  const on = {
    s1: t < 4.62,
    s2: t >= 4.05 && t < 9.375,
    s3: t >= 9.375 && t < 14.62,
    s4: t >= 13.96 && t < 19.56,
    s5: t >= 18.94 && t < 24.56,
    s6: t >= 24.0
  };
  for (const k in scenes) scenes[k].style.display = on[k] ? 'block' : 'none';

  if (on.s1) drawS1(t);
  if (on.s2) drawS2(t);
  if (on.s3) drawS3(t);
  if (on.s4) drawS4(t);
  if (on.s5) drawS5(t);
  if (on.s6) drawS6(t);

  vig.style.opacity = '0.26';
  grain.style.opacity = '0.065';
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
window.__film = { duration: DUR, fps: 30, version: 'v2' };

function fitStage() {
  const k = Math.min(window.innerWidth / 1080, window.innerHeight / 1920);
  document.documentElement.style.setProperty('--k', String(k));
}
window.addEventListener('resize', fitStage);

function setupUI() {
  document.body.classList.add('preview');
  uiPlay.addEventListener('click', () => {
    if (playing) { playing = false; cancelAnimationFrame(raf); bgm.pause(); uiPlay.textContent = 'Play'; return; }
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
    soundOn = !soundOn; uiSound.textContent = soundOn ? 'Sound on' : 'Sound off';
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
  initFx();
  if (isRender) { document.body.classList.add('render'); document.body.classList.remove('preview'); }
  else { setupUI(); }
  seek(currentT);
  window.__ready = true;
}

boot();
