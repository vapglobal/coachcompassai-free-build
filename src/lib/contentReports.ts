import { supabase } from '@/integrations/supabase/client';

export const REPORT_REASONS = [
  { value: 'offensive', label: 'Offensive or abusive' },
  { value: 'child_safety', label: 'Unsafe for a child' },
  { value: 'privacy', label: 'Private information, or a person who should not be shown' },
  { value: 'spam', label: 'Spam or not from this team' },
  { value: 'other', label: 'Something else' },
] as const;
export type ReportReason = (typeof REPORT_REASONS)[number]['value'];

export type ReportTarget = { contentType: 'media' | 'general'; contentId?: string; teamId?: string | null };

const SUPPORT_EMAIL = 'support@engineware.ai';

/** Files a report in public.content_reports. False if it did not save, so the person can email it instead. */
export async function sendReport(userId: string, target: ReportTarget, reason: ReportReason, details: string): Promise<boolean> {
  try {
    const { error } = await supabase.from('content_reports' as never).insert({
      reporter_id: userId,
      content_type: target.contentType,
      content_id: target.contentId ?? null,
      team_id: target.teamId ?? null,
      reason,
      details: details.trim() || null,
    } as never);
    return !error;
  } catch {
    return false;
  }
}

export function reportEmailLink(target: ReportTarget, reason: ReportReason | '', details: string): string {
  const body = [`Reason: ${reason || 'not chosen'}`, target.contentId ? `Item: ${target.contentType} ${target.contentId}` : '', details.trim()]
    .filter(Boolean)
    .join('\n');
  return `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent('CoachCompass content report')}&body=${encodeURIComponent(body)}`;
}
