import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { useIsMobile } from '@/hooks/use-mobile';
import { NotificationsList } from './NotificationsList';
import { useNotifications } from './useWhatsNew';

/**
 * The bell in the top bar. A dot shows while something is unread (the same count as the What's new menu
 * entry). It opens the notifications list in a small panel on wide screens and a sheet on phones.
 * Signed-out visitors do not get a bell.
 */
export function NotificationBell() {
  const { items, unread, ready, markAllRead } = useNotifications();
  const phone = useIsMobile();
  const [open, setOpen] = useState(false);
  if (!ready) return null;

  const close = () => setOpen(false);
  const trigger = (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="relative h-11 w-11 shrink-0 text-muted-foreground xl:h-9 xl:w-9"
      aria-label={unread > 0 ? `Notifications, ${unread} new` : 'Notifications'}
      data-testid="notification-bell"
    >
      <Bell className="h-5 w-5 xl:h-4 xl:w-4" aria-hidden />
      {unread > 0 && <span className="absolute right-2 top-2 h-2.5 w-2.5 rounded-full bg-primary ring-2 ring-background xl:right-1.5 xl:top-1.5" data-testid="notification-bell-dot" aria-hidden />}
    </Button>
  );
  const body = (
    <div className="space-y-2" data-testid="notification-panel">
      <NotificationsList items={items} onMarkAllRead={markAllRead} onNavigate={close} />
      <Button asChild variant="outline" className="min-h-11 w-full">
        <Link to="/whats-new" onClick={close} data-testid="notifications-see-all">See all<ArrowRight className="ml-1 h-4 w-4" aria-hidden /></Link>
      </Button>
    </div>
  );

  if (phone) {
    return (
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger asChild>{trigger}</SheetTrigger>
        <SheetContent side="right" className="flex w-full flex-col gap-3 overflow-y-auto p-4 sm:max-w-md" data-testid="notification-sheet">
          <SheetHeader className="pr-10 text-left">
            <SheetTitle>Notifications</SheetTitle>
            <SheetDescription>New features and updates for you.</SheetDescription>
          </SheetHeader>
          {body}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>{trigger}</PopoverTrigger>
      <PopoverContent align="end" className="max-h-[80vh] w-96 max-w-[calc(100vw-1.5rem)] overflow-y-auto p-3" data-testid="notification-popover">
        <p className="mb-1 text-base font-semibold">Notifications</p>
        {body}
      </PopoverContent>
    </Popover>
  );
}

export default NotificationBell;
