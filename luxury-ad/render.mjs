/* AT Silver — luxury film renderer.
   Deterministic frame-by-frame capture (Playwright/Chromium) + ffmpeg audio mix + H.264 encode.
   Usage: RENDER_WIDTH=2160 node luxury-ad/render.mjs */

import { chromium } from 'playwright';
import { createServer } from 'http';
import { readFile, copyFile, mkdir, rm, writeFile, stat } from 'fs/promises';
import { existsSync, mkdirSync, rmSync } from 'fs';
import { spawnSync } from 'child_process';
import { extname, join, resolve } from 'path';

const W = parseInt(process.env.RENDER_WIDTH || '2160', 10);
const H = Math.round((W * 16) / 9);
const FPS = 30;
const DURATION = 30;
const TOTAL = FPS * DURATION;
const ROOT = resolve('public/luxury-ad');
const OUT = resolve('render');
const FRAMES = join(OUT, 'frames');
const AUDIO = join(ROOT, 'assets/audio');
const PORT = 8137;
const LABEL = W >= 2160 ? '4k' : `${W}p`;
const OUT_FILE = join(OUT, `at-silver-luxury-ad-${LABEL}.mp4`);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.wav': 'audio/wav',
  '.mp3': 'audio/mpeg',
  '.ttf': 'font/ttf',
  '.mp4': 'video/mp4'
};

function run(cmd, args, opts = {}) {
  console.log('$', cmd, args.map((a) => (String(a).length > 300 ? String(a).slice(0, 300) + '…' : a)).join(' '));
  const r = spawnSync(cmd, args, { encoding: 'utf8', maxBuffer: 1024 * 1024 * 64, ...opts });
  if (r.stdout) process.stdout.write(r.stdout.slice(-1800) + '\n');
  if (r.stderr) process.stderr.write(r.stderr.slice(-3200) + '\n');
  if (r.status !== 0) throw new Error(`${cmd} exited with status ${r.status}`);
  return r;
}

/* ------------------------------------------------------------------
   AUDIO — soundtrack + delicate metallic accents, mixed to −14 LUFS
   ------------------------------------------------------------------ */
