import { Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useUnreadUpdates } from './useWhatsNew';

/** The What's new menu icon, with a dot while there is an update this member has not opened. */
export function WhatsNewMenuIcon({ className }: { className?: string }) {
  const unread = useUnreadUpdates().length;
  return (
    <span className={cn('relative inline-flex shrink-0', className)} data-testid="whats-new-menu-icon">
      <Sparkles className="h-full w-full" aria-hidden />
      {unread > 0 && (
        <>
          <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-primary ring-2 ring-background" data-testid="whats-new-dot" aria-hidden />
          <span className="sr-only">{unread} new</span>
        </>
      )}
    </span>
  );
}

export default WhatsNewMenuIcon;
