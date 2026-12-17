import { useState, useMemo } from 'react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { RouteTemplate } from '@/data/routeLibrary';
import { useVisibleRoutes } from '@/hooks/useVisibleContent';
import { Search, Zap, Target, Rocket, Sparkles, X } from 'lucide-react';
import { cn } from '@/lib/utils';

interface SearchableRouteSelectorProps {
  onRouteSelect: (route: RouteTemplate) => void;
  selectedRouteId?: string;
  compact?: boolean;
}

const CATEGORY_CONFIG = {
  quick: { label: 'Quick', icon: Zap, description: '0-5 yards', color: 'text-green-500' },
  medium: { label: 'Medium', icon: Target, description: '5-15 yards', color: 'text-blue-500' },
  deep: { label: 'Deep', icon: Rocket, description: '15+ yards', color: 'text-purple-500' },
  special: { label: 'Special', icon: Sparkles, description: 'Trick plays', color: 'text-orange-500' },
};

// Estimated speed multiplier for each route type
const ROUTE_SPEED_HINTS: Record<string, { speedFactor: number; description: string }> = {
  'flat': { speedFactor: 0.7, description: 'Short lateral - slower speed' },
  'bubble': { speedFactor: 0.6, description: 'Quick screen - deliberate pace' },
  'slant': { speedFactor: 0.85, description: 'Quick cut - moderate speed' },
  'hitch': { speedFactor: 0.8, description: 'Stop route - controlled' },
  'out': { speedFactor: 0.9, description: 'Sharp cut - good speed' },
  'in': { speedFactor: 0.9, description: 'Sharp cut inside - good speed' },
  'curl': { speedFactor: 0.85, description: 'Comeback - controlled speed' },
  'go': { speedFactor: 1.0, description: 'Full sprint - max speed' },
  'post': { speedFactor: 0.95, description: 'Deep angle - near max speed' },
  'corner': { speedFactor: 0.95, description: 'Deep angle - near max speed' },
  'seam': { speedFactor: 0.95, description: 'Straight deep - fast' },
  'wheel': { speedFactor: 0.9, description: 'Accelerating - builds to max' },
  'drag': { speedFactor: 0.75, description: 'Low cross - deliberate' },
  'swing': { speedFactor: 0.8, description: 'RB release - moderate' },
};

