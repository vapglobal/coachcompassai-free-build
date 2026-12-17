import { useEffect } from 'react';
import { BrandLogo } from '@/components/BrandLogo';
import { BrandHome } from '@/components/BrandHome';
import { useAuth } from '@/contexts/AuthContext';
import { useModuleSettings } from '@/hooks/useModuleSettings';
import { GlobalSearch } from './GlobalSearch';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
  Users, BarChart3, Home, Layout, Database, Sliders, Calendar, ChevronDown,
  BookOpen, History, FileText, Zap, Camera, ArrowLeft, Trophy, Dumbbell
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { MobileAdminMenu } from './MobileAdminMenu';
import { AccountMenu } from './AccountMenu';
import { DevModeToggle } from './admin/DevModeToggle';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { isDemoMode, isHiddenInDemo } from '@/lib/demoTeam';
import { DemoBar } from './DemoBar';
import { ConnectionStatus } from './offline/ConnectionStatus';
import { TeamSwitcher } from './TeamSwitcher';
import { NotificationBell } from '@/components/whatsnew/NotificationBell';

export function Header({ mediaBackTo }: {mediaBackTo?: string} = {}) {
  const { user, isHeadCoach, isCoach, isAdmin } = useAuth();
  const { isModuleEnabled } = useModuleSettings();
  const location = useLocation();
  const navigate = useNavigate();
  const isPlatformAdmin = usePlatformAdmin();

  // Track navigation history in sessionStorage
  useEffect(() => {
    const history = JSON.parse(sessionStorage.getItem('nav-history') || '[]') as string[];
    if (history[history.length - 1] !== location.pathname) {
      history.push(location.pathname);
      if (history.length > 20) history.shift();
      sessionStorage.setItem('nav-history', JSON.stringify(history));
    }
  }, [location.pathname]);

  const canGoBack = () => {
    const history = JSON.parse(sessionStorage.getItem('nav-history') || '[]') as string[];
    return history.length > 1;
  };

  const goBack = () => {
    const history = JSON.parse(sessionStorage.getItem('nav-history') || '[]') as string[];
    if (history.length > 1) {
      history.pop(); // remove current
      const prev = history[history.length - 1];
      sessionStorage.setItem('nav-history', JSON.stringify(history));
      navigate(prev);
    }
  };

  // Standard top bar: logo (home) on the left, the few things a coach opens every week in the middle,
  // and one account menu on the right (Settings, Help, Sign out). Everything else is one tap away under "More".
  const primaryNav = [
    { href: '/', label: 'Home', icon: Home, show: true },
    { href: '/gameday', label: 'Game Day', icon: Trophy, show: isCoach && isModuleEnabled('gameday') },
    { href: isHeadCoach ? '/roster' : '/skills', label: 'Roster', icon: Users, show: isCoach },
    { href: '/drills', label: 'Drills', icon: Dumbbell, show: isCoach },
    { href: '/calendar', label: 'Calendar', icon: Calendar, show: true },
    { href: '/stats', label: 'Stats', icon: BarChart3, show: true },
  ].filter(item => item.show);

  const moreNav = [
    { href: '/whiteboard', label: 'Whiteboard', icon: Layout, show: isCoach && isModuleEnabled('whiteboard') },
    { href: '/skills', label: 'Player skills', icon: Sliders, show: isCoach && isModuleEnabled('skills') && isHeadCoach },
    { href: '/practice', label: 'Practice', icon: FileText, show: isCoach },
    { href: '/analytics', label: 'Analytics', icon: Zap, show: isCoach && isModuleEnabled('analytics') },
    { href: '/games', label: 'Game history', icon: History, show: isCoach && isModuleEnabled('games') },
    { href: '/media', label: 'Media Hub', icon: Camera, show: true },
    { href: '/rules', label: 'Rules', icon: BookOpen, show: isModuleEnabled('rules') },
    { href: '/team/members', label: 'Members & invites', icon: Users, show: true },
    { href: '/data', label: 'Data Hub', icon: Database, show: isAdmin && isModuleEnabled('datahub') && !isHiddenInDemo('/data') },
  ].filter(item => item.show);

  const isActive = (href: string) => location.pathname === href;

  return (
    <header data-hide-when-maximized className="sticky top-0 z-50 w-full border-b border-border bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
      <div className="container flex h-14 min-w-0 items-center justify-between gap-2 [@media(orientation:landscape)_and_(max-height:500px)]:h-11">
        {/* Left: back, menu (phones), logo = home, team */}
        <div className="flex min-w-0 shrink-0 items-center gap-1.5">
          {user && (mediaBackTo ? (
            <Button asChild variant="ghost" size="icon" className="h-11 w-9">
              <Link to={mediaBackTo} title="Back to Media Hub" aria-label="Back to Media Hub">
                <ArrowLeft className="w-4 h-4" />
              </Link>
            </Button>
          ) : canGoBack() && location.pathname !== '/' && (
            <Button variant="ghost" size="icon" onClick={goBack} className="h-11 w-9" title="Go back" aria-label="Go back">
              <ArrowLeft className="w-4 h-4" />
            </Button>
          ))}
          {user && <MobileAdminMenu />}
          <BrandHome>
            <BrandLogo size={36} className="rounded-lg" />
            <div className="hidden sm:block">
              <p className="text-base font-bold leading-none">CoachCompass</p>
              <p className="text-[9px] text-muted-foreground leading-none mt-0.5">
                powered by engineware.ai
              </p>
            </div>
          </BrandHome>
          {user && <TeamSwitcher compact className="hidden md:flex" />}
        </div>

        {/* Middle: primary actions (wide screens; phones use the menu) */}
        {user && (
          <nav aria-label="Main" className="hidden min-w-0 items-center gap-1 xl:flex">
            {primaryNav.map((item) => (
              <Link
                key={item.label}
                to={item.href}
                aria-current={isActive(item.href) ? 'page' : undefined}
                className={cn(
                  "flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-colors",
                  isActive(item.href)
                    ? "bg-primary text-primary-foreground"
                    : "text-muted-foreground hover:bg-muted hover:text-foreground"
                )}
              >
                <item.icon className="w-4 h-4" />
                {item.label}
              </Link>
            ))}
            {moreNav.length > 0 && (
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button variant="ghost" size="sm" className="gap-1 text-muted-foreground">
                    More
                    <ChevronDown className="w-3 h-3" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="center" className="w-52">
                  {moreNav.map((item) => (
                    <DropdownMenuItem key={item.href} asChild>
                      <Link to={item.href} className="flex items-center gap-2">
                        <item.icon className="w-4 h-4" />
                        {item.label}
                      </Link>
                    </DropdownMenuItem>
                  ))}
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </nav>
        )}

        {/* Right: search, connection, account menu */}
        {user && (
          <div className="flex min-w-0 items-center gap-1">
            {/* One search, always in the top bar: a magnifying glass on phones and tablets, a box on wide screens. */}
            <div className="shrink-0 xl:w-40 2xl:w-52">
              <GlobalSearch />
            </div>
            <NotificationBell />
            <ConnectionStatus />
            {isPlatformAdmin && <DevModeToggle compact />}
            <AccountMenu />
          </div>
        )}
      </div>
      {isDemoMode() && <DemoBar />}
    </header>
  );
}
