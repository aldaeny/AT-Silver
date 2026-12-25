import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');

test('Vercel configuration preserves SPA rewrites and sets security headers', () => {
  const config = JSON.parse(read('vercel.json'));
  const rewriteSources = new Set(config.rewrites.map((entry) => entry.source));
  for (const route of ['/admin', '/admin/:path*', '/favorites', '/policies', '/compare', '/faq', '/account', '/track', '/size-guide', '/offers', '/reviews', '/best-sellers', '/care']) {
    assert.ok(rewriteSources.has(route), `missing rewrite ${route}`);
  }
  const globalHeaders = config.headers.find((entry) => entry.source === '/(.*)');
  assert.ok(globalHeaders, 'global headers rule must exist');
  const headers = new Map(globalHeaders.headers.map((entry) => [entry.key.toLowerCase(), entry.value]));
  const csp = headers.get('content-security-policy');
  assert.ok(csp, 'Content-Security-Policy header required');
  for (const directive of [
    "default-src 'self'",
    "script-src 'self' 'unsafe-inline'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' https://fonts.gstatic.com",
    'connect-src \'self\' https://*.supabase.co wss://*.supabase.co',
    "object-src 'none'",
    "base-uri 'self'",
    "frame-ancestors 'self'",
  ]) {
    assert.ok(csp.includes(directive), `CSP missing: ${directive}`);
  }
  assert.equal(headers.get('x-content-type-options'), 'nosniff');
  assert.equal(headers.get('x-frame-options'), 'SAMEORIGIN');
  assert.equal(headers.get('referrer-policy'), 'strict-origin-when-cross-origin');
  assert.ok(headers.get('permissions-policy')?.includes('camera=()'));
  assert.ok(headers.get('strict-transport-security')?.includes('max-age=63072000'));
  const assets = config.headers.find((entry) => entry.source === '/assets/(.*)');
  assert.ok(assets?.headers.some((entry) => entry.key === 'Cache-Control' && entry.value.includes('immutable')));
});

test('SEO files target the official domain and avoid the legacy vercel.app host', () => {
  const html = read('index.html');
  assert.ok(html.includes('<link rel="canonical" href="https://at-silver.store/" />'));
  assert.ok(html.includes('<meta property="og:url" content="https://at-silver.store/" />'));
  assert.ok(html.includes('<meta property="og:image" content="https://at-silver.store/icons/icon-1024.png" />'));
  assert.ok(html.includes('"url": "https://at-silver.store/"'));
  assert.ok(html.includes('"@id": "https://at-silver.store/#organization"'));
  assert.ok(html.includes('fonts.googleapis.com/css2?family=El+Messiri') && html.includes('display=swap'));
  assert.ok(!html.includes('atsilver.vercel.app'), 'index.html should not reference legacy host');
  const sitemap = read('public/sitemap.xml');
  assert.ok(sitemap.includes('https://at-silver.store/'));
  assert.ok(!sitemap.includes('atsilver.vercel.app'));
  const robots = read('public/robots.txt');
  assert.ok(robots.includes('Sitemap: https://at-silver.store/sitemap.xml'));
  assert.ok(robots.includes('Disallow: /admin'));
  const notFound = read('public/404.html');
  assert.ok(notFound.includes('name="robots" content="noindex,follow"'));
});

test('dialog accessibility contract is present in customer-facing dialogs', () => {
  assert.ok(read('src/hooks/useFocusTrap.ts').includes("event.key === 'Escape'"));
  assert.ok(read('src/hooks/useFocusTrap.ts').includes("event.key !== 'Tab'"));
  const app = read('src/App.tsx');
  assert.ok(app.includes('useFocusTrap(cartOpen && !cartClosing, cartDrawerRef, closeCart)'));
  assert.ok(app.includes('useFocusTrap(Boolean(orderConfirmation) && !trackingOpen, orderSuccessRef, closeOrderSuccess)'));
  assert.ok(app.includes('useFocusTrap(true, dialogRef, onClose'));
  const productModal = read('src/components/ProductModal.tsx');
  assert.ok(productModal.includes('useFocusTrap(true, modalRef, onClose'));
  assert.ok(productModal.includes('useFocusTrap(fullscreen, fullscreenRef'));
  const trap = read('src/hooks/useFocusTrap.ts');
  assert.ok(trap.includes('trapStack[trapStack.length - 1] !== trapId'));
  const checkout = read('src/components/Checkout.tsx');
  assert.ok(checkout.includes('useFocusTrap(true, dialogRef, onClose'));
  assert.ok(app.includes("aria-live=\"polite\""));
});

test('frontend source avoids unsafe HTML injection and privileged keys', () => {
  const sources = [
    read('src/App.tsx'),
    read('src/components/ProductModal.tsx'),
    read('src/components/Checkout.tsx'),
    read('src/lib/supabase.ts'),
    read('src/lib/commerce.js'),
  ].join('\n');
  assert.ok(!sources.includes('dangerouslySetInnerHTML'));
  assert.ok(!/\.innerHTML\s*=/.test(sources));
  assert.ok(!sources.includes('service_role'));
  assert.ok(!/eyJ[A-Za-z0-9_-]{10,}/.test(sources), 'no JWTs should be hardcoded in source');
});

test('brown leather app icon pipeline produces all manifest and browser icon sizes', () => {
  assert.ok(existsSync(new URL('scripts/assets/at-silver-brown-leather.png', root)));
  const script = read('scripts/build-icons.mjs');
  const manifest = JSON.parse(read('public/manifest.webmanifest'));
  const manifestSources = manifest.icons.map((icon) => icon.src.replace('/icons/', '').split('?')[0]);
  for (const file of ['icon-1024.png', 'pwa-512.png', 'pwa-192.png']) {
    assert.ok(manifestSources.includes(file), `manifest missing ${file}`);
    assert.ok(script.includes(`'${file}'`), `icon build missing ${file}`);
  }
  for (const extra of ['apple-touch-icon.png', 'favicon.png']) {
    assert.ok(script.includes(`'${extra}'`), `icon build missing ${extra}`);
  }
  assert.ok(script.includes("['', 'favicon.png', 64]"), 'favicon must be written to public root');
  assert.ok(script.includes('favicon.ico'));
  const pkg = JSON.parse(read('package.json'));
  assert.ok(pkg.scripts.build.includes('vite build'));
  assert.ok(read('vite.config.ts').includes("import './scripts/build-icons.mjs'"));
});
