/**
 * What every printout says about itself: team, coach, when it was printed (with time zone), the app
 * version, and a trace ID that leads back to the practice plan or drill it was printed from.
 */

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string | null | undefined): boolean => typeof value === 'string' && UUID_RE.test(value);

function hash32(text: string, seed: number): number {
  let h = seed ^ text.length;
  for (let i = 0; i < text.length; i += 1) {
    h = Math.imul(h ^ text.charCodeAt(i), 0x9e3779b1);
    h = (h << 13) | (h >>> 19);
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/**
 * A UUID worked out from a piece of text: the same text always gives the same UUID, on any device.
 * Shaped as a version 8 (custom) UUID so it is never mistaken for a random database id.
 */
export function stableUuid(seed: string): string {
  const hex = [0x811c9dc5, 0x01000193, 0xdeadbeef, 0x41c6ce57]
    .map((s, i) => hash32(`${i}:${seed}`, s).toString(16).padStart(8, '0'))
    .join('')
    .split('');
  hex[12] = '8';
  hex[16] = ((parseInt(hex[16], 16) & 0x3) | 0x8).toString(16);
  const s = hex.join('');
  return `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20, 32)}`;
}

/**
 * The trace ID of a practice plan. A saved plan's id is already a UUID and is used as is. A plan that only
 * lives on this device ("plan-1a2b3c4d") or ships with the app gets a UUID worked out from that id, so it is
 * the same on every print.
 */
export function planTraceId(plan: { id: string; traceId?: string | null }): string {
  if (isUuid(plan.traceId)) return (plan.traceId as string).toLowerCase();
  if (isUuid(plan.id)) return plan.id.toLowerCase();
  return stableUuid(`coachcompass:practice-plan:${plan.id}`);
}

/** The trace ID of a single drill sheet. */
export function drillTraceId(drillId: string): string {
  return isUuid(drillId) ? drillId.toLowerCase() : stableUuid(`coachcompass:drill:${drillId}`);
}

/** The first eight characters, in two groups, easy to read out over the phone: "1A2B-3C4D". */
export function traceShortCode(uuid: string): string {
  const head = uuid.replace(/-/g, '').slice(0, 8).toUpperCase();
  return `${head.slice(0, 4)}-${head.slice(4, 8)}`;
}

/** "Nov 11, 2026, 3:42 PM PST": date, time and the time zone it was printed in. */
export function formatPrintedAt(date: Date, timeZone?: string, locale = 'en-US'): string {
  try {
    return new Intl.DateTimeFormat(locale, {
      year: 'numeric', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit', timeZoneName: 'short',
      ...(timeZone ? { timeZone } : {}),
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

/** The same version and build the app's own footer shows (see BuildStamp). */
export function appVersionLabel(): string {
  return `${__APP_VERSION__} (${__BUILD_SHA__})`;
}

export interface PrintMeta {
  teamName: string;
  coachName: string;
  printedAt: string;
  appVersion: string;
  traceId: string;
  traceShort: string;
}

export interface PrintMetaInput {
  teamName?: string | null;
  coachName?: string | null;
  traceId: string;
  now?: Date;
  timeZone?: string;
  appVersion?: string;
}

export function buildPrintMeta(input: PrintMetaInput): PrintMeta {
  return {
    teamName: (input.teamName ?? '').trim(),
    coachName: (input.coachName ?? '').trim(),
    printedAt: formatPrintedAt(input.now ?? new Date(), input.timeZone),
    appVersion: input.appVersion ?? appVersionLabel(),
    traceId: input.traceId,
    traceShort: traceShortCode(input.traceId),
  };
}

const BLANK = '________________';

/** The meta line, as labelled parts. A missing team or coach name prints as a blank to write on. */
export function printMetaParts(meta: PrintMeta): Array<{ label: string; value: string }> {
  return [
    { label: 'Team', value: meta.teamName || BLANK },
    { label: 'Coach', value: meta.coachName || BLANK },
    { label: 'Printed', value: meta.printedAt },
    { label: 'App version', value: meta.appVersion },
    { label: 'Trace', value: meta.traceShort },
  ];
}

export const printMetaLine = (meta: PrintMeta): string =>
  printMetaParts(meta).map((part) => `${part.label}: ${part.value}`).join(' | ');
