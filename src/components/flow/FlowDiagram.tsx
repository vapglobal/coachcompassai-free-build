import { useEffect, useState } from 'react';
import type { LucideIcon } from 'lucide-react';
import { useReducedMotion } from '@/hooks/useReducedMotion';
import { cn } from '@/lib/utils';

export interface FlowStep { title: string; detail: string; icon: LucideIcon }

/**
 * Node-and-connector sequence. Each node lights up in turn as the pulse
 * travels the chain; completed nodes stay lit. Vertical on phones,
 * horizontal from md up. Static (all lit) under reduced motion.
 */
export function FlowDiagram({ steps, intervalMs = 1400, className, label }: {
  steps: FlowStep[]; intervalMs?: number; className?: string; label: string;
}) {
  const reduced = useReducedMotion();
  const [active, setActive] = useState(reduced ? steps.length : 0);

  useEffect(() => {
    if (reduced) { setActive(steps.length); return; }
    const id = window.setInterval(() => setActive(a => (a >= steps.length + 1 ? 0 : a + 1)), intervalMs);
    return () => window.clearInterval(id);
  }, [reduced, steps.length, intervalMs]);

  return (
    <ol aria-label={label} className={cn('relative flex flex-col gap-0 md:flex-row md:items-stretch', className)}>
      {steps.map((s, i) => {
        const lit = i < active;
        const current = i === active - 1;
        const Icon = s.icon;
        return (
          <li key={s.title} className="relative flex flex-1 md:flex-col md:items-center">
            {/* connector */}
            {i < steps.length - 1 && (
              <span aria-hidden className="absolute left-6 top-12 h-[calc(100%-3rem)] w-1 overflow-hidden rounded bg-border md:left-[calc(50%+1.5rem)] md:top-6 md:h-1 md:w-[calc(100%-3rem)]">
                <span className={cn('block h-full w-full origin-top bg-primary transition-transform duration-700 md:origin-left',
                  i < active - 1 ? 'scale-100' : 'scale-0')} />
              </span>
            )}
            <span className={cn(
              'relative z-10 flex h-12 w-12 shrink-0 items-center justify-center rounded-full border-2 transition-all duration-500',
              lit ? 'border-primary bg-primary text-primary-foreground shadow-lg shadow-primary/40' : 'border-border bg-card text-muted-foreground',
              current && !reduced && 'scale-110 ring-4 ring-primary/30',
            )}>
              <Icon className="h-5 w-5" />
            </span>
            <div className="ml-4 pb-8 md:ml-0 md:mt-3 md:px-2 md:pb-0 md:text-center">
              <p className="text-xs font-bold uppercase tracking-wider text-muted-foreground">Step {i + 1}</p>
              <p className={cn('font-black leading-tight transition-colors', lit ? 'text-foreground' : 'text-muted-foreground')}>{s.title}</p>
              <p className="mt-1 text-sm leading-tight text-muted-foreground">{s.detail}</p>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
