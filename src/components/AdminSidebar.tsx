import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { 
  Settings, Users, Shield, Database, BarChart3, 
  Sliders, Calendar, History, BookOpen, Layout,
  ChevronRight, Home, Zap, FileText, ClipboardList, Book, Camera
} from 'lucide-react';
import { Timer } from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuleSettings } from '@/hooks/useModuleSettings';
import { isHiddenInDemo } from '@/lib/demoTeam';

interface NavItem {
  href: string;
  label: string;
  icon: React.ReactNode;
  badge?: string;
  requiresAdmin?: boolean;
  requiresCoach?: boolean;
  moduleKey?: 'skills' | 'gameday' | 'whiteboard' | 'analytics' | 'datahub' | 'games' | 'rules';
}

const NAV_SECTIONS: { title: string; items: NavItem[] }[] = [
  {
    title: 'Main',
    items: [
      { href: '/', label: 'Dashboard', icon: <Home className="w-4 h-4" /> },
      { href: '/stats', label: 'Stat Tracker', icon: <BarChart3 className="w-4 h-4" /> },
      { href: '/team/members', label: 'Members & invites', icon: <Users className="w-4 h-4" /> },
      { href: '/rules', label: 'Rules Reference', icon: <BookOpen className="w-4 h-4" />, moduleKey: 'rules' },
    ],
  },
  {
    title: 'Coach Tools',
    items: [
      { href: '/skills', label: 'Player Skills', icon: <Sliders className="w-4 h-4" />, badge: 'Edit', requiresCoach: true, moduleKey: 'skills' },
      { href: '/gameday', label: 'Game Day', icon: <Calendar className="w-4 h-4" />, requiresCoach: true, moduleKey: 'gameday' },
      { href: '/whiteboard', label: 'Whiteboard', icon: <Layout className="w-4 h-4" />, requiresCoach: true, moduleKey: 'whiteboard' },
      { href: '/analytics', label: 'Analytics', icon: <Zap className="w-4 h-4" />, requiresCoach: true, moduleKey: 'analytics' },
      { href: '/drills', label: 'Drills & Practice Plans', icon: <ClipboardList className="w-4 h-4" />, requiresCoach: true, badge: 'New' },
      { href: '/stopwatch', label: 'Stopwatch', icon: <Timer className="w-4 h-4" />, requiresCoach: true, badge: 'New' },
      { href: '/practice', label: 'Practice & Summaries', icon: <FileText className="w-4 h-4" />, requiresCoach: true },
      { href: '/games', label: 'Game History', icon: <History className="w-4 h-4" />, requiresCoach: true, moduleKey: 'games' },
      { href: '/media', label: 'Media Hub', icon: <Camera className="w-4 h-4" />, badge: 'New' },
    ],
  },
  {
    title: 'Admin',
    items: [
      { href: '/roster', label: 'Roster Management', icon: <Users className="w-4 h-4" />, requiresAdmin: true },
      { href: '/data', label: 'Data Hub', icon: <Database className="w-4 h-4" />, requiresCoach: true, moduleKey: 'datahub' },
      { href: '/settings', label: 'Settings', icon: <Settings className="w-4 h-4" />, requiresAdmin: true, badge: 'Admin' },
      { href: '/settings?tab=users', label: 'User Management', icon: <Users className="w-4 h-4" />, requiresAdmin: true },
      { href: '/settings?tab=permissions', label: 'Role Permissions', icon: <Shield className="w-4 h-4" />, requiresAdmin: true },
      { href: '/settings?tab=modules', label: 'Modules', icon: <Settings className="w-4 h-4" />, requiresAdmin: true },
    ],
  },
  {
    title: 'Help',
    items: [
      { href: '/docs', label: 'Documentation', icon: <Book className="w-4 h-4" /> },
    ],
  },
];

export function AdminSidebar() {
  const location = useLocation();
  const { isCoach, isHeadCoach, isAdmin } = useAuth();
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
    <aside className="hidden lg:flex flex-col w-64 border-r border-border bg-card h-[calc(100vh-4rem)] sticky top-16 overflow-y-auto">
      <nav className="p-4 space-y-6">
        {NAV_SECTIONS.map((section) => {
          const filteredItems = filterItems(section.items);
          if (filteredItems.length === 0) return null;

          return (
            <div key={section.title}>
              <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-2 px-2">
                {section.title}
              </h3>
              <div className="space-y-1">
                {filteredItems.map((item) => (
                  <Link
                    key={item.href}
                    to={item.href}
                    className={cn(
                      "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                      isActive(item.href)
                        ? "bg-primary text-primary-foreground"
                        : "text-muted-foreground hover:bg-muted hover:text-foreground"
                    )}
                  >
                    {item.icon}
                    <span className="flex-1">{item.label}</span>
                    {item.badge && (
                      <span className={cn(
                        "text-[10px] px-1.5 py-0.5 rounded font-medium",
                        item.badge === 'Admin' 
                          ? "bg-destructive/20 text-destructive" 
                          : "bg-primary/20 text-primary"
                      )}>
                        {item.badge}
                      </span>
                    )}
                    <ChevronRight className="w-3 h-3 opacity-50" />
                  </Link>
                ))}
              </div>
            </div>
          );
        })}
      </nav>
    </aside>
  );
}
