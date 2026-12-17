import { DEMO_OWNER_ID, resetDemoStore } from "@/lib/demoTeam";

export const SIGN_UP_PATH = "/auth?tab=signup";
export const SIGN_IN_PATH = "/auth";

/**
 * The way out of demo mode. Demo mode is a fake local user, so every real path (sign up, sign in, the logo) goes
 * through here: it clears the demo identity and reloads, so the next screen is the real signed-out app.
 */
export function leaveDemo(target: string = SIGN_UP_PATH): void {
  try {
    localStorage.removeItem("coachcompass:offline-owner");
    Object.keys(localStorage)
      .filter((key) => key.includes(`:${DEMO_OWNER_ID}`) || key.includes(":cc-demo-"))
      .forEach((key) => localStorage.removeItem(key));
    resetDemoStore();
  } catch {
    /* storage blocked: the reload below still lands on the sign-up screen */
  }
  window.location.assign(target);
}
