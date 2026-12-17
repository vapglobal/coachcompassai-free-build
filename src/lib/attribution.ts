import { redactPath, trackEvent } from "@/lib/analytics";
import { isDemoMode } from "@/lib/demoTeam";
import { parseShareAttribution, refCodeForUser, type ShareAttribution } from "@/lib/shareLinks";

/**
 * Remembers how a visitor first arrived (which share link, QR code or referral) and reports it.
 *
 * First touch is kept on the device (localStorage) and never overwritten; the latest touch is kept for the
 * browser session (sessionStorage). When that visitor later signs in, the first touch is saved once on their
 * sign-in record (user_metadata.cc_attribution), the same place the AI permission lives, so no database change
 * is needed. Only the tracking fields are stored: no email, no name, no team code.
 */

export const FIRST_TOUCH_KEY = "coachcompass:attribution:first";
export const SESSION_TOUCH_KEY = "coachcompass:attribution:session";
const RECORDED_PREFIX = "coachcompass:attribution:recorded:";

export interface StoredAttribution extends ShareAttribution {
  /** Path the visitor landed on, with team codes and ids removed. */
  landing_path: string;
  /** ISO time of the visit. */
  at: string;
}

function read(storage: Storage | undefined, key: string): StoredAttribution | null {
  try {
    const raw = storage?.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as StoredAttribution;
    return v && typeof v.at === "string" && typeof v.utm_source === "string" ? v : null;
  } catch {
    return null;
  }
}

function write(storage: Storage | undefined, key: string, value: StoredAttribution): void {
  try {
    storage?.setItem(key, JSON.stringify(value));
  } catch { /* storage blocked or full: the visit is still reported, just not remembered */ }
}

const local = () => (typeof localStorage === "undefined" ? undefined : localStorage);
const session = () => (typeof sessionStorage === "undefined" ? undefined : sessionStorage);

export function getFirstTouch(): StoredAttribution | null {
  return read(local(), FIRST_TOUCH_KEY);
}

export function getSessionTouch(): StoredAttribution | null {
  return read(session(), SESSION_TOUCH_KEY);
}

const eventFields = (a: ShareAttribution) => ({
  share_source: a.utm_source,
  share_medium: a.utm_medium,
  share_campaign: a.utm_campaign,
  share_content: a.utm_content,
  ref_code: a.ref,
});

/**
 * Call on every page load and route change. When the address carries tracking parameters it stores the touch and
 * sends `ew_share_arrival` once per distinct arrival in this browser session. Returns what it found, or null.
 */
export function captureAttribution(loc: { pathname: string; search: string }, now: Date = new Date()): StoredAttribution | null {
  const found = parseShareAttribution(loc.search);
  if (!found) return null;
  const touch: StoredAttribution = { ...found, landing_path: redactPath(loc.pathname), at: now.toISOString() };

  const previous = getSessionTouch();
  const same = !!previous
    && previous.utm_source === touch.utm_source && previous.utm_medium === touch.utm_medium
    && previous.utm_campaign === touch.utm_campaign && previous.utm_content === touch.utm_content
    && previous.ref === touch.ref && previous.landing_path === touch.landing_path;
  if (same) return previous;

  const isFirst = !getFirstTouch();
  if (isFirst) write(local(), FIRST_TOUCH_KEY, touch);
  write(session(), SESSION_TOUCH_KEY, touch);
  trackEvent("ew_share_arrival", { ...eventFields(touch), landing_path: touch.landing_path, first_touch: isFirst });
  return touch;
}

/** Fields for a conversion event (join request sent, account created): the first touch, or nothing. */
export function attributionEventFields(): Record<string, string> {
  const first = getFirstTouch();
  return first ? eventFields(first) : {};
}

type AccountUser = { id: string; created_at?: string; user_metadata?: Record<string, unknown> };
type AccountClient = { auth: { updateUser: (attrs: { data: Record<string, unknown> }) => Promise<unknown> } };

export type RecordOutcome = "saved" | "skipped";

/**
 * Saves the first touch on the signed-in person's own sign-in record, once. Skips demo visitors, people who
 * arrived with no tracked link, people opening their own link, and accounts that already have one saved.
 * Sends `sign_up` when the account was created after the tracked visit.
 */
export async function recordAttributionOnAccount(user: AccountUser | null | undefined, client: AccountClient): Promise<RecordOutcome> {
  if (!user?.id || isDemoMode() || user.id.startsWith("cc-demo-")) return "skipped";
  const first = getFirstTouch();
  if (!first) return "skipped";
  const flag = RECORDED_PREFIX + user.id;
  try {
    if (local()?.getItem(flag)) return "skipped";
  } catch { /* fall through: the account check below still prevents a second save */ }
  const done = () => { try { local()?.setItem(flag, "1"); } catch { /* ignore */ } };

  if (user.user_metadata?.cc_attribution || (first.ref && first.ref === refCodeForUser(user.id))) {
    done();
    return "skipped";
  }
  try {
    const result = (await client.auth.updateUser({
      data: {
        cc_attribution: {
          source: first.utm_source, medium: first.utm_medium, campaign: first.utm_campaign,
          content: first.utm_content, ref: first.ref, landing_path: first.landing_path, at: first.at,
        },
      },
    })) as { error?: unknown } | null | undefined;
    if (result?.error) return "skipped";
  } catch {
    return "skipped"; // offline: try again on the next sign-in
  }
  done();
  const created = Date.parse(user.created_at ?? "");
  if (Number.isFinite(created) && created >= Date.parse(first.at)) {
    trackEvent("sign_up", { method: "share_link", ...eventFields(first) });
  }
  return "saved";
}
