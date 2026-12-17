import { Link } from 'react-router-dom';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { 
  Layout, Users, BarChart3, BookOpen, History, ArrowRight, PieChart,
  CalendarDays, Database, Sliders, Calendar, Book, Settings2, X, Camera
} from 'lucide-react';
import { useAuth } from '@/contexts/AuthContext';
import { useModuleSettings } from '@/hooks/useModuleSettings';
import { useDashboardLayout, DASHBOARD_CARDS } from '@/hooks/useDashboardLayout';
import { useState } from 'react';
import { isHiddenInDemo } from '@/lib/demoTeam';
import { cn } from '@/lib/utils';

// Icon mapping
const ICONS: Record<string, React.ComponentType<{ className?: string }>> = {
  Sliders, CalendarDays, BarChart3, PieChart, Layout, Database, 
  Users, History, Calendar, BookOpen, Book, Camera,
};

// Route mapping
const ROUTES: Record<string, string> = {
  skills: '/skills',
  gameday: '/gameday',
  stats: '/stats',
  analytics: '/analytics',
  whiteboard: '/whiteboard',
  data: '/data',
  roster: '/roster',
  games: '/games',
  calendar: '/calendar',
  media: '/media',
  rules: '/rules',
  docs: '/docs',
};

// Badge config
const BADGES: Record<string, { text: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
  skills: { text: 'Edit', variant: 'destructive' },
  gameday: { text: 'Live', variant: 'default' },
  roster: { text: 'Admin', variant: 'destructive' },
  calendar: { text: 'Spark', variant: 'secondary' },
};

interface QuickNavCardProps {
  id: string;
  to: string;
  title: string;
  description: string;
  icon: React.ReactNode;
  badge?: { text: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' };
  isEditing?: boolean;
  onRemove?: () => void;
}

function QuickNavCard({ id, to, title, description, icon, badge, isEditing, onRemove }: QuickNavCardProps) {
  return (
    <div className="relative group">
      {isEditing && onRemove && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }}
          className="absolute -top-2 -right-2 z-10 w-6 h-6 bg-destructive text-destructive-foreground rounded-full flex items-center justify-center shadow-md hover:scale-110 transition-transform"
        >
          <X className="w-3 h-3" />
        </button>
      )}
      <Link to={to}>
        <Card className={cn(
          "relative overflow-hidden transition-all hover:shadow-lg hover:scale-[1.01] active:scale-[0.99] hover:border-primary/50",
          isEditing && "ring-2 ring-primary/30 ring-dashed"
        )}>
          <CardContent className="p-3">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-lg bg-primary/10 text-primary flex-shrink-0">
                {icon}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h3 className="font-semibold text-sm leading-tight">{title}</h3>
                  {badge && (
                    <Badge variant={badge.variant} className="text-[10px] px-1.5 py-0">
                      {badge.text}
                    </Badge>
                  )}
                </div>
                <p className="text-xs text-muted-foreground line-clamp-1">{description}</p>
              </div>
              <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary transition-colors flex-shrink-0" />
            </div>
          </CardContent>
        </Card>
      </Link>
    </div>
  );
}

export function QuickNavCards() {
  const { isCoach, isHeadCoach, isAdmin } = useAuth();
  const { isModuleEnabled } = useModuleSettings();
  const { layout, isCardEnabled, toggleCard, resetLayout } = useDashboardLayout();
  const [isEditing, setIsEditing] = useState(false);

  // Filter cards based on permissions and module settings
  const visibleCards = DASHBOARD_CARDS.filter(card => {
    // Pages that are hidden in demo mode never show a card
    if (isHiddenInDemo(ROUTES[card.id] || '')) return false;
    // Check role requirements
    if (card.requiresAdmin && !isAdmin) return false;
    if (card.requiresCoach && !isCoach) return false;
    
    // Check module settings
    if (card.moduleKey && !isModuleEnabled(card.moduleKey as any)) return false;
    
    // Check if user has enabled this card (unless editing)
    if (!isEditing && !isCardEnabled(card.id)) return false;
    
    return true;
  });

  // Sort by user's order preference
  const sortedCards = [...visibleCards].sort((a, b) => {
    const aIndex = layout.cardOrder.indexOf(a.id);
    const bIndex = layout.cardOrder.indexOf(b.id);
    if (aIndex === -1 && bIndex === -1) return 0;
    if (aIndex === -1) return 1;
    if (bIndex === -1) return -1;
    return aIndex - bIndex;
  });

  return (
    <div className="space-y-3">
      {/* Edit controls */}
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-medium text-muted-foreground">Quick Access</h2>
        <div className="flex items-center gap-2">
          {isEditing && (
            <Button variant="ghost" size="sm" onClick={resetLayout} className="text-xs h-7">
              Reset
            </Button>
          )}
          <Button
            variant={isEditing ? "default" : "ghost"}
            size="sm"
            onClick={() => setIsEditing(!isEditing)}
            className="text-xs h-7 gap-1"
          >
            <Settings2 className="w-3 h-3" />
            {isEditing ? 'Done' : 'Customize'}
          </Button>
        </div>
      </div>

      {/* Cards grid */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
        {sortedCards.map((card) => {
          const Icon = ICONS[card.icon] || Layout;
          const isEnabled = isCardEnabled(card.id);
          
          return (
            <div 
              key={card.id} 
              className={cn(!isEnabled && isEditing && "opacity-50")}
            >
              <QuickNavCard
                id={card.id}
                to={ROUTES[card.id] || '/'}
                title={card.label}
                description={card.description}
                icon={<Icon className="w-5 h-5" />}
                badge={BADGES[card.id]}
                isEditing={isEditing}
                onRemove={isEditing ? () => toggleCard(card.id) : undefined}
              />
            </div>
          );
        })}
      </div>

      {/* Add cards panel when editing */}
      {isEditing && (
        <div className="border-t pt-3">
          <p className="text-xs text-muted-foreground mb-2">Hidden cards (tap to add):</p>
          <div className="flex flex-wrap gap-2">
            {DASHBOARD_CARDS.filter(card => {
              if (isHiddenInDemo(ROUTES[card.id] || '')) return false;
              // Only show cards the user can access
              if (card.requiresAdmin && !isAdmin) return false;
              if (card.requiresCoach && !isCoach) return false;
              if (card.moduleKey && !isModuleEnabled(card.moduleKey as any)) return false;
              // Only show hidden cards
              return !isCardEnabled(card.id);
            }).map(card => (
              <Button
                key={card.id}
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={() => toggleCard(card.id)}
              >
                + {card.label}
              </Button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
