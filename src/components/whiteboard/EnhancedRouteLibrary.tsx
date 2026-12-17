import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { RouteTemplate } from '@/data/routeLibrary';
import { useVisibleRoutes } from '@/hooks/useVisibleContent';
import { Zap, Target, Rocket, Sparkles, MousePointer2, Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EnhancedRouteLibraryProps {
  onRouteSelect: (route: RouteTemplate) => void;
  selectedRoute: RouteTemplate | null;
  isActive: boolean;
}

const CATEGORY_CONFIG = {
  quick: { label: 'Quick', icon: Zap, description: '0-5 yards', color: 'text-blue-500' },
  medium: { label: 'Medium', icon: Target, description: '5-15 yards', color: 'text-orange-500' },
  deep: { label: 'Deep', icon: Rocket, description: '15+ yards', color: 'text-red-500' },
  special: { label: 'Special', icon: Sparkles, description: 'Trick plays', color: 'text-purple-500' },
};

function RouteMiniPreview({ route, size = 'md' }: { route: RouteTemplate; size?: 'sm' | 'md' }) {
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
  const scale = Math.min(30 / rangeX, 30 / rangeY);
  
  const normalized = points.map(p => ({
    x: 20 + (p.x - (minX + maxX) / 2) * scale,
    y: 20 + (p.y - (minY + maxY) / 2) * scale,
  }));

  const pathData = normalized
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  const svgSize = size === 'sm' ? 'w-8 h-8' : 'w-12 h-12';

  return (
    <svg viewBox="0 0 40 40" className={svgSize}>
      <circle cx={normalized[0].x} cy={normalized[0].y} r="3" fill={route.color} />
      <path
        d={pathData}
        fill="none"
        stroke={route.color}
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx={normalized[normalized.length - 1].x}
        cy={normalized[normalized.length - 1].y}
        r="2.5"
        fill={route.color}
      />
    </svg>
  );
}

export function EnhancedRouteLibrary({ onRouteSelect, selectedRoute, isActive }: EnhancedRouteLibraryProps) {
  const [activeCategory, setActiveCategory] = useState<RouteTemplate['category']>('quick');
  const { byCategory } = useVisibleRoutes();
  const categoryRoutes = byCategory(activeCategory);

  return (
    <TooltipProvider delayDuration={200}>
      <Card className={cn(
        "transition-all",
        isActive && "ring-2 ring-orange-500"
      )}>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-sm flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              Route Library
            </CardTitle>
            {selectedRoute && (
              <Badge variant="default" className="gap-1 bg-orange-500">
                <Check className="w-3 h-3" />
                {selectedRoute.shortName}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          {/* Instruction Banner */}
          {isActive && (
            <div className="bg-orange-500/10 border border-orange-500/30 rounded-md px-3 py-2 text-sm flex items-center gap-2">
              <MousePointer2 className="w-4 h-4 text-orange-500" />
              <span>
                {selectedRoute 
                  ? `Now tap a player on the field to apply "${selectedRoute.name}"`
                  : 'Select a route below, then tap a player on the field'
                }
              </span>
            </div>
          )}

          {/* Category tabs */}
          <Tabs value={activeCategory} onValueChange={(v) => setActiveCategory(v as RouteTemplate['category'])}>
            <TabsList className="grid grid-cols-4 h-9">
              {(Object.keys(CATEGORY_CONFIG) as RouteTemplate['category'][]).map(cat => {
                const config = CATEGORY_CONFIG[cat];
                return (
                  <TabsTrigger key={cat} value={cat} className="text-xs gap-1 px-1.5">
                    <config.icon className={cn("w-3 h-3", config.color)} />
                    <span className="hidden sm:inline">{config.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
          </Tabs>

          {/* Route grid */}
          <div className="grid grid-cols-2 gap-2">
            {categoryRoutes.map(route => {
              const isSelected = selectedRoute?.id === route.id;
              
              return (
                <Tooltip key={route.id}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={isSelected ? 'default' : 'outline'}
                      className={cn(
                        "h-auto py-2 px-2 flex flex-col items-center gap-1 transition-all",
                        isSelected && "bg-orange-500 hover:bg-orange-600 ring-2 ring-orange-300"
                      )}
                      onClick={() => onRouteSelect(route)}
                    >
                      <RouteMiniPreview route={route} />
                      <span className="text-xs font-medium">{route.shortName}</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[220px]">
                    <div className="space-y-1">
                      <p className="font-semibold">{route.name}</p>
                      <p className="text-xs text-muted-foreground">{route.description}</p>
                      <p className="text-xs text-primary">Click to select → Tap player to apply</p>
                    </div>
                  </TooltipContent>
                </Tooltip>
              );
            })}
          </div>

          {/* Clear selection */}
          {selectedRoute && (
            <Button 
              variant="ghost" 
              size="sm" 
              className="w-full text-xs"
              onClick={() => onRouteSelect(null as any)}
            >
              Clear Selection
            </Button>
          )}
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}
