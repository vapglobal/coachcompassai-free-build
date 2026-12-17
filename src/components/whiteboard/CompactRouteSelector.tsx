import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { RouteTemplate } from '@/data/routeLibrary';
import { useVisibleRoutes } from '@/hooks/useVisibleContent';
import { cn } from '@/lib/utils';
import { X } from 'lucide-react';

interface CompactRouteSelectorProps {
  selectedRoute: RouteTemplate | null;
  onRouteSelect: (route: RouteTemplate | null) => void;
}

function RouteMiniIcon({ route, size = 24 }: { route: RouteTemplate; size?: number }) {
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
  const scale = Math.min(18 / rangeX, 18 / rangeY);
  
  const normalized = points.map(p => ({
    x: 12 + (p.x - (minX + maxX) / 2) * scale,
    y: 12 + (p.y - (minY + maxY) / 2) * scale,
  }));

  const pathData = normalized
    .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
    .join(' ');

  return (
    <svg viewBox="0 0 24 24" width={size} height={size}>
      <circle cx={normalized[0].x} cy={normalized[0].y} r="2" fill={route.color} />
      <path
        d={pathData}
        fill="none"
        stroke={route.color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function CompactRouteSelector({ selectedRoute, onRouteSelect }: CompactRouteSelectorProps) {
  // Show only most common routes in the compact view
  const { routes: allRoutes } = useVisibleRoutes();
  const commonRoutes = allRoutes.filter(r => 
    ['go', 'slant', 'out', 'in', 'curl', 'post', 'corner', 'screen'].includes(r.id)
  );

  return (
    <TooltipProvider delayDuration={100}>
      <div className="flex items-center gap-1 p-2 bg-card/95 backdrop-blur-sm rounded-lg border overflow-x-auto">
        <span className="text-[10px] font-medium text-muted-foreground whitespace-nowrap px-1">
          Route:
        </span>
        
        {commonRoutes.map(route => {
          const isSelected = selectedRoute?.id === route.id;
          
          return (
            <Tooltip key={route.id}>
              <TooltipTrigger asChild>
                <button
                  onClick={() => onRouteSelect(isSelected ? null : route)}
                  className={cn(
                    "w-9 h-9 rounded-lg flex items-center justify-center border-2 transition-all touch-manipulation",
                    "hover:scale-110 active:scale-95",
                    isSelected 
                      ? "border-orange-500 bg-orange-500/20" 
                      : "border-transparent bg-muted/50 hover:bg-muted"
                  )}
                >
                  <RouteMiniIcon route={route} />
                </button>
              </TooltipTrigger>
              <TooltipContent side="bottom" className="text-xs">
                <p className="font-medium">{route.name}</p>
                <p className="text-muted-foreground">{route.description}</p>
              </TooltipContent>
            </Tooltip>
          );
        })}
        
        {selectedRoute && (
          <Button
            variant="ghost"
            size="sm"
            className="h-8 w-8 p-0 ml-1"
            onClick={() => onRouteSelect(null)}
          >
            <X className="w-4 h-4" />
          </Button>
        )}
        
        {selectedRoute && (
          <span className="text-[10px] text-orange-500 font-medium whitespace-nowrap ml-1">
            Tap player
          </span>
        )}
      </div>
    </TooltipProvider>
  );
}