function mixAudio() {
  const music = join(AUDIO, 'music-v2.wav');
  const cues = [
    // 01 cold open
    { f: 'impact.wav', t: 0.05, g: 0.5 }, { f: 'whoosh.wav', t: 0.02, g: 0.42 },
    { f: 'impact.wav', t: 0.52, g: 0.38 }, { f: 'shimmer.wav', t: 0.88, g: 0.26 }, { f: 'glint.wav', t: 1.02, g: 0.34 },
    { f: 'whoosh.wav', t: 1.98, g: 0.34 }, { f: 'paper.wav', t: 2.06, g: 0.42 },
    { f: 'impact.wav', t: 2.7, g: 0.42 }, { f: 'shimmer.wav', t: 2.84, g: 0.3 },
    // 02 living cover + storm
    { f: 'whoosh.wav', t: 4.02, g: 0.36 }, { f: 'paper.wav', t: 4.05, g: 0.42 },
    { f: 'glint.wav', t: 4.94, g: 0.32 }, { f: 'shimmer.wav', t: 5.42, g: 0.28 },
    { f: 'whoosh.wav', t: 6.42, g: 0.32 },
    { f: 'paper.wav', t: 6.875, g: 0.32 }, { f: 'glint.wav', t: 6.875, g: 0.3 },
    { f: 'paper.wav', t: 7.5, g: 0.28 }, { f: 'glint.wav', t: 7.5, g: 0.28 },
    { f: 'paper.wav', t: 8.125, g: 0.3 }, { f: 'glint.wav', t: 8.125, g: 0.3 },
    { f: 'paper.wav', t: 8.75, g: 0.3 },
    // 03 chrome ring
    { f: 'impact.wav', t: 9.37, g: 0.42 }, { f: 'shimmer.wav', t: 9.78, g: 0.32 },
    { f: 'glint.wav', t: 10.625, g: 0.36 }, { f: 'glint.wav', t: 11.25, g: 0.36 }, { f: 'glint.wav', t: 11.875, g: 0.38 },
    { f: 'whoosh.wav', t: 12.46, g: 0.32 }, { f: 'shimmer.wav', t: 12.9, g: 0.32 },
    // 04 atelier
    { f: 'whoosh.wav', t: 13.97, g: 0.36 }, { f: 'paper.wav', t: 14.02, g: 0.44 },
    { f: 'glint.wav', t: 14.76, g: 0.28 }, { f: 'glint.wav', t: 15.1, g: 0.28 },
    { f: 'paper.wav', t: 15.42, g: 0.26 }, { f: 'glint.wav', t: 15.72, g: 0.28 }, { f: 'glint.wav', t: 16.08, g: 0.3 },
    { f: 'shimmer.wav', t: 16.6, g: 0.26 },
    // 05 the edit
    { f: 'whoosh.wav', t: 18.95, g: 0.38 }, { f: 'paper.wav', t: 18.99, g: 0.4 }, { f: 'impact.wav', t: 19.38, g: 0.34 },
    { f: 'glint.wav', t: 20.0, g: 0.28 },
    { f: 'paper.wav', t: 20.625, g: 0.32 }, { f: 'glint.wav', t: 20.625, g: 0.3 },
    { f: 'paper.wav', t: 21.875, g: 0.32 }, { f: 'glint.wav', t: 21.875, g: 0.3 },
    { f: 'paper.wav', t: 23.125, g: 0.32 }, { f: 'glint.wav', t: 23.125, g: 0.3 },
    { f: 'whoosh.wav', t: 23.5, g: 0.28 }, { f: 'shimmer.wav', t: 23.7, g: 0.26 },
    // 06 poster finale
    { f: 'whoosh.wav', t: 24.0, g: 0.36 }, { f: 'paper.wav', t: 24.04, g: 0.44 }, { f: 'impact.wav', t: 24.46, g: 0.38 },
    { f: 'shimmer.wav', t: 24.74, g: 0.3 },
    { f: 'glint.wav', t: 25.28, g: 0.34 }, { f: 'glint.wav', t: 25.62, g: 0.32 }, { f: 'glint.wav', t: 25.9, g: 0.34 },
    { f: 'glint.wav', t: 26.92, g: 0.3 }, { f: 'glint.wav', t: 27.26, g: 0.3 },
    { f: 'shimmer.wav', t: 27.86, g: 0.38 }, { f: 'impact.wav', t: 28.12, g: 0.26 }
  ];

  const args = ['-y', '-i', music];
  let fc = '[0:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,' +
    'volume=0.95,afade=t=in:st=0:d=0.6,afade=t=out:st=28.3:d=1.7[mus];';

  cues.forEach((cue, i) => {
    args.push('-i', join(AUDIO, cue.f));
    const ms = Math.round(cue.t * 1000);
    fc += `[${i + 1}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,` +
      `volume=${cue.g},adelay=${ms}|${ms}[c${i}];`;
  });

  const labels = cues.map((_, i) => `[c${i}]`).join('');
  fc += `[mus]${labels}amix=inputs=${cues.length + 1}:duration=first:dropout_transition=0:normalize=0,` +
    'alimiter=limit=0.92:attack=5:release=80,' +
    'loudnorm=I=-14:TP=-1.2:LRA=9,aresample=48000,aformat=sample_fmts=s16:channel_layouts=stereo[aout]';
  args.push('-filter_complex', fc, '-map', '[aout]', '-t', String(DURATION), join(OUT, 'audio_mix.wav'));
  run('ffmpeg', args);
}

/* ------------------------------------------------------------------
   RENDER
   ------------------------------------------------------------------ */
