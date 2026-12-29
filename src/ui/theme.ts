export type ThemeChoice = 'auto' | 'light' | 'dark';

// Gilt pro Gerät und liegt deshalb nicht in den abgeglichenen Daten.
// Schlüssel und Farben stehen auch im Startskript in index.html.
const KEY = 'alltag.theme';
const BAR_COLOR = { light: '#F6F5F2', dark: '#161514' };

const systemDark = () => window.matchMedia('(prefers-color-scheme: dark)');

export function getThemeChoice(): ThemeChoice {
  const v = localStorage.getItem(KEY);
  return v === 'light' || v === 'dark' ? v : 'auto';
}

function apply() {
  const choice = getThemeChoice();
  const theme = choice === 'auto' ? (systemDark().matches ? 'dark' : 'light') : choice;
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR_COLOR[theme]);
}

export function setThemeChoice(choice: ThemeChoice) {
  localStorage.setItem(KEY, choice);
  apply();
}

export function initTheme() {
  apply();
  systemDark().addEventListener('change', apply);
}
