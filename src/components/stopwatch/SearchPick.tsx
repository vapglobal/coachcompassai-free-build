import { useState, type ReactNode } from 'react';
import { Check, ChevronsUpDown, Plus } from 'lucide-react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

export interface SearchOption { value: string; label: string; hint?: string }

/**
 * One-pick searchable dropdown sized for a thumb (no native select). The button shows the current pick;
 * typing filters; `onAdd` (optional) offers "add what I typed" at the bottom of the list.
 */
export function SearchPick({
  label, value, options, onChange, testId, placeholder = 'Pick one', className, icon, onAdd, addLabel = 'Add',
}: {
  label: string;
  value: string | null;
  options: SearchOption[];
  onChange: (value: string) => void;
  testId: string;
  placeholder?: string;
  className?: string;
  icon?: ReactNode;
  onAdd?: (typed: string) => void;
  addLabel?: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const current = options.find((o) => o.value === value);
  const tokens = query.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = options.filter((o) => tokens.every((t) => `${o.label} ${o.hint ?? ''}`.toLowerCase().includes(t)));

  return (
    <Popover open={open} onOpenChange={(o) => { setOpen(o); if (!o) setQuery(''); }}>
      <PopoverTrigger asChild>
        <button
          type="button" role="combobox" aria-expanded={open} aria-label={label} data-testid={testId}
          className={cn('flex min-h-11 min-w-0 items-center gap-2 rounded-lg border border-white/25 bg-black/45 px-3 text-left text-base font-semibold text-white backdrop-blur', className)}
        >
          {icon}
          <span className="min-w-0 flex-1 truncate">{current ? current.label : placeholder}</span>
          <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-70" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[min(22rem,calc(100vw-1.5rem))] p-0" align="start">
        <Command shouldFilter={false}>
          <CommandInput placeholder="Type to search" className="text-base" value={query} onValueChange={setQuery} />
          <CommandList className="max-h-64">
            <CommandEmpty>Nothing matches.</CommandEmpty>
            <CommandGroup>
              {shown.map((o) => (
                <CommandItem key={o.value} value={o.value} onSelect={() => { onChange(o.value); setOpen(false); setQuery(''); }} className="min-h-[44px] text-base" data-testid={`${testId}-option-${o.value}`}>
                  <Check className={cn('mr-2 h-4 w-4', o.value === value ? 'opacity-100' : 'opacity-0')} />
                  <span className="flex-1 truncate">{o.label}</span>
                  {o.hint && <span className="ml-2 text-xs text-muted-foreground">{o.hint}</span>}
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
          {onAdd && (
            <button
              type="button" data-testid={`${testId}-add`}
              className="flex min-h-11 w-full items-center gap-2 border-t px-3 text-left text-sm font-semibold text-primary disabled:opacity-50"
              disabled={!query.trim()}
              onClick={() => { onAdd(query.trim()); setOpen(false); setQuery(''); }}
            >
              <Plus className="h-4 w-4" /> {addLabel}{query.trim() ? `: "${query.trim()}"` : ' (type a name first)'}
            </button>
          )}
        </Command>
      </PopoverContent>
    </Popover>
  );
}
