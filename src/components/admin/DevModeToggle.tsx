import { useDevMode } from '@/hooks/useDevMode';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Bug, Rocket } from 'lucide-react';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

interface DevModeToggleProps {
  compact?: boolean;
  className?: string;
}

export function DevModeToggle({ compact = false, className }: DevModeToggleProps) {
  const { isDevMode, toggleDevMode } = useDevMode();

  const handleToggle = () => {
    toggleDevMode();
    toast.success(isDevMode ? 'Switched to Production mode' : 'Switched to Dev mode - verbose logging enabled');
  };

  if (compact) {
    return (
      <button
        onClick={handleToggle}
        className={cn(
          "flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium transition-all",
          isDevMode 
            ? "bg-warning/20 text-warning border border-warning/50 hover:bg-warning/30" 
            : "bg-primary/20 text-primary border border-primary/50 hover:bg-primary/30",
          className
        )}
      >
        {isDevMode ? (
          <>
            <Bug className="w-3 h-3" />
            <span>DEV</span>
          </>
        ) : (
          <>
            <Rocket className="w-3 h-3" />
            <span>LIVE</span>
          </>
        )}
      </button>
    );
  }

  return (
    <div className={cn("flex items-center gap-3 p-3 rounded-lg border bg-card", className)}>
      <div className="flex items-center gap-2 flex-1">
        {isDevMode ? (
          <Bug className="w-4 h-4 text-warning" />
        ) : (
          <Rocket className="w-4 h-4 text-primary" />
        )}
        <span className="text-sm font-medium">
          {isDevMode ? 'Dev Mode' : 'Production'}
        </span>
        {isDevMode && (
          <Badge variant="outline" className="text-warning border-warning text-[10px]">
            DEBUG
          </Badge>
        )}
      </div>
      <Switch
        checked={isDevMode}
        onCheckedChange={handleToggle}
      />
    </div>
  );
}
