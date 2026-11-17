import { useState } from 'react';
import { applyTheme, savedTheme, type Theme } from '../theme';

/** Switches between the light (default) and dark palettes and remembers the choice in this browser. */
export function ThemeToggle() {
  const [theme, setTheme] = useState<Theme>(savedTheme);
  const next: Theme = theme === 'light' ? 'dark' : 'light';
  return (
    <button
      type="button"
      className="theme-toggle"
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      onClick={() => {
        applyTheme(next);
        setTheme(next);
      }}
    >
      <span aria-hidden>{theme === 'light' ? '☾' : '☀'}</span>
    </button>
  );
}
