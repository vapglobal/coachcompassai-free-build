/** Same-origin navigation only, including browser-normalized backslash cases. */
export function safeDestination(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//') || Array.from(value).some(char => char.charCodeAt(0) <= 32 || char === String.fromCharCode(92))) return null;
  try {
    const url = new URL(value, 'https://coachcompass.invalid');
    return url.origin === 'https://coachcompass.invalid' && url.pathname !== '/auth' ? url.pathname + url.search + url.hash : null;
  } catch { return null; }
}
const KEY = 'coachcompass:auth-destination';
export function rememberDestination(value: string) {
  const path = safeDestination(value);
  if (!path || path === '/') return;
  try { localStorage.setItem(KEY, JSON.stringify({ path, expires: Date.now() + 24 * 60 * 60_000 })); } catch { /* URL remains canonical */ }
}
export function pendingDestination(): string | null {
  try {
    const entry = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (entry?.expires > Date.now()) return safeDestination(entry.path);
    localStorage.removeItem(KEY);
  } catch { /* storage unavailable */ }
  return null;
}
export function clearDestination(path: string) {
  if (pendingDestination() === path) try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
}