function RouteMiniPreview({ route }: { route: RouteTemplate }) {
  const points = route.points;
  if (points.length < 2) return null;

  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  
  const rangeX = maxX - minX || 1;
  const rangeY = maxY - minY || 1;
  const scale = Math.min(24 / rangeX, 24 / rangeY);
  
  const normalized = points.map(p => ({
    x: 16 + (p.x - (minX + maxX) / 2) * scale,
    y: 16 + (p.y - (minY + maxY) / 2) * scale,
  }));

  const pathData = normalized
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  return (
    <svg viewBox="0 0 32 32" className="w-8 h-8 shrink-0">
      <circle cx={normalized[0].x} cy={normalized[0].y} r="2.5" fill={route.color} />
      <path
        d={pathData}
        fill="none"
        stroke={route.color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={normalized[normalized.length - 1].x}
        cy={normalized[normalized.length - 1].y}
        r="1.5"
        fill={route.color}
      />
    </svg>
  );
}

export function SearchableRouteSelector({
  onRouteSelect,
  selectedRouteId,
  compact = false,
}: SearchableRouteSelectorProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<RouteTemplate['category'] | 'all'>('all');

  const { routes: allRoutes, byCategory } = useVisibleRoutes();

  // Filter and sort routes
  const filteredRoutes = useMemo(() => {
    let routes = activeCategory === 'all' 
      ? [...allRoutes]
      : byCategory(activeCategory);

    // Apply search filter
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      routes = routes.filter(r =>
        r.name.toLowerCase().includes(query) ||
        r.shortName.toLowerCase().includes(query) ||
        r.description.toLowerCase().includes(query)
      );
    }

    // Sort alphabetically within categories
    return routes.sort((a, b) => {
      if (a.category !== b.category) {
        const categoryOrder = ['quick', 'medium', 'deep', 'special'];
        return categoryOrder.indexOf(a.category) - categoryOrder.indexOf(b.category);
      }
      return a.name.localeCompare(b.name);
    });
  }, [searchQuery, activeCategory, allRoutes, byCategory]);

  // Group by category for display
  const groupedRoutes = useMemo(() => {
    const groups: Record<string, RouteTemplate[]> = {};
    filteredRoutes.forEach(route => {
      if (!groups[route.category]) {
        groups[route.category] = [];
      }
      groups[route.category].push(route);
    });
    return groups;
  }, [filteredRoutes]);

  const getSpeedHint = (route: RouteTemplate) => {
    return ROUTE_SPEED_HINTS[route.id] || { speedFactor: 0.85, description: 'Standard speed' };
  };

  return (
    <div className="space-y-2">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
        <Input
          placeholder="Search routes..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          className="pl-8 pr-8 h-9"
        />
        {searchQuery && (
          <Button
            variant="ghost"
            size="icon"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-6 w-6"
            onClick={() => setSearchQuery('')}
          >
            <X className="w-3 h-3" />
          </Button>
        )}
      </div>

      {/* Category Filter */}
      <div className="flex gap-1 flex-wrap">
        <Button
          variant={activeCategory === 'all' ? 'default' : 'outline'}
          size="sm"
          className="h-7 text-xs"
          onClick={() => setActiveCategory('all')}
        >
          All
        </Button>
        {(Object.keys(CATEGORY_CONFIG) as RouteTemplate['category'][]).map(cat => {
          const config = CATEGORY_CONFIG[cat];
          return (
            <Button
              key={cat}
              variant={activeCategory === cat ? 'default' : 'outline'}
              size="sm"
              className={cn("h-7 text-xs gap-1", activeCategory !== cat && config.color)}
              onClick={() => setActiveCategory(cat)}
            >
              <config.icon className="w-3 h-3" />
              {config.label}
            </Button>
          );
        })}
      </div>

      {/* Route List */}
      <ScrollArea className={compact ? "h-[200px]" : "h-[300px]"}>
        <div className="space-y-3 pr-2">
          {Object.entries(groupedRoutes).map(([category, routes]) => (
            <div key={category}>
              <div className="flex items-center gap-2 mb-1.5 sticky top-0 bg-background py-1">
                <span className="text-xs font-medium text-muted-foreground uppercase">
                  {CATEGORY_CONFIG[category as RouteTemplate['category']]?.label || category}
                </span>
                <Badge variant="secondary" className="text-[10px] h-4">
                  {routes.length}
                </Badge>
              </div>
              <div className="space-y-1">
                {routes.map(route => {
                  const speedHint = getSpeedHint(route);
                  const isSelected = selectedRouteId === route.id;
                  
                  return (
                    <Tooltip key={route.id}>
                      <TooltipTrigger asChild>
                        <button
                          onClick={() => onRouteSelect(route)}
                          className={cn(
                            "w-full flex items-center gap-2 p-2 rounded-lg text-left transition-colors",
                            isSelected
                              ? "bg-primary text-primary-foreground"
                              : "hover:bg-muted border border-transparent hover:border-border"
                          )}
                        >
                          <RouteMiniPreview route={route} />
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-sm truncate">{route.name}</span>
                              <span className="text-[10px] text-muted-foreground font-mono">
                                {route.shortName}
                              </span>
                            </div>
                            {!compact && (
                              <p className="text-xs text-muted-foreground truncate">
                                {route.description}
                              </p>
                            )}
                          </div>
                          {/* Speed indicator */}
                          <div className="shrink-0 flex items-center gap-1">
                            <div 
                              className="w-1.5 h-4 rounded-full"
                              style={{
                                background: `linear-gradient(to top, ${route.color} ${speedHint.speedFactor * 100}%, transparent ${speedHint.speedFactor * 100}%)`,
                                border: `1px solid ${route.color}`,
                              }}
                            />
                          </div>
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="right" className="max-w-[200px]">
                        <div className="space-y-1">
                          <p className="font-semibold">{route.name}</p>
                          <p className="text-xs">{route.description}</p>
                          <p className="text-xs text-muted-foreground">
                            Speed: {Math.round(speedHint.speedFactor * 100)}% - {speedHint.description}
                          </p>
                        </div>
                      </TooltipContent>
                    </Tooltip>
                  );
                })}
              </div>
            </div>
          ))}
          
          {filteredRoutes.length === 0 && (
            <div className="text-center py-8 text-muted-foreground text-sm">
              No routes match "{searchQuery}"
            </div>
          )}
        </div>
      </ScrollArea>

      <p className="text-[10px] text-muted-foreground text-center">
        Tap route, then tap player to apply • Speed bars show relative animation speed
      </p>
    </div>
  );
}
