import { useMemo, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { cn } from '@/lib/utils';
import {
  describeToPalettes, paletteColors, paletteSwatches, searchPalettes, type PaletteMatch, type TeamColors,
} from '@/lib/teamIdentity';

export const SUGGESTED_NOTICE = 'Suggested colours only: common colour schemes for youth teams, not the official colours of any professional or college team.';

const sameColors = (a: TeamColors, b: TeamColors): boolean =>
  a.primary === b.primary && a.secondary === b.secondary && a.accent === b.accent;

export function Swatches({ colors, className }: { colors: string[]; className?: string }) {
  return (
    <span className={cn('flex shrink-0 overflow-hidden rounded-md border border-border', className)} aria-hidden="true">
      {colors.map((c, i) => <span key={`${c}-${i}`} className="h-7 w-5" style={{ backgroundColor: c }} />)}
    </span>
  );
}

function PaletteOption({ match, selected, onPick }: { match: PaletteMatch; selected: boolean; onPick: (colors: TeamColors) => void }) {
  const { palette, mascot } = match;
  return (
    <button
      type="button"
      role="option"
      aria-selected={selected}
      onClick={() => onPick(paletteColors(palette))}
      data-testid={`palette-${palette.id}`}
      className={cn(
        'flex min-h-11 w-full items-center gap-3 rounded-md border px-3 py-1.5 text-left transition-colors',
        selected ? 'border-primary bg-muted' : 'border-transparent hover:bg-muted',
      )}
    >
      <Swatches colors={paletteSwatches(palette)} />
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-semibold">{palette.name}</span>
        <span className="block truncate text-xs text-muted-foreground">
          {mascot ? `Suggested colours: ${mascot[0].toUpperCase()}${mascot.slice(1)}` : 'Suggested colours'}
        </span>
      </span>
      {selected && <Check className="h-4 w-4 shrink-0 text-primary" aria-label="Selected" />}
    </button>
  );
}

/** Search the curated palettes by mascot or colour. Every option shows its swatches. */
export function PalettePicker({ value, onPick }: { value: TeamColors; onPick: (colors: TeamColors) => void }) {
  const [query, setQuery] = useState('');
  const matches = useMemo(() => searchPalettes(query), [query]);
  return (
    <div className="space-y-2" data-testid="palette-picker">
      <Label htmlFor="palette-search">Find colours by mascot or colour</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input
          id="palette-search"
          type="search"
          inputMode="search"
          autoComplete="off"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Type a mascot or a colour: Broncos, Ducks, green"
          className="min-h-11 pl-9 text-base"
          data-testid="palette-search"
        />
      </div>
      <p className="text-xs text-muted-foreground" aria-live="polite" data-testid="palette-count">
        {matches.length} {matches.length === 1 ? 'colour scheme' : 'colour schemes'}
      </p>
      <div role="listbox" aria-label="Suggested colour schemes" className="max-h-72 space-y-1 overflow-y-auto rounded-md border p-1">
        {matches.length === 0 && (
          <p className="p-3 text-sm text-muted-foreground">Nothing matches. Try a colour word, or set your own colours below.</p>
        )}
        {matches.map((m) => (
          <PaletteOption key={m.palette.id} match={m} selected={sameColors(paletteColors(m.palette), value)} onPick={onPick} />
        ))}
      </div>
      <p className="text-xs text-muted-foreground">{SUGGESTED_NOTICE}</p>
    </div>
  );
}

/** "Describe it": colour and mascot words in a sentence are matched to palettes on this device. */
export function DescribeColors({ value, onPick }: { value: TeamColors; onPick: (colors: TeamColors) => void }) {
  const [text, setText] = useState('');
  const result = useMemo(() => describeToPalettes(text, 5), [text]);
  const hasText = text.trim().length > 0;
  return (
    <div className="space-y-2" data-testid="describe-colors">
      <Label htmlFor="describe-colors-input">Or describe your colours</Label>
      <Textarea
        id="describe-colors-input"
        rows={2}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder="Dark green jerseys with yellow trim"
        className="min-h-[72px] text-base"
        data-testid="describe-input"
      />
      {hasText && result.colors.length === 0 && result.matches.length === 0 && (
        <p className="text-sm text-muted-foreground">No colour words found yet. Try words like navy, gold, forest green or maroon.</p>
      )}
      {result.colors.length > 0 && (
        <p className="text-xs text-muted-foreground" data-testid="describe-understood">Understood: {result.colors.map((c) => c.word).join(', ')}</p>
      )}
      {(result.custom || result.matches.length > 0) && (
        <div role="listbox" aria-label="Colours matching your description" className="space-y-1 rounded-md border p-1">
          {result.custom && (
            <button
              type="button"
              role="option"
              aria-selected={sameColors(result.custom, value)}
              onClick={() => onPick(result.custom as TeamColors)}
              data-testid="describe-custom"
              className={cn(
                'flex min-h-11 w-full items-center gap-3 rounded-md border px-3 py-1.5 text-left transition-colors',
                sameColors(result.custom, value) ? 'border-primary bg-muted' : 'border-transparent hover:bg-muted',
              )}
            >
              <Swatches colors={[...new Set([result.custom.primary, result.custom.secondary, result.custom.accent])]} />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">Exactly as described</span>
                <span className="block truncate text-xs text-muted-foreground">{result.colors.map((c) => c.word).join(', ')}</span>
              </span>
            </button>
          )}
          {result.matches.map((m) => (
            <PaletteOption key={m.palette.id} match={m} selected={sameColors(paletteColors(m.palette), value)} onPick={onPick} />
          ))}
        </div>
      )}
    </div>
  );
}
