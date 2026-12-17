import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Sparkles } from 'lucide-react';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { featureGuideCards } from '@/lib/whatsNewGuides';

/** "New features" at the top of the Help page: one guide per feature update, newest first. Opens and closes. */
export function FeatureGuidesList() {
  const guides = featureGuideCards();
  const [open, setOpen] = useState(() => {
    try { return window.matchMedia('(min-width: 640px)').matches; } catch { return false; }
  });
  if (guides.length === 0) return null;
  return (
    <Collapsible open={open} onOpenChange={setOpen} className="mb-4 rounded-lg border bg-card" data-testid="feature-guides">
      <CollapsibleTrigger className="flex min-h-11 w-full items-center justify-between gap-2 px-3 py-2 text-left text-base font-semibold focus:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        <span className="flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" aria-hidden />New features<span className="text-sm font-normal text-muted-foreground">{guides.length} guides</span></span>
        <ChevronDown className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180' : ''}`} aria-hidden />
      </CollapsibleTrigger>
      <CollapsibleContent>
        <ul className="divide-y border-t">
          {guides.map((g) => (
            <li key={g.slug}>
              <Link to={`/help/${g.slug}`} className="block min-h-11 px-3 py-2 hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring" data-testid="feature-guide-link">
                <span className="block text-sm font-medium">{g.title}</span>
                <span className="block text-sm text-muted-foreground">{g.summary}</span>
              </Link>
            </li>
          ))}
        </ul>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default FeatureGuidesList;
