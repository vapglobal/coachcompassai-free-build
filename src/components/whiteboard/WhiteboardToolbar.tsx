import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { cn } from '@/lib/utils';
import { 
  Move, Route, Play, Pencil, Save, Trash2, 
  MousePointer2, HelpCircle, CheckCircle2
} from 'lucide-react';

export type WhiteboardMode = 'position' | 'route' | 'animate' | 'draw';

interface WhiteboardToolbarProps {
  mode: WhiteboardMode;
  onModeChange: (mode: WhiteboardMode) => void;
  hasPositions: boolean;
  hasRoutes: boolean;
  onSave: () => void;
  onClear: () => void;
}

const MODE_CONFIG: Record<WhiteboardMode, {
  icon: typeof Move;
  label: string;
  shortcut: string;
  description: string;
  color: string;
}> = {
  position: {
    icon: Move,
    label: 'Position',
    shortcut: '1',
    description: 'Drag players to position them on the field',
    color: 'bg-blue-500',
  },
  route: {
    icon: Route,
    label: 'Routes',
    shortcut: '2',
    description: 'Click a route type, then click a player to assign it',
    color: 'bg-orange-500',
  },
  animate: {
    icon: Play,
    label: 'Animate',
    shortcut: '3',
    description: 'Play, pause, and adjust animation speed',
    color: 'bg-green-500',
  },
  draw: {
    icon: Pencil,
    label: 'Draw',
    shortcut: '4',
    description: 'Freehand draw arrows, circles, and annotations',
    color: 'bg-pink-500',
  },
};

const WORKFLOW_STEPS = [
  { mode: 'position' as WhiteboardMode, step: 1, label: 'Add & Position Players' },
  { mode: 'route' as WhiteboardMode, step: 2, label: 'Assign Routes' },
  { mode: 'animate' as WhiteboardMode, step: 3, label: 'Animate & Review' },
];

export function WhiteboardToolbar({
  mode,
  onModeChange,
  hasPositions,
  hasRoutes,
  onSave,
  onClear,
}: WhiteboardToolbarProps) {
  const currentStep = WORKFLOW_STEPS.findIndex(s => s.mode === mode) + 1;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="bg-card border rounded-lg p-3 space-y-3">
        {/* Workflow Progress */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1">
            {WORKFLOW_STEPS.map((step, i) => {
              const isActive = step.mode === mode;
              const isComplete = 
                (step.mode === 'position' && hasPositions) ||
                (step.mode === 'route' && hasRoutes) ||
                (step.mode === 'animate' && hasRoutes);
              
              return (
                <div key={step.mode} className="flex items-center">
                  <button
                    onClick={() => onModeChange(step.mode)}
                    className={cn(
                      "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium transition-all",
                      isActive && "bg-primary text-primary-foreground",
                      !isActive && isComplete && "bg-success/20 text-success",
                      !isActive && !isComplete && "bg-muted text-muted-foreground hover:bg-muted/80"
                    )}
                  >
                    {isComplete && !isActive ? (
                      <CheckCircle2 className="w-3 h-3" />
                    ) : (
                      <span className="w-4 h-4 rounded-full bg-current/20 flex items-center justify-center text-[10px]">
                        {step.step}
                      </span>
                    )}
                    <span className="hidden sm:inline">{step.label}</span>
                  </button>
                  {i < WORKFLOW_STEPS.length - 1 && (
                    <div className={cn(
                      "w-4 h-0.5 mx-1",
                      isComplete ? "bg-success" : "bg-muted"
                    )} />
                  )}
                </div>
              );
            })}
          </div>

          {/* Quick Actions */}
          <div className="flex items-center gap-1">
            <Button variant="outline" size="sm" onClick={onSave} className="gap-1.5">
              <Save className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Save</span>
            </Button>
            <Button variant="ghost" size="sm" onClick={onClear} className="text-destructive hover:text-destructive">
              <Trash2 className="w-3.5 h-3.5" />
            </Button>
          </div>
        </div>

        {/* Mode Buttons */}
        <div className="flex items-center gap-2">
          {(Object.entries(MODE_CONFIG) as [WhiteboardMode, typeof MODE_CONFIG[WhiteboardMode]][]).map(([key, config]) => {
            const isActive = mode === key;
            const Icon = config.icon;
            
            return (
              <Tooltip key={key}>
                <TooltipTrigger asChild>
                  <Button
                    variant={isActive ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => onModeChange(key)}
                    className={cn(
                      "gap-1.5 flex-1",
                      isActive && config.color
                    )}
                  >
                    <Icon className="w-4 h-4" />
                    {config.label}
                    <kbd className="hidden sm:inline-block ml-1 px-1 py-0.5 text-[10px] bg-background/20 rounded">
                      {config.shortcut}
                    </kbd>
                  </Button>
                </TooltipTrigger>
                <TooltipContent side="bottom">
                  <p className="font-medium">{config.label} Mode</p>
                  <p className="text-xs text-muted-foreground">{config.description}</p>
                </TooltipContent>
              </Tooltip>
            );
          })}
        </div>

        {/* Current Mode Instructions */}
        <div className={cn(
          "flex items-center gap-2 px-3 py-2 rounded-md text-sm",
          MODE_CONFIG[mode].color,
          "bg-opacity-10 text-foreground"
        )}>
          <HelpCircle className="w-4 h-4 shrink-0" />
          <span>
            {mode === 'position' && (
              <>
                <strong>Step 1:</strong> Click position buttons below to add players, then <strong>drag</strong> them on the field
              </>
            )}
            {mode === 'route' && (
              <>
                <strong>Step 2:</strong> Select a route from the library, then <strong>tap a player</strong> on the field to assign it
              </>
            )}
            {mode === 'animate' && (
              <>
                <strong>Step 3:</strong> Use the controls below to <strong>play/pause</strong> and adjust <strong>speed</strong>
              </>
            )}
            {mode === 'draw' && (
              <>
                <strong>Freehand:</strong> Click and drag on the field to draw arrows and annotations
              </>
            )}
          </span>
        </div>
      </div>
    </TooltipProvider>
  );
}
