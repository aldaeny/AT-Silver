export type Theme = 'light' | 'dark';

export const THEME_STORAGE_KEY: string;
export const DEFAULT_THEME: Theme;
export const THEME_TRANSITION_MS: number;
export const THEME_REVEAL_MS: number;
export const THEME_COLORS: Readonly<Record<Theme, string>>;

export const isValidTheme: (value: unknown) => value is Theme;
export const resolveInitialTheme: (storedValue: unknown, prefersDark: boolean) => Theme;
export const readStoredTheme: (storage?: Pick<Storage, 'getItem'> | null) => Theme | null;
export const persistTheme: (theme: Theme, storage?: Pick<Storage, 'setItem'> | null) => boolean;
export const getSystemPrefersDark: () => boolean;
export const applyTheme: (theme: Theme) => Theme;
export const initTheme: () => Theme;
export const watchSystemTheme: (onChange: (theme: Theme) => void) => () => void;
export const themeRevealClipPaths: (
  x: number,
  y: number,
  viewportWidth: number,
  viewportHeight: number,
) => [string, string];
export const supportsThemeViewTransition: () => boolean;
export const runThemeViewTransition: (
  update: () => void,
  origin?: { x: number; y: number },
  duration?: number,
) => boolean;
