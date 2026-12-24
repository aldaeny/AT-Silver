import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  DEFAULT_THEME,
  THEME_COLORS,
  THEME_STORAGE_KEY,
  THEME_REVEAL_MS,
  THEME_TRANSITION_MS,
  applyTheme,
  initTheme,
  isValidTheme,
  persistTheme,
  readStoredTheme,
  resolveInitialTheme,
  themeRevealClipPaths,
  watchSystemTheme,
} from '../src/lib/theme.js';

function fakeStorage(initial = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (key) => (data.has(key) ? data.get(key) : null),
    setItem: (key, value) => data.set(key, String(value)),
  };
}

function withMockDom(run) {
  const rootAttrs = {};
  const metaAttrs = {};
  const previousDocument = globalThis.document;
  globalThis.document = {
    documentElement: {
      style: {},
      setAttribute: (name, value) => {
        rootAttrs[name] = value;
      },
    },
    querySelector: (selector) =>
      selector === 'meta[name="theme-color"]'
        ? {
            setAttribute: (name, value) => {
              metaAttrs[name] = value;
            },
          }
        : null,
  };
  try {
    run(rootAttrs, metaAttrs, globalThis.document.documentElement);
  } finally {
    if (previousDocument === undefined) delete globalThis.document;
    else globalThis.document = previousDocument;
  }
}

