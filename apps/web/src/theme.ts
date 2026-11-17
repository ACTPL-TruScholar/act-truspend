export type Theme = 'light' | 'dark';

const KEY = 'truspend-theme';

/** The saved choice, or light. The OS dark-mode setting is not followed unless the viewer picks dark. */
export function savedTheme(): Theme {
  try {
    return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(KEY, theme);
  } catch {
    // Storage may be unavailable (private window); the choice then lasts for this page only.
  }
}
