import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/publicOrigin";

/**
 * coachcompassai.lovable.app is the old published address. It only updates when someone publishes, so it kept
 * serving a stale pink site with no films to anyone who landed there. It must stay reachable for the sign-in
 * broker, so everything else is sent to the real site, keeping path, query and hash (hash carries auth tokens).
 */
const LEGACY_HOST = "coachcompassai.lovable.app";
const KEEP_ON_LEGACY_HOST = ["/~oauth", "/.lovable"];

export function canonicalRedirectUrl(loc: Pick<Location, "hostname" | "pathname" | "search" | "hash">): string | null {
  if (loc.hostname !== LEGACY_HOST) return null;
  if (KEEP_ON_LEGACY_HOST.some((prefix) => loc.pathname.startsWith(prefix))) return null;
  return `${DEFAULT_PUBLIC_APP_ORIGIN}${loc.pathname}${loc.search}${loc.hash}`;
}
