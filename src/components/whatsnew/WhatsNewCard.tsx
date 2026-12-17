import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Clock, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import type { FeatureUpdate } from '@/data/featureUpdates';
import type { SnoozeChoice } from '@/lib/whatsNew';

export interface WhatsNewCardProps {
  update: FeatureUpdate;
  onShow: () => void;
  onLater: (choice: SnoozeChoice) => void;
  onDismiss: () => void;
}

/** The compact "What's new" card: one update, three answers (Show me, Later, Dismiss). */
export function WhatsNewCard({ update, onShow, onLater, onDismiss }: WhatsNewCardProps) {
  const [choosing, setChoosing] = useState(false);
  return (
    <aside
      aria-label="What's new"
      data-testid="whats-new-card"
      data-update={update.id}
      data-hide-when-maximized
      className="fixed bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-3 right-20 z-40 rounded-lg border border-primary/40 bg-card p-3 text-card-foreground shadow-xl sm:left-auto sm:right-24 sm:w-[22rem] print:hidden"
    >
      <p className="flex items-center gap-1.5 text-xs font-bold uppercase text-primary">
        <Sparkles className="h-3.5 w-3.5" aria-hidden />What's new
      </p>
      <h2 className="mt-1 text-base font-bold leading-tight" data-testid="whats-new-card-title">{update.title}</h2>
      <p className="mt-1 line-clamp-3 text-sm leading-snug text-muted-foreground">{update.benefit}</p>
      {choosing ? (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="group" aria-label="Remind me">
          <span className="flex items-center gap-1 text-sm text-muted-foreground"><Clock className="h-4 w-4" aria-hidden />Remind me</span>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onLater('tomorrow')} data-testid="whats-new-later-tomorrow">Tomorrow</Button>
          <Button type="button" variant="outline" className="min-h-11" onClick={() => onLater('next-week')} data-testid="whats-new-later-week">Next week</Button>
        </div>
      ) : (
        <div className="mt-2 flex flex-wrap items-center gap-1.5">
          <Button type="button" className="min-h-11 px-3" onClick={onShow} data-testid="whats-new-show">
            Show me<ArrowRight className="ml-1 h-4 w-4" aria-hidden />
          </Button>
          <Button type="button" variant="outline" className="min-h-11 px-3" onClick={() => setChoosing(true)} data-testid="whats-new-later">Later</Button>
          <Button type="button" variant="ghost" className="min-h-11 px-2.5" onClick={onDismiss} data-testid="whats-new-dismiss">Dismiss</Button>
        </div>
      )}
      <Link to="/whats-new" className="mt-1 hidden min-h-11 items-center text-sm font-medium text-primary underline-offset-2 hover:underline sm:inline-flex" data-testid="whats-new-all">
        See everything new
      </Link>
    </aside>
  );
}

export default WhatsNewCard;
