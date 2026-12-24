export const THEME_STORAGE_KEY = 'ats-theme';
export const DEFAULT_THEME = 'light';
export const THEME_TRANSITION_MS = 260;
export const THEME_REVEAL_MS = 300;
export const THEME_COLORS = Object.freeze({ light: '#f6f0e6', dark: '#1a1816' });

export function isValidTheme(value) {
  return value === 'light' || value === 'dark';
}

export function resolveInitialTheme(storedValue, prefersDark) {
  if (isValidTheme(storedValue)) return storedValue;
  return prefersDark ? 'dark' : 'light';
}

export function readStoredTheme(storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store) return null;
    const value = store.getItem(THEME_STORAGE_KEY);
    return isValidTheme(value) ? value : null;
  } catch {
    return null;
  }
}

export function persistTheme(theme, storage) {
  try {
    const store = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    if (!store || !isValidTheme(theme)) return false;
    store.setItem(THEME_STORAGE_KEY, theme);
    return true;
  } catch {
    return false;
  }
}

export function getSystemPrefersDark() {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}

export function applyTheme(theme) {
  if (typeof document === 'undefined') return DEFAULT_THEME;
  const next = isValidTheme(theme) ? theme : DEFAULT_THEME;
  const root = document.documentElement;
  root.setAttribute('data-theme', next);
  root.style.colorScheme = next;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', THEME_COLORS[next]);
  return next;
}

export function initTheme() {
  return applyTheme(resolveInitialTheme(readStoredTheme(), getSystemPrefersDark()));
}

export function watchSystemTheme(onChange) {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return () => {};
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const listener = (event) => {
    if (readStoredTheme()) return;
    onChange(event.matches ? 'dark' : 'light');
  };
  if (typeof media.addEventListener === 'function') {
    media.addEventListener('change', listener);
    return () => media.removeEventListener('change', listener);
  }
  if (typeof media.addListener === 'function') {
    media.addListener(listener);
    return () => media.removeListener(listener);
  }
  return () => {};
}

export function themeRevealClipPaths(x, y, viewportWidth, viewportHeight) {
  const vw = Number(viewportWidth);
  const vh = Number(viewportHeight);
  if (!(vw > 0) || !(vh > 0)) {
    return ['circle(0% at 50% 50%)', 'circle(100% at 50% 50%)'];
  }
  const cx = Math.min(Math.max(Number(x) || 0, 0), vw);
  const cy = Math.min(Math.max(Number(y) || 0, 0), vh);
  const maxRadius = Math.hypot(Math.max(cx, vw - cx), Math.max(cy, vh - cy));
  const reference = Math.hypot(vw, vh) / Math.SQRT2;
  const radius = reference > 0 ? (maxRadius / reference) * 100 : 100;
  const point = `${((cx / vw) * 100).toFixed(3)}% ${((cy / vh) * 100).toFixed(3)}%`;
  return [`circle(0% at ${point})`, `circle(${radius.toFixed(3)}% at ${point})`];
}

export function supportsThemeViewTransition() {
  if (typeof document === 'undefined' || typeof document.startViewTransition !== 'function') return false;
  if (typeof window === 'undefined') return false;
  if (typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    return false;
  }
  return window.innerWidth > 0 && window.innerHeight > 0;
}

export function runThemeViewTransition(update, origin, duration = THEME_REVEAL_MS) {
  if (typeof update !== 'function' || !supportsThemeViewTransition()) return false;
  const root = document.documentElement;
  if (root.dataset.themeVt === 'active') return false;
  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const x = origin && Number.isFinite(origin.x) ? origin.x : viewportWidth / 2;
  const y = origin && Number.isFinite(origin.y) ? origin.y : viewportHeight / 2;
  const [clipFrom, clipTo] = themeRevealClipPaths(x, y, viewportWidth, viewportHeight);
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    delete root.dataset.themeVt;
    root.style.removeProperty('--theme-vt-duration');
    root.style.removeProperty('--theme-vt-clip-from');
  };
  root.dataset.themeVt = 'active';
  root.style.setProperty('--theme-vt-duration', `${duration}ms`);
  root.style.setProperty('--theme-vt-clip-from', clipFrom);
  let transition;
  try {
    transition = document.startViewTransition(() => update());
  } catch {
    cleanup();
    return false;
  }
  if (transition?.finished && typeof transition.finished.finally === 'function') {
    transition.finished.finally(cleanup).catch(() => {});
  } else {
    window.setTimeout(cleanup, duration + 80);
  }
  if (transition?.ready && typeof transition.ready.then === 'function') {
    transition.ready
      .then(() => {
        try {
          root.animate(
            { clipPath: [clipFrom, clipTo] },
            {
              duration,
              easing: 'ease-in-out',
              fill: 'forwards',
              pseudoElement: '::view-transition-new(root)',
            },
          );
        } catch {
          cleanup();
        }
      })
      .catch(cleanup);
  }
  return true;
}