const server = createServer(async (req, res) => {
  try {
    let p = decodeURIComponent((req.url || '/').split('?')[0]);
    if (p === '/') p = '/index.html';
    const full = resolve(join(ROOT, p));
    if (!full.startsWith(ROOT)) { res.writeHead(403); res.end('forbidden'); return; }
    const data = await readFile(full);
    res.writeHead(200, {
      'Content-Type': MIME[extname(p).toLowerCase()] || 'application/octet-stream',
      'Cache-Control': 'no-store'
    });
    res.end(data);
  } catch (e) {
    res.writeHead(404); res.end('not found');
  }
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

mkdirSync(OUT, { recursive: true });
rmSync(FRAMES, { recursive: true, force: true });
mkdirSync(FRAMES, { recursive: true });

console.log(`AT Silver film → ${W}×${H} @ ${FPS} fps · ${DURATION}s · ${TOTAL} frames`);
mixAudio();

const browser = await chromium.launch({
  args: [
    '--autoplay-policy=no-user-gesture-required',
    '--mute-audio',
    '--disable-dev-shm-usage',
    '--enable-unsafe-swiftshader',
    '--force-color-profile=srgb',
    '--font-render-hinting=none',
    '--disable-lcd-text',
    '--hide-scrollbars'
  ]
});
const context = await browser.newContext({
  viewport: { width: W, height: H },
  deviceScaleFactor: 1
});
const page = await context.newPage();
const pageErrors = [];
page.on('pageerror', (e) => { pageErrors.push(e.message); console.log('[pageerror]', e.message); });
page.on('console', (m) => {
  if (m.type() === 'error' || m.type() === 'warning') console.log('[page]', m.type(), m.text());
});

await page.goto(`http://127.0.0.1:${PORT}/index.html?render=1`, { waitUntil: 'load', timeout: 90000 });
await page.waitForFunction('window.__ready === true', null, { timeout: 120000 });
await page.evaluate(async () => {
  if (document.fonts && document.fonts.ready) await document.fonts.ready;
});

const started = Date.now();
for (let f = 0; f < TOTAL; f++) {
  const t = f / FPS;
  await page.evaluate((tt) => new Promise((res) => {
    window.__seek(tt);
    requestAnimationFrame(() => requestAnimationFrame(() => res()));
  }), t);
  await page.screenshot({
    path: join(FRAMES, `f_${String(f).padStart(4, '0')}.jpg`),
    type: 'jpeg',
    quality: 95,
    fullPage: false
  });
  if (f % 60 === 0 || f === TOTAL - 1) {
    const el = ((Date.now() - started) / 1000).toFixed(0);
    console.log(`frame ${f + 1}/${TOTAL} · t=${t.toFixed(2)}s · ${el}s elapsed`);
  }
}
console.log(`frames done in ${((Date.now() - started) / 1000).toFixed(1)}s · page errors: ${pageErrors.length}`);

await browser.close();
server.close();

/* poster + contact sheet (review artifacts) */
const posterFrame = join(FRAMES, `f_${String(Math.round(28.75 * FPS)).padStart(4, '0')}.jpg`);
if (existsSync(posterFrame)) await copyFile(posterFrame, join(OUT, 'poster.jpg'));

try {
  run('ffmpeg', [
    '-y', '-framerate', String(FPS), '-i', join(FRAMES, 'f_%04d.jpg'),
    '-vf', "select='eq(n\\,34)+eq(n\\,102)+eq(n\\,174)+eq(n\\,225)+eq(n\\,300)+eq(n\\,330)+eq(n\\,402)+eq(n\\,516)+eq(n\\,594)+eq(n\\,660)+eq(n\\,708)+eq(n\\,858)',scale=360:-2,tile=4x3",
    '-frames:v', '1', '-q:v', '3', join(OUT, 'contact-sheet.jpg')
  ]);
} catch (e) {
  console.log('contact sheet skipped:', e.message);
}

/* final encode: H.264 High + AAC, faststart, 4K vertical */
run('ffmpeg', [
  '-y',
  '-framerate', String(FPS),
  '-i', join(FRAMES, 'f_%04d.jpg'),
  '-i', join(OUT, 'audio_mix.wav'),
  '-vf', 'scale=in_range=full:out_range=limited:in_color_matrix=bt601:out_color_matrix=bt709:flags=lanczos,format=yuv420p,setparams=range=limited:color_primaries=bt709:color_trc=bt709:colorspace=bt709',
  '-c:v', 'libx264',
  '-preset', 'medium',
  '-crf', '20',
  '-profile:v', 'high',
  '-g', '60',
  '-bf', '2',
  '-c:a', 'aac',
  '-b:a', '256k',
  '-ar', '48000',
  '-t', String(DURATION),
  '-movflags', '+faststart',
  '-metadata', 'title=AT Silver — Elegance in Every Detail.',
  '-metadata', 'artist=AT Silver',
  OUT_FILE
]);

const probe = run('ffprobe', ['-v', 'error', '-print_format', 'json', '-show_format', '-show_streams', OUT_FILE]);
const info = JSON.parse(probe.stdout || '{}');
const v = (info.streams || []).find((s) => s.codec_type === 'video') || {};
const a = (info.streams || []).find((s) => s.codec_type === 'audio') || {};
const st = await stat(OUT_FILE);
const report = {
  file: OUT_FILE,
  width: v.width, height: v.height, fps: v.r_frame_rate, video_codec: v.codec_name,
  audio_codec: a.codec_name, audio_rate: a.sample_rate, duration_s: Number(info.format?.duration || 0),
  size_mb: Number((st.size / 1024 / 1024).toFixed(2)),
  page_errors: pageErrors
};
await writeFile(join(OUT, 'report.json'), JSON.stringify(report, null, 2));
console.log('REPORT', JSON.stringify(report));
