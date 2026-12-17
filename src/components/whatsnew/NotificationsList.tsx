import { Link } from 'react-router-dom';
import { CheckCheck, ChevronRight, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { shortDate, type AppNotification } from '@/lib/whatsNewNotifications';

export interface NotificationsListProps {
  items: AppNotification[];
  onMarkAllRead?: () => void;
  emptyText?: string;
  /** Called when an item is opened, so a popover or sheet holding the list can close. */
  onNavigate?: () => void;
}

/** The in-app notifications list: newest first, a dot on unread items, one tap opens the item. */
export function NotificationsList({ items, onMarkAllRead, emptyText = 'You are all caught up.', onNavigate }: NotificationsListProps) {
  const unread = items.filter((n) => n.unread).length;
  if (items.length === 0) {
    return <p className="rounded-md border p-3 text-sm text-muted-foreground" data-testid="notifications-empty">{emptyText}</p>;
  }
  return (
    <div className="space-y-2" data-testid="notifications-list">
      <div className="flex min-h-11 items-center justify-between gap-2">
        <p className="text-sm text-muted-foreground" aria-live="polite" data-testid="notifications-count">
          {unread > 0 ? `${unread} new` : 'Nothing new'}
        </p>
        {onMarkAllRead && unread > 0 && (
          <Button type="button" variant="ghost" className="min-h-11" onClick={onMarkAllRead} data-testid="notifications-mark-read">
            <CheckCheck className="mr-1.5 h-4 w-4" aria-hidden />Mark all read
          </Button>
        )}
      </div>
      <ul className="divide-y rounded-md border">
        {items.map((n) => (
          <li key={n.id}>
            <Link
              to={n.href}
              onClick={onNavigate}
              className="flex min-h-11 items-center gap-3 p-3 hover:bg-muted focus:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              data-testid="notification-item"
              data-unread={n.unread ? 'true' : 'false'}
            >
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                <Sparkles className="h-4 w-4" aria-hidden />
                {n.unread && <span className="absolute -right-0.5 -top-0.5 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background" aria-hidden />}
              </span>
              <span className="min-w-0 flex-1">
                <span className={`block text-sm leading-snug ${n.unread ? 'font-bold' : 'font-medium'}`}>
                  {n.title}{n.unread && <span className="sr-only"> (new)</span>}
                </span>
                <span className="line-clamp-2 text-sm text-muted-foreground">{n.body}</span>
              </span>
              <span className="shrink-0 text-xs text-muted-foreground">{shortDate(n.date)}</span>
              <ChevronRight className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export default NotificationsList;
