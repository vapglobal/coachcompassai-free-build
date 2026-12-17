import { useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import {
  Menu, Settings, Users, Database, BarChart3,
  Sliders, Calendar, History, BookOpen, Layout,
  ChevronRight, Home, Zap, FileText, Book, Camera, Bot, LogOut, Trophy, Dumbbell, QrCode
} from 'lucide-react';
import { Timer } from 'lucide-react';
import { ThemeToggle } from './ThemeToggle';
import { TeamSwitcher } from './TeamSwitcher';
import { useAuth } from '@/contexts/AuthContext';
import { useModuleSettings } from '@/hooks/useModuleSettings';
import { isHiddenInDemo, isDemoMode } from '@/lib/demoTeam';
import { leaveDemo } from '@/lib/demoExit';
import { InviteShareSheet } from '@/components/share/InviteShareSheet';
import { SocialLinks } from '@/components/share/SocialLinks';
import { WhatsNewMenuIcon } from '@/components/whatsnew/WhatsNewMenuIcon';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  requiresAdmin?: boolean;
  requiresCoach?: boolean;
  moduleKey?: 'skills' | 'gameday' | 'whiteboard' | 'analytics' | 'datahub' | 'games' | 'rules';
}

// Same order as the desktop top bar: the weekly coaching tools first, then everything else, then settings and help.
const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Main',
    items: [
      { href: '/', label: 'Home', icon: <Home className="w-4 h-4" /> },
      { href: '/gameday', label: 'Game Day', icon: <Trophy className="w-4 h-4" />, requiresCoach: true, moduleKey: 'gameday' },
      { href: '/roster', label: 'Roster', icon: <Users className="w-4 h-4" />, requiresAdmin: true },
      { href: '/drills', label: 'Drills & practice plans', icon: <Dumbbell className="w-4 h-4" />, requiresCoach: true },
      { href: '/calendar', label: 'Calendar', icon: <Calendar className="w-4 h-4" /> },
      { href: '/stats', label: 'Stats', icon: <BarChart3 className="w-4 h-4" /> },
      { href: '/team/members', label: 'Members & invites', icon: <Users className="w-4 h-4" /> },
    ],
  },
  {
    title: 'Coach Tools',
    items: [
      { href: '/whiteboard', label: 'Whiteboard', icon: <Layout className="w-4 h-4" />, requiresCoach: true, moduleKey: 'whiteboard' },
      { href: '/skills', label: 'Player skills', icon: <Sliders className="w-4 h-4" />, requiresCoach: true, moduleKey: 'skills' },
      { href: '/stopwatch', label: 'Stopwatch', icon: <Timer className="w-4 h-4" />, requiresCoach: true },
      { href: '/practice', label: 'Practice', icon: <FileText className="w-4 h-4" />, requiresCoach: true },
      { href: '/analytics', label: 'Analytics', icon: <Zap className="w-4 h-4" />, requiresCoach: true, moduleKey: 'analytics' },
      { href: '/games', label: 'Game history', icon: <History className="w-4 h-4" />, requiresCoach: true, moduleKey: 'games' },
      { href: '/media', label: 'Media Hub', icon: <Camera className="w-4 h-4" /> },
      { href: '/rules', label: 'Rules', icon: <BookOpen className="w-4 h-4" />, moduleKey: 'rules' },
      { href: '/data', label: 'Data Hub', icon: <Database className="w-4 h-4" />, requiresCoach: true, moduleKey: 'datahub' },
    ],
  },
  {
    title: 'Account',
    items: [
      { href: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" /> },
      { href: '/assistant-access', label: 'Connected AI assistants', icon: <Bot className="w-4 h-4" /> },
      { href: '/whats-new', label: "What's new", icon: <WhatsNewMenuIcon className="w-4 h-4" /> },
      { href: '/docs', label: 'Help', icon: <Book className="w-4 h-4" /> },
    ],
  },
];

export function MobileAdminMenu() {
  const [open, setOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const location = useLocation();
  const { isCoach, isAdmin, signOut } = useAuth();
  const { isModuleEnabled } = useModuleSettings();

  const isActive = (href: string) => {
    if (href.includes('?')) {
      return location.pathname + location.search === href;
    }
    return location.pathname === href;
  };

  const filterItems = (items: NavItem[]) => {
    return items.filter(item => {
      if (item.requiresAdmin && !isAdmin) return false;
      if (item.requiresCoach && !isCoach) return false;
      if (item.moduleKey && !isModuleEnabled(item.moduleKey)) return false;
      if (isHiddenInDemo(item.href)) return false;
      return true;
    });
  };

  return (
    <>
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button variant="ghost" size="icon" className="h-11 w-11 lg:hidden" aria-label="Open menu">
          <Menu className="w-5 h-5" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="w-72 p-0 flex flex-col">
        <SheetHeader className="p-3 border-b border-border shrink-0">
          <div className="flex items-center justify-between">
            <SheetTitle className="text-base">Navigation</SheetTitle>
            <ThemeToggle />
          </div>
        </SheetHeader>
        
        {/* Team Switcher */}
        <div className="p-3 border-b border-border shrink-0">
          <TeamSwitcher showLabel className="w-full" />
        </div>
        
        <nav className="flex-1 p-3 space-y-4 overflow-y-auto">
          {NAV_SECTIONS.map((section) => {
            const filteredItems = filterItems(section.items);
            if (filteredItems.length === 0) return null;

            return (
              <div key={section.title}>
                <h3 className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2">
                  {section.title}
                </h3>
                <div className="space-y-0.5">
                  {filteredItems.map((item) => (
                    <Link
                      key={item.href}
                      to={item.href}
                      onClick={() => setOpen(false)}
                      className={cn(
                        "flex items-center gap-2 px-2 py-2 rounded-lg text-sm font-medium transition-colors",
                        isActive(item.href)
                          ? "bg-primary text-primary-foreground"
                          : "text-foreground hover:bg-muted"
                      )}
                    >
                      {item.icon}
                      <span className="flex-1 text-sm">{item.label}</span>
                      <ChevronRight className="w-3 h-3 opacity-50" />
                    </Link>
                  ))}
                </div>
              </div>
            );
          })}
          
          {/* Bottom spacer for mobile scroll */}
          <div className="h-4" />
        </nav>
        <div className="shrink-0 space-y-2 border-t border-border p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button
            className="min-h-11 w-full justify-start gap-2"
            data-testid="menu-invite-share"
            onClick={() => { setOpen(false); setShareOpen(true); }}
          >
            <QrCode className="h-4 w-4" aria-hidden />
            Invite and share
          </Button>
          <Button
            variant="outline"
            className="min-h-11 w-full justify-start gap-2"
            onClick={() => { setOpen(false); if (isDemoMode()) leaveDemo('/'); else void signOut().then(() => window.location.assign('/auth')); }}
          >
            <LogOut className="h-4 w-4" aria-hidden />
            Sign out
          </Button>
          <SocialLinks surface="nav_menu" className="justify-center" />
        </div>
      </SheetContent>
    </Sheet>
    <InviteShareSheet open={shareOpen} onOpenChange={setShareOpen} surface="nav_menu" />
    </>
  );
}
