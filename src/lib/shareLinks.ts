/**
 * The one place every outgoing CoachCompass link is built (team invite, app share, referral, QR codes).
 *
 * Every link carries the same tracking parameters so Google Analytics groups them the same way:
 *   utm_source   how the link left: qr | copy | native_share | menu | landing | get_page
 *   utm_medium   invite | referral | social
 *   utm_campaign team_invite | app_share | referral
 *   utm_content  which screen it was made on (nav_menu, account_menu, members_page, landing, get_page)
 *   ref          short opaque code for the signed-in sharer. Never an email, a name or a user id.
 *
 * Pure functions: no window, no storage, no network. Full table and what each value means:
 * docs/implementations/INVITE_SHARE_QR_AND_SOCIAL_LINKS_2026-11-11.md
 */
import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/publicOrigin";

/** Production origin for every shared link: the app's one public-origin constant, so a domain change is one edit there. */
export const SHARE_LINK_ORIGIN = DEFAULT_PUBLIC_APP_ORIGIN;

export const SHARE_SOURCES = ["qr", "copy", "native_share", "menu", "landing", "get_page"] as const;
export const SHARE_MEDIUMS = ["invite", "referral", "social"] as const;
export const SHARE_CAMPAIGNS = ["team_invite", "app_share", "referral"] as const;
export const SHARE_SURFACES = ["nav_menu", "account_menu", "members_page", "landing", "get_page"] as const;

export type ShareSource = (typeof SHARE_SOURCES)[number];
export type ShareMedium = (typeof SHARE_MEDIUMS)[number];
export type ShareCampaign = (typeof SHARE_CAMPAIGNS)[number];
export type ShareSurface = (typeof SHARE_SURFACES)[number];

/** team_invite: join one team. referral: the app, credited to the sharer. app_share: the app, no sharer. */
export type ShareKind = ShareCampaign;

const MEDIUM_FOR: Record<ShareKind, ShareMedium> = {
  team_invite: "invite",
  referral: "referral",
  app_share: "social",
};

const JOIN_CODE_RE = /^[A-HJ-NP-Z2-9]{8}$/;
const REF_RE = /^[a-z0-9]{6,16}$/;

export function isValidRefCode(value: string | null | undefined): value is string {
  return !!value && REF_RE.test(value);
}

/**
 * Short opaque code for a signed-in sharer, the same on every device. It is a one-way hash of the account id
 * (cyrb53, 53 bits, base 36), so the link shows nothing about the person and cannot be turned back into an id.
 * Demo visitors and signed-out people get '' and their links carry no ref.
 */
export function refCodeForUser(userId: string | null | undefined): string {
  const id = (userId ?? "").trim();
  if (!id || id.startsWith("cc-demo-")) return "";
  let h1 = 0xdeadbeef ^ 0x43434149;
  let h2 = 0x41c6ce57 ^ 0x43434149;
  const input = `coachcompass-ref:${id}`;
  for (let i = 0; i < input.length; i++) {
    const ch = input.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  const n = 4294967296 * (2097151 & h2) + (h1 >>> 0);
  return n.toString(36).padStart(11, "0");
}

export interface ShareLinkInput {
  kind: ShareKind;
  source: ShareSource;
  /** Required for team_invite: the team's 8-character join code. */
  joinCode?: string | null;
  /** The sharer's code from refCodeForUser. Left off the link when empty or malformed. */
  ref?: string | null;
  surface?: ShareSurface;
  /** Tests and previews only. Real links always use SHARE_LINK_ORIGIN. */
  origin?: string;
}

/**
 * Builds one tracked link. A referral with no ref is an app share, so a link never claims a sharer it does not
 * have. Returns '' for a team invite without a valid join code: the caller shows nothing rather than a dead link.
 */
export function buildShareLink(input: ShareLinkInput): string {
  const origin = (input.origin ?? SHARE_LINK_ORIGIN).replace(/\/+$/, "");
  const ref = isValidRefCode(input.ref) ? input.ref : "";
  const kind: ShareKind = input.kind === "referral" && !ref ? "app_share" : input.kind;

  let path = "/get";
  if (kind === "team_invite") {
    const code = (input.joinCode ?? "").toUpperCase().replace(/[^A-Z0-9]/g, "");
    if (!JOIN_CODE_RE.test(code)) return "";
    path = `/join/${code}`;
  }

  const params = new URLSearchParams();
  params.set("utm_source", input.source);
  params.set("utm_medium", MEDIUM_FOR[kind]);
  params.set("utm_campaign", kind);
  if (input.surface) params.set("utm_content", input.surface);
  if (ref) params.set("ref", ref);
  return `${origin}${path}?${params.toString()}`;
}

/** The same link with a different utm_source (the QR, Copy and Share buttons differ only in this). */
export function withShareSource(link: string, source: ShareSource): string {
  if (!link) return "";
  const url = new URL(link);
  url.searchParams.set("utm_source", source);
  return url.toString();
}

export interface ShareAttribution {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
  utm_content: string;
  ref: string;
}

const clean = (value: string | null): string => {
  const v = (value ?? "").trim().toLowerCase();
  return /^[a-z0-9_.-]{1,40}$/.test(v) ? v : "";
};

/**
 * Reads the tracking parameters from a query string ('?utm_source=qr&...'). Returns null when the page was not
 * opened through a tracked link. Values are lowercased and limited to simple characters, so nothing odd typed
 * into a URL reaches storage or analytics.
 */
export function parseShareAttribution(search: string): ShareAttribution | null {
  const params = new URLSearchParams(search.startsWith("?") ? search.slice(1) : search);
  const refRaw = (params.get("ref") ?? "").trim().toLowerCase();
  const found: ShareAttribution = {
    utm_source: clean(params.get("utm_source")),
    utm_medium: clean(params.get("utm_medium")),
    utm_campaign: clean(params.get("utm_campaign")),
    utm_content: clean(params.get("utm_content")),
    ref: isValidRefCode(refRaw) ? refRaw : "",
  };
  return found.utm_source || found.utm_medium || found.utm_campaign || found.ref ? found : null;
}

/** Text that goes with an app-share link in a message. */
export function buildAppShareMessage(link: string): string {
  return ["I use CoachCompass for rosters, lineups, plays and game day.", "", `Try it free: ${link}`].join("\n");
}
