import { useState } from 'react';
import { Check, ChevronsUpDown, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from '@/components/ui/command';
import { cn } from '@/lib/utils';

export interface PickOption { value: string; label: string; hint?: string }

/**
 * Searchable type-ahead picker (owner UI rule: no giant native selects). `multiple` keeps the list open and
 * toggles; single mode closes on pick. Picked items show as removable chips under the button.
 */
export function MultiPick({
  label, placeholder, options, value, onChange, multiple = true, testId, emptyText = 'Nothing matches.',
}: {
  label: string;
  placeholder: string;
  options: PickOption[];
  value: string[];
  onChange: (next: string[]) => void;
  multiple?: boolean;
  testId: string;
  emptyText?: string;
}) {
  const [open, setOpen] = useState(false);
  const picked = options.filter((o) => value.includes(o.value));
  const toggle = (v: string) => {
    if (!multiple) { onChange(value[0] === v ? [] : [v]); setOpen(false); return; }
    onChange(value.includes(v) ? value.filter((x) => x !== v) : [...value, v]);
  };
  const shown = picked.length === 0 ? placeholder : multiple ? `${picked.length} picked` : picked[0].label;

  return (
    <div className="min-w-0">
      <span className="mb-1 block text-sm font-medium">{label}</span>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="outline" role="combobox" aria-expanded={open} aria-label={label}
            className="h-[44px] w-full justify-between text-base font-normal md:text-sm" data-testid={testId}>
            <span className="truncate">{shown}</span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[--radix-popover-trigger-width] min-w-[16rem] p-0" align="start">
          <Command>
            <CommandInput placeholder="Type to search" className="text-base md:text-sm" />
            <CommandList className="max-h-64">
              <CommandEmpty>{emptyText}</CommandEmpty>
              <CommandGroup>
                {options.map((o) => (
                  <CommandItem key={o.value} value={`${o.label} ${o.hint ?? ''}`} onSelect={() => toggle(o.value)} className="min-h-[44px]">
                    <Check className={cn('mr-2 h-4 w-4', value.includes(o.value) ? 'opacity-100' : 'opacity-0')} />
                    <span className="flex-1 truncate">{o.label}</span>
                    {o.hint && <span className="ml-2 text-xs text-muted-foreground">{o.hint}</span>}
                  </CommandItem>
                ))}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>
      {multiple && picked.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1" data-testid={`${testId}-chips`}>
          {picked.map((o) => (
            <button key={o.value} type="button" onClick={() => toggle(o.value)}
              className="inline-flex min-h-[32px] items-center gap-1 rounded-full border bg-muted px-2 text-xs"
              aria-label={`Remove ${o.label}`}>
              {o.label} <X className="h-3 w-3" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
