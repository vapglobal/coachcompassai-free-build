import { Capacitor } from "@capacitor/core";
import { Share } from "@capacitor/share";

export type ShareOutcome = "shared" | "copied" | "cancelled" | "failed";

function isCancel(err: unknown): boolean {
  const text = err instanceof Error ? `${err.name} ${err.message}` : String(err);
  return /cancel|abort/i.test(text);
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    return false;
  }
}

/**
 * Hands a message to the person's own apps (Messages, Mail, WhatsApp...). Inside the iPhone app this is the
 * native share sheet: window.open(mailto:) and navigator.clipboard after an await both fail silently in the
 * app's web view, which is how invites used to go nowhere. On the web it uses the browser share sheet, then the
 * clipboard. The caller tells the person what happened from the returned outcome; nothing here fails silently.
 */
export async function shareMessage(input: { title: string; text: string }): Promise<ShareOutcome> {
  const { title, text } = input;
  if (Capacitor.isNativePlatform()) {
    try {
      await Share.share({ title, text, dialogTitle: title });
      return "shared";
    } catch (err) {
      if (isCancel(err)) return "cancelled";
      return (await copyText(text)) ? "copied" : "failed";
    }
  }
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ title, text });
      return "shared";
    } catch (err) {
      if (isCancel(err) && !/NotAllowed/i.test(String(err))) return "cancelled";
    }
  }
  return (await copyText(text)) ? "copied" : "failed";
}