test('theme tokens define valid distinct light and dark palettes', () => {
  assert.equal(DEFAULT_THEME, 'light');
  assert.equal(THEME_STORAGE_KEY, 'ats-theme');
  assert.ok(THEME_TRANSITION_MS >= 200 && THEME_TRANSITION_MS <= 300);
  assert.match(THEME_COLORS.light, /^#[0-9a-f]{6}$/i);
  assert.match(THEME_COLORS.dark, /^#[0-9a-f]{6}$/i);
  assert.notEqual(THEME_COLORS.light, THEME_COLORS.dark);
  assert.equal(isValidTheme('light'), true);
  assert.equal(isValidTheme('dark'), true);
  assert.equal(isValidTheme('auto'), false);
  assert.equal(isValidTheme(null), false);
});

test('initial theme prefers stored choice, then system preference, otherwise light', () => {
  assert.equal(resolveInitialTheme(null, false), 'light');
  assert.equal(resolveInitialTheme(null, true), 'dark');
  assert.equal(resolveInitialTheme('dark', false), 'dark');
  assert.equal(resolveInitialTheme('light', true), 'light');
  assert.equal(resolveInitialTheme('invalid', true), 'dark');
  assert.equal(resolveInitialTheme('', false), 'light');
});

test('stored theme persists and reads back safely', () => {
  const storage = fakeStorage();
  assert.equal(readStoredTheme(storage), null);
  assert.equal(persistTheme('dark', storage), true);
  assert.equal(readStoredTheme(storage), 'dark');
  assert.equal(persistTheme('light', storage), true);
  assert.equal(readStoredTheme(storage), 'light');
  assert.equal(persistTheme('auto', storage), false);
  assert.equal(readStoredTheme(storage), 'light');
  const broken = {
    getItem: () => {
      throw new Error('blocked');
    },
    setItem: () => {
      throw new Error('blocked');
    },
  };
  assert.equal(readStoredTheme(broken), null);
  assert.equal(persistTheme('dark', broken), false);
  assert.equal(readStoredTheme(fakeStorage({ 'ats-theme': 'weird' })), null);
});

test('applyTheme updates data-theme, color-scheme and theme-color meta', () => {
  withMockDom((rootAttrs, metaAttrs, root) => {
    applyTheme('dark');
    assert.equal(rootAttrs['data-theme'], 'dark');
    assert.equal(root.style.colorScheme, 'dark');
    assert.equal(metaAttrs.content, THEME_COLORS.dark);
    applyTheme('light');
    assert.equal(rootAttrs['data-theme'], 'light');
    assert.equal(root.style.colorScheme, 'light');
    assert.equal(metaAttrs.content, THEME_COLORS.light);
    applyTheme('unknown');
    assert.equal(rootAttrs['data-theme'], 'light');
  });
});

test('initTheme reads storage and system preference through DOM application', () => {
  const previousWindow = globalThis.window;
  const previousLocalStorage = globalThis.localStorage;
  globalThis.window = {
    matchMedia: () => ({ matches: true }),
  };
  globalThis.localStorage = fakeStorage();
  withMockDom((rootAttrs, metaAttrs) => {
    assert.equal(initTheme(), 'dark');
    assert.equal(rootAttrs['data-theme'], 'dark');
    assert.equal(metaAttrs.content, THEME_COLORS.dark);
  });
  globalThis.localStorage = fakeStorage({ 'ats-theme': 'light' });
  withMockDom((rootAttrs) => {
    assert.equal(initTheme(), 'light');
    assert.equal(rootAttrs['data-theme'], 'light');
  });
  if (previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
  if (previousLocalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = previousLocalStorage;
});

test('watchSystemTheme follows system changes only when no explicit choice is stored', () => {
  const previousWindow = globalThis.window;
  const previousLocalStorage = globalThis.localStorage;
  let listener = null;
  const media = {
    matches: false,
    addEventListener: (_event, fn) => {
      listener = fn;
    },
    removeEventListener: () => {
      listener = null;
    },
  };
  globalThis.window = { matchMedia: () => media };
  globalThis.localStorage = fakeStorage();
  const seen = [];
  const stop = watchSystemTheme((theme) => seen.push(theme));
  listener({ matches: true });
  listener({ matches: false });
  assert.deepEqual(seen, ['dark', 'light']);
  globalThis.localStorage = fakeStorage({ 'ats-theme': 'light' });
  listener({ matches: true });
  assert.deepEqual(seen, ['dark', 'light']);
  stop();
  assert.equal(listener, null);
  if (previousWindow === undefined) delete globalThis.window;
  else globalThis.window = previousWindow;
  if (previousLocalStorage === undefined) delete globalThis.localStorage;
  else globalThis.localStorage = previousLocalStorage;
});

test('theme reveal clip-path geometry covers the viewport from the toggle origin', () => {
  assert.ok(THEME_REVEAL_MS >= 200 && THEME_REVEAL_MS <= 300);
  const center = themeRevealClipPaths(640, 400, 1280, 800);
  assert.equal(center[0], 'circle(0% at 50.000% 50.000%)');
  assert.match(center[1], /^circle\(\d+\.\d+% at 50\.000% 50\.000%\)$/);
  const centerRadius = Number(center[1].match(/circle\(([\d.]+)%/)[1]);
  assert.ok(centerRadius > 60 && centerRadius < 80);
  const corner = themeRevealClipPaths(0, 0, 1280, 800);
  const cornerRadius = Number(corner[1].match(/circle\(([\d.]+)%/)[1]);
  assert.ok(cornerRadius > 100);
  const fallback = themeRevealClipPaths(Number.NaN, 0, 0, 0);
  assert.equal(fallback[0], 'circle(0% at 50% 50%)');
  assert.equal(fallback[1], 'circle(100% at 50% 50%)');
});

test('document boot script and stylesheet expose matching theme contract', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.match(html, /<html[^>]+data-theme="light"/);
  assert.match(html, /name="theme-color"/);
  assert.match(html, /localStorage\.getItem\('ats-theme'\)/);
  assert.match(html, /prefers-color-scheme: dark/);
  assert.match(html, new RegExp(THEME_STORAGE_KEY));

  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');
  assert.match(css, /:root\s*\{[\s\S]*?color-scheme:\s*light;/);
  const darkBlockMatch = css.match(/:root\[data-theme='dark'\]\s*\{([\s\S]*?)\n\}/);
  assert.ok(darkBlockMatch, 'dark theme block must exist');
  const darkBlock = darkBlockMatch[1];
  assert.match(darkBlock, /color-scheme:\s*dark;/);
  for (const token of [
    '--paper:',
    '--paper-2:',
    '--ink:',
    '--ink-2:',
    '--muted:',
    '--line:',
    '--line-strong:',
    '--surface-dark:',
    '--action-bg:',
    '--action-fg:',
    '--ok:',
    '--ok-bg:',
    '--danger:',
    '--danger-bg:',
    '--star:',
    '--shadow:',
  ]) {
    assert.ok(darkBlock.includes(token), `dark theme should override ${token}`);
  }
  assert.match(css, /html\.theme-transition[\s\S]*?transition-duration:\s*260ms/);
  assert.match(css, /@media \(prefers-reduced-motion: reduce\)[\s\S]*?html\.theme-transition/);
  assert.doesNotMatch(css, /\.trust-strip\s*\{[^}]*#211e1a/);
  assert.doesNotMatch(css, /#b8860b;\s*\n\s*font-size/);
  assert.match(css, /html\[data-theme-vt='active'\]::view-transition-new\(root\)/);
  assert.match(css, /@property --shimmer-angle/);
  assert.match(css, /\.scroll-progress\s*\{/);
  assert.match(css, /\.magic-glow\s*\{/);

  const notFound = readFileSync(new URL('../public/404.html', import.meta.url), 'utf8');
  assert.match(notFound, /<html[^>]+data-theme="light"/);
  assert.match(notFound, /name="theme-color"/);
  assert.match(notFound, /prefers-color-scheme: dark/);
  assert.match(notFound, new RegExp(THEME_STORAGE_KEY));
  assert.match(notFound, /:root\[data-theme='dark'\]/);
  assert.match(notFound, /--page-bg:\s*#141210/);
});
