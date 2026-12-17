import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { 
  QBDropback, 
  ExchangeType, 
  QB_DROPBACK_PATHS, 
  EXCHANGE_CONFIGS 
} from '@/types/playbookEnhanced';
import { cn } from '@/lib/utils';
import { 
  ArrowDown, 
  ArrowLeft, 
  ArrowRight, 
  Repeat, 
  Handshake,
  Zap,
  Target
} from 'lucide-react';

interface QBActionSelectorProps {
  selectedDropback?: QBDropback;
  selectedExchange?: ExchangeType;
  onSelectDropback: (dropback: QBDropback) => void;
  onSelectExchange: (exchange: ExchangeType) => void;
  compact?: boolean;
  className?: string;
}

const DROPBACK_GROUPS = {
  'Pocket': ['3-step', '5-step', '7-step', 'shotgun-set'] as QBDropback[],
  'Bootleg': ['bootleg-left', 'bootleg-right'] as QBDropback[],
  'Sprint/Roll': ['rollout-left', 'rollout-right', 'sprint-out-left', 'sprint-out-right'] as QBDropback[],
};

const DROPBACK_LABELS: Record<QBDropback, { label: string; icon: React.ReactNode }> = {
  '3-step': { label: '3 Step', icon: <ArrowDown className="w-3 h-3" /> },
  '5-step': { label: '5 Step', icon: <ArrowDown className="w-4 h-4" /> },
  '7-step': { label: '7 Step', icon: <ArrowDown className="w-5 h-5" /> },
  'shotgun-set': { label: 'Set', icon: <Target className="w-4 h-4" /> },
  'bootleg-left': { label: 'Boot L', icon: <ArrowLeft className="w-4 h-4" /> },
  'bootleg-right': { label: 'Boot R', icon: <ArrowRight className="w-4 h-4" /> },
  'rollout-left': { label: 'Roll L', icon: <ArrowLeft className="w-4 h-4" /> },
  'rollout-right': { label: 'Roll R', icon: <ArrowRight className="w-4 h-4" /> },
  'sprint-out-left': { label: 'Sprint L', icon: <Zap className="w-4 h-4" /> },
  'sprint-out-right': { label: 'Sprint R', icon: <Zap className="w-4 h-4" /> },
};

export function QBActionSelector({
  selectedDropback,
  selectedExchange,
  onSelectDropback,
  onSelectExchange,
  compact = false,
  className,
}: QBActionSelectorProps) {
  const [open, setOpen] = useState(false);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button 
          variant="outline" 
          size={compact ? "sm" : "default"}
          className={cn("gap-2", compact && "h-8 px-2", className)}
        >
          <span className="text-lg">🎯</span>
          {selectedDropback ? (
            <span className="text-xs">{DROPBACK_LABELS[selectedDropback].label}</span>
          ) : (
            <span className="text-xs">QB Action</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="start">
        <Tabs defaultValue="dropback" className="w-full">
          <TabsList className="grid w-full grid-cols-2">
            <TabsTrigger value="dropback" className="gap-1">
              <ArrowDown className="w-3 h-3" />
              Dropback
            </TabsTrigger>
            <TabsTrigger value="exchange" className="gap-1">
              <Handshake className="w-3 h-3" />
              Exchange
            </TabsTrigger>
          </TabsList>
          
          <TabsContent value="dropback" className="p-2 space-y-3">
            {Object.entries(DROPBACK_GROUPS).map(([groupName, dropbacks]) => (
              <div key={groupName} className="space-y-1">
                <p className="text-xs font-medium text-muted-foreground px-1">
                  {groupName}
                </p>
                <div className="flex flex-wrap gap-1">
                  {dropbacks.map(dropback => {
                    const config = DROPBACK_LABELS[dropback];
                    const isSelected = selectedDropback === dropback;
                    return (
                      <Button
                        key={dropback}
                        variant={isSelected ? "default" : "outline"}
                        size="sm"
                        className="h-8 gap-1"
                        onClick={() => {
                          onSelectDropback(dropback);
                          setOpen(false);
                        }}
                      >
                        {config.icon}
                        {config.label}
                      </Button>
                    );
                  })}
                </div>
              </div>
            ))}
          </TabsContent>
          
          <TabsContent value="exchange" className="p-2">
            <div className="grid grid-cols-2 gap-1">
              {(Object.keys(EXCHANGE_CONFIGS) as ExchangeType[]).map(exchange => {
                const config = EXCHANGE_CONFIGS[exchange];
                const isSelected = selectedExchange === exchange;
                return (
                  <Button
                    key={exchange}
                    variant={isSelected ? "default" : "outline"}
                    size="sm"
                    className="h-10 flex-col gap-0 py-1"
                    onClick={() => {
                      onSelectExchange(exchange);
                      setOpen(false);
                    }}
                  >
                    <span className="text-base">{config.icon}</span>
                    <span className="text-xs capitalize">{exchange.replace('-', ' ')}</span>
                  </Button>
                );
              })}
            </div>
          </TabsContent>
        </Tabs>
      </PopoverContent>
    </Popover>
  );
}
