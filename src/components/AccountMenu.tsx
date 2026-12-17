// Top-right account menu: the standard place for everything about "me" rather than the team.
// Settings, Help and Sign out live here so the top bar holds only what a coach needs on the sideline.
// Account deletion is NOT here: it sits at the bottom of Settings > Account, behind a confirmation.
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { Bot, CircleUser, HelpCircle, LogOut, MessageSquarePlus, Moon, QrCode, RefreshCw, Settings, Sun } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { useAuth } from '@/contexts/AuthContext';
import { ROLE_LABELS } from '@/types';
import { isDemoMode, isHiddenInDemo } from '@/lib/demoTeam';
import { leaveDemo } from '@/lib/demoExit';
import { prefersDarkTheme, setThemePreference } from '@/lib/theme';
import { useFeedback } from '@/components/feedback/FeedbackProvider';
import { InviteShareSheet } from '@/components/share/InviteShareSheet';
import { WhatsNewMenuIcon } from '@/components/whatsnew/WhatsNewMenuIcon';

export function AccountMenu() {
  const { user, userRole, signOut, isAdmin } = useAuth();
  const queryClient = useQueryClient();
  const feedback = useFeedback();
  const [dark, setDark] = useState(prefersDarkTheme);
  const [shareOpen, setShareOpen] = useState(false);
  const name = userRole?.name || user?.email?.split('@')[0] || 'Account';
  const role = userRole ? ROLE_LABELS[userRole.role as keyof typeof ROLE_LABELS] || userRole.role : '';
  const initial = name.trim().charAt(0).toUpperCase() || '?';

  const refresh = async () => {
    try {
      await queryClient.invalidateQueries();
      toast.success('Data refreshed');
    } catch {
      toast.error('Could not refresh. Check your connection.');
    }
  };

  return (
    <>
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" className="h-11 gap-2 rounded-full px-1.5 sm:pr-3" aria-label="Account menu" data-testid="account-menu">
          <span className="flex h-8 w-8 items-center justify-center rounded-full bg-primary text-sm font-black text-primary-foreground" aria-hidden>
            {initial}
          </span>
          <span className="hidden max-w-[120px] truncate text-sm font-semibold xl:inline">{name}</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="space-y-0.5">
          <p className="truncate text-sm font-semibold">{name}</p>
          {role && <p className="text-xs font-normal text-muted-foreground">{role}</p>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" onSelect={() => setShareOpen(true)} data-testid="account-menu-invite-share">
          <QrCode className="mr-2 h-4 w-4" />Invite and share
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link to="/settings"><Settings className="mr-2 h-4 w-4" />Settings</Link>
        </DropdownMenuItem>
        {isAdmin && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link to="/settings?tab=account"><CircleUser className="mr-2 h-4 w-4" />Account</Link>
          </DropdownMenuItem>
        )}
        {!isHiddenInDemo('/assistant-access') && (
          <DropdownMenuItem asChild className="min-h-11">
            <Link to="/assistant-access"><Bot className="mr-2 h-4 w-4" />Connected AI assistants</Link>
          </DropdownMenuItem>
        )}
        <DropdownMenuItem asChild className="min-h-11">
          <Link to="/whats-new" data-testid="account-menu-whats-new"><WhatsNewMenuIcon className="mr-2 h-4 w-4" />What's new</Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild className="min-h-11">
          <Link to="/docs"><HelpCircle className="mr-2 h-4 w-4" />Help</Link>
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onSelect={() => feedback.open('idea')} data-testid="account-menu-feedback">
          <MessageSquarePlus className="mr-2 h-4 w-4" />Feature requests &amp; feedback
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="min-h-11" onSelect={(e) => { e.preventDefault(); const next = !dark; setDark(next); setThemePreference(next); }}>
          {dark ? <Sun className="mr-2 h-4 w-4" /> : <Moon className="mr-2 h-4 w-4" />}
          {dark ? 'Light mode' : 'Dark mode'}
        </DropdownMenuItem>
        <DropdownMenuItem className="min-h-11" onSelect={() => { void refresh(); }}>
          <RefreshCw className="mr-2 h-4 w-4" />Refresh data
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="min-h-11 font-semibold"
          onSelect={() => { if (isDemoMode()) leaveDemo('/'); else void signOut().then(() => window.location.assign('/auth')); }}
        >
          <LogOut className="mr-2 h-4 w-4" />Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
    <InviteShareSheet open={shareOpen} onOpenChange={setShareOpen} surface="account_menu" />
    </>
  );
}

export default AccountMenu;
