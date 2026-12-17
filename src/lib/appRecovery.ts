/**
 * Recovery net for "dead" production loads.
 *
 * The app ships a service worker that precaches the built files. After a new
 * deploy, a returning visitor can still be holding the previous index.html or a
 * precache entry that no longer exists. The browser then fails to load a
 * JavaScript chunk and the page renders blank. This module detects that exact
 * failure, drops the stale caches and service worker, and reloads once.
 */

const RECOVERY_FLAG = "coachcompass:recovered-stale-build";

function looksLikeStaleBuild(message: string): boolean {
  const m = message.toLowerCase();
  return (
    m.includes("failed to fetch dynamically imported module") ||
    m.includes("error loading dynamically imported module") ||
    m.includes("importing a module script failed") ||
    m.includes("unexpected token '<'") ||
    m.includes("chunkloaderror") ||
    m.startsWith("resource:")
  );
}

async function purgeCachesAndServiceWorkers() {
  try {
    if ("serviceWorker" in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
  } catch {
    /* ignore */
  }
  try {
    if ("caches" in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
  } catch {
    /* ignore */
  }
}

export async function recoverFromStaleBuild(reason: string) {
  // A missing uncached screen while offline is not a stale deploy. Keep its
  // service worker and cached roster so the coach can continue working.
  if (!navigator.onLine || !looksLikeStaleBuild(reason)) return false;
  if (sessionStorage.getItem(RECOVERY_FLAG)) return false;
  try {
    const response = await fetch(window.location.href, { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(5000) });
    if (!response.ok) return false;
  } catch {
    return false;
  }
  sessionStorage.setItem(RECOVERY_FLAG, reason.slice(0, 200));
  await purgeCachesAndServiceWorkers();
  window.location.reload();
  return true;
}

export function installAppRecovery() {
  if (typeof window === "undefined") return;

  window.addEventListener("error", (event) => {
    // Resource failures happen offline too; only recover from a known stale
    // chunk error after confirming the network is actually reachable.
    const target = event.target as HTMLElement | null;
    const tag = target?.tagName;
    if (tag === "SCRIPT" || (tag === "LINK" && (target as HTMLLinkElement).rel === "stylesheet")) {
      const src = (target as HTMLScriptElement).src || (target as HTMLLinkElement).href || "";
      // Only our own hashed build files signal a stale deploy.
      if (src.startsWith(window.location.origin) && src.includes("/assets/")) {
        void recoverFromStaleBuild(`resource:${tag}:${src}`);
      }
      return;
    }
    if (event.message && looksLikeStaleBuild(event.message)) {
      void recoverFromStaleBuild(event.message);
    }
  }, true);

  window.addEventListener("unhandledrejection", (event) => {
    const reason = event.reason;
    const message = reason instanceof Error ? reason.message : String(reason ?? "");
    if (looksLikeStaleBuild(message)) {
      void recoverFromStaleBuild(message);
    }
  });

  // Once the app has loaded cleanly, allow a future stale deploy to recover again.
  window.addEventListener("load", () => {
    setTimeout(() => sessionStorage.removeItem(RECOVERY_FLAG), 10000);
  });
}
