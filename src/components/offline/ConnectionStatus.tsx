import { useState } from 'react';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { usePendingSyncCount, useUnresolvedConflicts } from '@/hooks/useOfflineData';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover';
import { Progress } from '@/components/ui/progress';
import { Separator } from '@/components/ui/separator';
import { 
  Wifi, 
  WifiOff, 
  Cloud, 
  CloudOff, 
  RefreshCw, 
  Download,
  AlertTriangle,
  Check,
  Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';
import { ConflictResolver } from './ConflictResolver';

export function ConnectionStatus() {
  const { status, downloadForOffline, syncPendingChanges } = useOfflineSync();
  const pendingCount = usePendingSyncCount();
  const conflicts = useUnresolvedConflicts();
  const [showConflicts, setShowConflicts] = useState(false);

  const hasIssues = conflicts.length > 0 || pendingCount > 0;

  return (
    <>
      <Popover>
        <PopoverTrigger asChild>
          <Button
            variant="ghost"
            size="sm"
            className={cn(
              "relative gap-1.5 h-8 px-2",
              !status.isOnline && "text-destructive",
              hasIssues && status.isOnline && "text-warning"
            )}
          >
            {status.isOnline ? (
              <Wifi className="w-4 h-4" />
            ) : (
              <WifiOff className="w-4 h-4" />
            )}
            
            {/* Status indicator dot */}
            <span
              className={cn(
                "absolute top-1 right-1 w-2 h-2 rounded-full",
                status.isOnline && !hasIssues && "bg-green-500",
                status.isOnline && hasIssues && "bg-yellow-500 animate-pulse",
                !status.isOnline && "bg-red-500"
              )}
            />
            
            {/* Pending count badge */}
            {pendingCount > 0 && (
              <Badge variant="secondary" className="h-5 px-1.5 text-xs ml-0.5">
                {pendingCount}
              </Badge>
            )}
          </Button>
        </PopoverTrigger>
        
        <PopoverContent align="end" className="w-72">
          <div className="space-y-3">
            {/* Connection Status */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {status.isOnline ? (
                  <>
                    <Cloud className="w-4 h-4 text-green-500" />
                    <span className="font-medium text-sm">Online</span>
                  </>
                ) : (
                  <>
                    <CloudOff className="w-4 h-4 text-destructive" />
                    <span className="font-medium text-sm">Offline</span>
                  </>
                )}
              </div>
              {status.isSyncing && (
                <RefreshCw className="w-4 h-4 animate-spin text-muted-foreground" />
              )}
            </div>

            {/* Last Synced */}
            {status.lastSyncedAt && (
              <div className="flex items-center gap-2 text-xs text-muted-foreground">
                <Clock className="w-3 h-3" />
                Last synced {formatDistanceToNow(status.lastSyncedAt, { addSuffix: true })}
              </div>
            )}

            <Separator />

            {/* Pending Changes */}
            {pendingCount > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-muted-foreground">Pending changes</span>
                  <Badge variant="outline">{pendingCount}</Badge>
                </div>
                {status.isOnline && (
                  <Button
                    size="sm"
                    variant="outline"
                    className="w-full gap-2"
                    onClick={syncPendingChanges}
                    disabled={status.isSyncing}
                  >
                    <RefreshCw className={cn("w-3 h-3", status.isSyncing && "animate-spin")} />
                    Sync Now
                  </Button>
                )}
              </div>
            )}

            {/* Conflicts */}
            {conflicts.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center gap-2 text-sm text-warning">
                  <AlertTriangle className="w-4 h-4" />
                  <span>{conflicts.length} conflict{conflicts.length > 1 ? 's' : ''} to resolve</span>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-full gap-2"
                  onClick={() => setShowConflicts(true)}
                >
                  Resolve Conflicts
                </Button>
              </div>
            )}

            {/* All synced message */}
            {pendingCount === 0 && conflicts.length === 0 && status.isOnline && (
              <div className="flex items-center gap-2 text-sm text-green-600">
                <Check className="w-4 h-4" />
                <span>All changes synced</span>
              </div>
            )}

            <Separator />

            {/* Download for Offline */}
            <Button
              size="sm"
              variant="secondary"
              className="w-full gap-2"
              onClick={downloadForOffline}
              disabled={status.isSyncing || !status.isOnline}
            >
              <Download className="w-3 h-3" />
              Download for Offline
            </Button>
            
            <p className="text-xs text-muted-foreground text-center">
              Pre-load roster, plays, and lineups for offline use during games.
            </p>
          </div>
        </PopoverContent>
      </Popover>

      <ConflictResolver open={showConflicts} onOpenChange={setShowConflicts} />
    </>
  );
}
