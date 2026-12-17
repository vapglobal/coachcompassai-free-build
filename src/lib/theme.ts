/** Light/dark preference: stored choice first, then the device setting. Applied once at startup (main.tsx). */
export function prefersDarkTheme(): boolean {
  let stored: string | null = null;
  try { stored = localStorage.getItem('theme'); } catch { /* storage blocked */ }
  if (stored === 'dark') return true;
  if (stored === 'light') return false;
  return typeof window.matchMedia === 'function' ? window.matchMedia('(prefers-color-scheme: dark)').matches : true;
}

export function applyTheme(dark: boolean): void {
  document.documentElement.classList.toggle('light', !dark);
}

export function setThemePreference(dark: boolean): void {
  try { localStorage.setItem('theme', dark ? 'dark' : 'light'); } catch { /* storage blocked */ }
  applyTheme(dark);
}

export function initTheme(): void {
  applyTheme(prefersDarkTheme());
}
