import { DEFAULT_PUBLIC_APP_ORIGIN } from "@/lib/publicOrigin";

/**
 * The one place the public download links live. Invite messages always point at GET_APP_URL, a page on the
 * website, so moving from TestFlight to the App Store is a web deploy and never needs a new app build.
 */
export const GET_APP_URL = `${DEFAULT_PUBLIC_APP_ORIGIN}/get`;

/** Public TestFlight link. Swap for the App Store link when version 2.4.3 goes live. */
export const IOS_DOWNLOAD_URL = "https://testflight.apple.com/join/AW1r7JAh";

/** Apple's TestFlight app on the App Store. */
export const TESTFLIGHT_APP_URL = "https://apps.apple.com/app/testflight/id899247664";

export type BetaState = "checking" | "open" | "closed" | "full" | "unknown";

/** Whether Apple's join page lets people in. Always the production address: the Lovable site and the app have no /api. */
export async function fetchBetaState(): Promise<BetaState> {
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 8000);
  try {
    const res = await fetch(`${DEFAULT_PUBLIC_APP_ORIGIN}/api/testflight-status`, { signal: stop.signal });
    const reason = res.ok ? (await res.json())?.reason : "unknown";
    return reason === "open" || reason === "closed" || reason === "full" ? reason : "unknown";
  } catch {
    return "unknown";
  } finally {
    clearTimeout(timer);
  }
}

/** What a coach sends to someone joining their team. Works whether or not they have the app yet. */
export function buildTeamInviteMessage(teamName: string, joinLink: string, joinCode?: string | null): string {
  const lines = [
    `You're invited to join ${teamName} on CoachCompass.`,
    "",
    `Open this link to join: ${joinLink}`,
  ];
  if (joinCode) lines.push(`Team code: ${joinCode}`);
  lines.push("", `Prefer the iPhone app? ${GET_APP_URL}`);
  return lines.join("\n");
}

/** Invite for a person whose role is already saved against their email. */
export function buildEmailInviteMessage(roleLabel: string, signUpLink: string, name?: string): string {
  return [
    `${name?.trim() ? `Hi ${name.trim()}, you've` : "You've"} been invited to CoachCompass as ${roleLabel}.`,
    "",
    `Sign up here with this email address: ${signUpLink}`,
    "",
    `Prefer the iPhone app? ${GET_APP_URL}`,
  ].join("\n");
}
