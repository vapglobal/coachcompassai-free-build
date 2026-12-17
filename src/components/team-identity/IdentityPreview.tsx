import { Users } from 'lucide-react';
import type { TeamIdentity } from '@/lib/teamIdentity';
import { currentThemeMode, printAccent, themeColors, THEME_SURFACE, type ThemeMode } from '@/lib/teamIdentityTheme';

/**
 * A live look at the choice before it is saved: the app header, a button, a roster chip and the top of a
 * printout. The colours shown are the readable versions the app will really use on this light or dark theme.
 */
export function IdentityPreview({ identity, teamName, mode = currentThemeMode() }: { identity: TeamIdentity; teamName: string; mode?: ThemeMode }) {
  const t = themeColors(identity, mode);
  const dark = mode === 'dark';
  const surface = THEME_SURFACE[mode];
  const text = dark ? '#fafafa' : '#0a0a0a';
  const name = identity.displayName || teamName || 'TEAM';
  const adjusted = t.primary !== identity.primary;
  const paper = printAccent(identity);

  return (
    <div className="space-y-3" data-testid="identity-preview">
      <p className="text-sm font-medium">Preview</p>
      <div className="overflow-hidden rounded-md border" style={{ backgroundColor: surface, color: text }}>
        <div className="flex items-center gap-2 border-b px-3 py-2" style={{ borderColor: t.primary }} data-testid="preview-header">
          {identity.logoUrl
            ? <img src={identity.logoUrl} alt="" className="h-7 w-7 rounded object-contain" />
            : <span className="flex h-7 w-7 items-center justify-center rounded" style={{ backgroundColor: t.primary, color: t.primaryForeground }}><Users className="h-4 w-4" aria-hidden="true" /></span>}
          <span className="min-w-0 flex-1 truncate text-sm font-bold">{teamName || name}</span>
          <span className="text-xs font-semibold" style={{ color: t.primary }}>Game Day</span>
        </div>
        <div className="flex flex-wrap items-center gap-3 p-3">
          <span
            className="inline-flex min-h-11 items-center rounded-md px-4 text-sm font-semibold"
            style={{ backgroundColor: t.primary, color: t.primaryForeground }}
            data-testid="preview-button"
          >
            Start practice
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold"
            style={{ borderColor: t.primary, color: t.primary }}
            data-testid="preview-chip"
          >
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: t.accent }} />
            #12 {name}
          </span>
        </div>
      </div>
      <div className="rounded-md border bg-white p-3 text-black" data-testid="preview-print">
        <div className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-2">
            {identity.logoUrl && <img src={identity.logoUrl} alt="" className="h-6 w-auto object-contain" />}
            <span className="truncate text-sm font-bold">{teamName || name}</span>
          </span>
          <span className="text-[11px] font-bold tracking-wide">CoachCompass</span>
        </div>
        <div className="mt-1" style={{ borderTop: `2px solid ${paper}` }} />
        <p className="mt-1 text-[11px] text-neutral-600">Printouts stay white with thin lines in your colour, to save ink.</p>
      </div>
      {adjusted && (
        <p className="text-xs text-muted-foreground" data-testid="preview-adjusted">
          Your main colour is shown slightly {dark ? 'lighter' : 'darker'} on this {mode} screen so text and buttons stay easy to read.
        </p>
      )}
    </div>
  );
}
