import { useState } from 'react';
import { Check, ChevronsUpDown } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';
import type { FacetOption } from '@/lib/drillCatalog';

/**
 * Searchable, type-ahead dropdown with a drill count on every option (owner UI rule: no giant
 * native selects). `value` of `all` means "no filter".
 */
export function FacetCombobox({
  label, value, options, allLabel, allCount, onChange, testId,
}: {
  label: string;
  value: string;
  options: FacetOption[];
  allLabel: string;
  allCount: number;
  onChange: (value: string) => void;
  testId: string;
}) {
  const [open, setOpen] = useState(false);
  const current = options.find((o) => o.value === value);
  const shown = value === 'all' ? allLabel : current?.label ?? value;

  const pick = (v: string) => {
    onChange(v);
    setOpen(false);
  };

  return (
    <div className="min-w-0">
      <span className="mb-0.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            aria-label={`${label}: ${shown}`}
            data-testid={`facet-${testId}`}
            className={cn('h-11 w-full justify-between gap-1 px-3 text-left text-base font-normal md:text-sm', value !== 'all' && 'border-primary bg-primary/5')}
          >
            <span className="truncate">{shown}</span>
            <ChevronsUpDown className="h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[min(18rem,calc(100vw-2rem))] p-0" align="start">
          <Command>
            <CommandInput placeholder={`Search ${label.toLowerCase()}`} className="h-11 text-base md:text-sm" data-testid={`facet-${testId}-search`} />
            <CommandList>
              <CommandEmpty>No match.</CommandEmpty>
              <CommandGroup>
                <CommandItem value={`all ${allLabel}`} onSelect={() => pick('all')} className="min-h-11" data-testid={`facet-${testId}-option-all`}>
                  <Check className={cn('mr-2 h-4 w-4', value === 'all' ? 'opacity-100' : 'opacity-0')} />
                  <span className="flex-1">{allLabel}</span>
                  <span className="text-xs text-muted-foreground">{allCount}</span>
                </CommandItem>
                {options.map((o) => (
                  <CommandItem key={o.value} value={`${o.label} ${o.value}`} onSelect={() => pick(o.value)} className="min-h-11" data-testid={`facet-${testId}-option-${o.value}`}>
                    <Check className={cn('mr-2 h-4 w-4', value === o.value ? 'opacity-100' : 'opacity-0')} />
                    <span className="flex-1">{o.label}</span>
                    <span className="text-xs text-muted-foreground" aria-label={`${o.count} drills`}>{o.count}</span>
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
    </div>
  );
}
