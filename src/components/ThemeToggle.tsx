import { Moon, Sun } from 'lucide-react';
import type { MouseEvent } from 'react';
import type { Theme } from '../lib/theme.js';

type ThemeToggleProps = {
  theme: Theme;
  onToggle: (event: MouseEvent<HTMLButtonElement>) => void;
  className?: string;
};

export default function ThemeToggle({ theme, onToggle, className = '' }: ThemeToggleProps) {
  const dark = theme === 'dark';
  const label = dark ? 'التبديل إلى الوضع النهاري' : 'التبديل إلى الوضع الليلي';
  return (
    <button
      type="button"
      className={`icon-btn theme-toggle ${className}`.trim()}
      onClick={onToggle}
      aria-label={label}
      aria-pressed={dark}
      title={label}
    >
      {dark ? <Sun size={20} aria-hidden="true" /> : <Moon size={20} aria-hidden="true" />}
    </button>
  );
}
