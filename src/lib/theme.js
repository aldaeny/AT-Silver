export const THEME_STORAGE_KEY = 'ats-theme';
export const DEFAULT_THEME = 'light';
export const THEME_TRANSITION_MS = 260;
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
