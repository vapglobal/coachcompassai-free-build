import { useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { RouteTemplate } from '@/data/routeLibrary';
import { useVisibleRoutes } from '@/hooks/useVisibleContent';
import { Zap, Target, Rocket, Sparkles } from 'lucide-react';

interface RouteLibraryProps {
  onRouteSelect: (route: RouteTemplate) => void;
  selectedRouteId?: string;
}

const CATEGORY_CONFIG = {
  quick: { label: 'Quick', icon: Zap, description: '0-5 yards' },
  medium: { label: 'Medium', icon: Target, description: '5-15 yards' },
  deep: { label: 'Deep', icon: Rocket, description: '15+ yards' },
  special: { label: 'Special', icon: Sparkles, description: 'Trick plays' },
};

function RouteMiniPreview({ route }: { route: RouteTemplate }) {
  // Create SVG path for mini preview
  const points = route.points;
  if (points.length < 2) return null;

  // Normalize to fit in 40x40 viewbox centered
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

  return (
    <svg viewBox="0 0 40 40" className="w-10 h-10">
      {/* Start dot */}
      <circle cx={normalized[0].x} cy={normalized[0].y} r="3" fill={route.color} />
      {/* Route line */}
      <path
        d={pathData}
        fill="none"
        stroke={route.color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* End arrow */}
      <circle
        cx={normalized[normalized.length - 1].x}
        cy={normalized[normalized.length - 1].y}
        r="2"
        fill={route.color}
      />
    </svg>
  );
}

export function RouteLibrary({ onRouteSelect, selectedRouteId }: RouteLibraryProps) {
  const [activeCategory, setActiveCategory] = useState<RouteTemplate['category']>('quick');

  const { byCategory } = useVisibleRoutes();
  const categoryRoutes = byCategory(activeCategory);

  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-sm flex items-center gap-2">
          <Target className="w-4 h-4 text-primary" />
          Route Library
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {/* Category tabs */}
        <Tabs value={activeCategory} onValueChange={(v) => setActiveCategory(v as RouteTemplate['category'])}>
          <TabsList className="grid grid-cols-4 h-8">
            {(Object.keys(CATEGORY_CONFIG) as RouteTemplate['category'][]).map(cat => {
              const config = CATEGORY_CONFIG[cat];
              return (
                <TabsTrigger key={cat} value={cat} className="text-xs gap-1 px-2">
                  <config.icon className="w-3 h-3" />
                  <span className="hidden sm:inline">{config.label}</span>
                </TabsTrigger>
              );
            })}
          </TabsList>
        </Tabs>

        {/* Route grid */}
        <div className="grid grid-cols-2 gap-2">
          {categoryRoutes.map(route => (
            <Tooltip key={route.id}>
              <TooltipTrigger asChild>
                <Button
                  variant={selectedRouteId === route.id ? 'default' : 'outline'}
                  className="h-auto py-2 px-2 flex flex-col items-center gap-1"
                  onClick={() => onRouteSelect(route)}
                >
                  <RouteMiniPreview route={route} />
                  <span className="text-xs font-medium">{route.shortName}</span>
                </Button>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[200px]">
                <div className="space-y-1">
                  <p className="font-semibold">{route.name}</p>
                  <p className="text-xs text-muted-foreground">{route.description}</p>
                </div>
              </TooltipContent>
            </Tooltip>
          ))}
        </div>

        {/* Quick tip */}
        <p className="text-[10px] text-muted-foreground text-center">
          Tap route, then tap player on field to apply
        </p>
      </CardContent>
    </Card>
  );
}
