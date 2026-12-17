import { useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';

/**
 * App Store guideline 5.1.2(i): personal data may not reach a third-party AI until the person has been told where it
 * goes and has said yes. Every call to an AI function goes through invokeAi below; a test fails if one does not.
 *
 * The choice is stored per user in their sign-in record (user_metadata.ai_consent, so it follows them to a new
 * device and needs no database change), mirrored on the device so it holds if that save fails. Bump the version when
 * the outside services or the data sent change: everyone is asked again.
 */
// 2: the permission screen now names the AI service (Google Gemini); everyone is asked again (Apple 5.1.2(i), 2026-11-28).
export const AI_CONSENT_VERSION = 2;

export const AI_FUNCTIONS = [
  'ai-tag-media',
  'design-play',
  'face-match',
  'generate-montage',
  'generate-summary',
  'media-search',
  'ocr-lineup',
  'suggest-drills',
] as const;
export type AiFunction = (typeof AI_FUNCTIONS)[number];

export type AiChoice = 'allowed' | 'declined';
type StoredChoice = { choice: AiChoice; version: number; at: string };
type ConsentUser = { id: string; user_metadata?: Record<string, unknown> };

const LOCAL_PREFIX = 'coachcompass:ai-consent:';

function isStored(value: unknown): value is StoredChoice {
  const v = value as StoredChoice | null;
  return !!v && (v.choice === 'allowed' || v.choice === 'declined') && v.version === AI_CONSENT_VERSION && typeof v.at === 'string';
}

function readLocal(userId: string): StoredChoice | null {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(LOCAL_PREFIX + userId) ?? 'null');
    return isStored(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/** This person's current choice, or null when they have not been asked. The newest save wins. */
export function getAiChoice(user: ConsentUser | null | undefined): AiChoice | null {
  if (!user) return null;
  const local = readLocal(user.id);
  const saved = user.user_metadata?.ai_consent;
  const account = isStored(saved) ? saved : null;
  if (local && account) return Date.parse(local.at) >= Date.parse(account.at) ? local.choice : account.choice;
  return (local ?? account)?.choice ?? null;
}

// One small store, so the permission screen and the Settings switch stay in step without a provider.
const listeners = new Set<() => void>();
let revision = 0;
function changed() {
  revision += 1;
  listeners.forEach((listener) => listener());
}
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export async function saveAiChoice(userId: string, choice: AiChoice): Promise<void> {
  const stored: StoredChoice = { choice, version: AI_CONSENT_VERSION, at: new Date().toISOString() };
  try {
    localStorage.setItem(LOCAL_PREFIX + userId, JSON.stringify(stored));
  } catch { /* storage blocked: the account copy below still holds it */ }
  changed();
  try {
    await supabase.auth.updateUser({ data: { ai_consent: stored } });
  } catch { /* offline: this device keeps the choice */ }
}

/** The React view of a person's choice. */
export function useAiChoice(user: ConsentUser | null | undefined): AiChoice | null {
  useSyncExternalStore(subscribe, () => revision);
  return getAiChoice(user);
}

// The permission screen. Calls that arrive while it is open share one answer, so a batch of photos asks once.
let asking: { userId: string; promise: Promise<AiChoice | null>; settle: (choice: AiChoice | null) => void } | null = null;

function ask(userId: string): Promise<AiChoice | null> {
  if (asking) return asking.promise;
  let settle: (choice: AiChoice | null) => void = () => undefined;
  const promise = new Promise<AiChoice | null>((resolve) => {
    settle = resolve;
  });
  asking = { userId, promise, settle };
  changed();
  return promise;
}

/** Answer from the screen. null closes it without recording anything, so the next AI feature asks again. */
export function answerAiPrompt(choice: AiChoice | null): void {
  const current = asking;
  if (!current) return;
  asking = null;
  if (choice) void saveAiChoice(current.userId, choice);
  else changed();
  current.settle(choice);
}

export function useAiPromptOpen(): boolean {
  useSyncExternalStore(subscribe, () => revision);
  return asking !== null;
}

export type AiBlockedReason = 'demo' | 'signed_out' | 'not_allowed';

/** The AI feature did not run, and nothing left the app. The message says why, in words for the person. */
export class AiBlockedError extends Error {
  readonly reason: AiBlockedReason;
  constructor(reason: AiBlockedReason, message: string) {
    super(message);
    this.name = 'AiBlockedError';
    this.reason = reason;
  }
}

/** Resolves when this feature may send data to the outside AI service; otherwise throws AiBlockedError. Asks once. */
export async function ensureAiConsent(feature: string): Promise<void> {
  if (isDemoMode()) {
    throw new AiBlockedError('demo', `${feature} is off in demo mode, because demo mode never sends anything to an AI service. Create a free account to use it.`);
  }
  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;
  if (!user) throw new AiBlockedError('signed_out', `Sign in to use ${feature}.`);
  const choice = getAiChoice(user) ?? (await ask(user.id));
  if (choice !== 'allowed') {
    throw new AiBlockedError(
      'not_allowed',
      `${feature} did not run because AI is not allowed on your account, so nothing was sent. You can allow it in Settings, under AI data sharing.`,
    );
  }
}

/** The only way this app calls an AI function. Same result as supabase.functions.invoke, after the permission check. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export async function invokeAi<T = any>(fn: AiFunction, feature: string, options: { body: Record<string, unknown> }) {
  await ensureAiConsent(feature);
  return supabase.functions.invoke<T>(fn, options);
}

/** Shows why an AI feature did not run. False when the error is something else, for the caller to handle. */
export function notifyAiBlocked(error: unknown): boolean {
  if (!(error instanceof AiBlockedError)) return false;
  toast.error(error.message, error.reason === 'not_allowed'
    ? { action: { label: 'Open', onClick: () => window.location.assign('/account#ai-data-sharing') } }
    : undefined);
  return true;
}

/** For AI that rides along with something else, such as tagging on upload: says why and returns false, never throws. */
export async function aiAllowed(feature: string): Promise<boolean> {
  try {
    await ensureAiConsent(feature);
    return true;
  } catch (error) {
    if (!notifyAiBlocked(error)) throw error;
    return false;
  }
}
