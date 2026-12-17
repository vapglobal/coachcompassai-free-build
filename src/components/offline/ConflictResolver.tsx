import { useState } from 'react';
import { ConflictItem } from '@/lib/offlineDb';
import { useOfflineSync } from '@/hooks/useOfflineSync';
import { useUnresolvedConflicts } from '@/hooks/useOfflineData';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { 
  AlertTriangle, 
  Check, 
  X, 
  GitMerge, 
  Clock,
  Smartphone,
  Cloud
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface ConflictResolverProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ConflictResolver({ open, onOpenChange }: ConflictResolverProps) {
  const conflicts = useUnresolvedConflicts();
  const { resolveConflict } = useOfflineSync();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isResolving, setIsResolving] = useState(false);

  const currentConflict = conflicts[currentIndex];

  const handleResolve = async (resolution: 'local' | 'server') => {
    if (!currentConflict) return;
    
    setIsResolving(true);
    await resolveConflict(currentConflict.id, resolution);
    setIsResolving(false);
    
    // Move to next conflict or close
    if (currentIndex >= conflicts.length - 1) {
      setCurrentIndex(0);
      if (conflicts.length <= 1) {
        onOpenChange(false);
      }
    }
  };

  if (conflicts.length === 0) {
    return null;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-5 h-5 text-warning" />
            <DialogTitle>Data Conflict Detected</DialogTitle>
          </div>
          <DialogDescription>
            Changes were made both offline and on the server. Choose which version to keep.
          </DialogDescription>
        </DialogHeader>

        {/* Progress indicator */}
        <div className="flex items-center justify-between text-sm text-muted-foreground">
          <span>Conflict {currentIndex + 1} of {conflicts.length}</span>
          <Badge variant="outline" className="capitalize">
            {currentConflict?.table}
          </Badge>
        </div>

        {currentConflict && (
          <div className="flex-1 overflow-hidden">
            <div className="grid grid-cols-2 gap-4">
              {/* Local Version */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Smartphone className="w-4 h-4 text-primary" />
                  Your Changes
                  <Badge variant="secondary" className="text-xs">Local</Badge>
                </div>
                <ScrollArea className="h-[200px] rounded-lg border bg-muted/30 p-3">
                  <pre className="text-xs whitespace-pre-wrap">
                    {JSON.stringify(currentConflict.local_data, null, 2)}
                  </pre>
                </ScrollArea>
                <div className="text-xs text-muted-foreground flex items-center gap-1">
                  <Clock className="w-3 h-3" />
                  {format(new Date(currentConflict.detected_at), 'MMM d, h:mm a')}
                </div>
              </div>

              {/* Server Version */}
              <div className="space-y-2">
                <div className="flex items-center gap-2 font-medium text-sm">
                  <Cloud className="w-4 h-4 text-success" />
                  Server Version
                  <Badge variant="secondary" className="text-xs">Remote</Badge>
                </div>
                <ScrollArea className="h-[200px] rounded-lg border bg-muted/30 p-3">
                  <pre className="text-xs whitespace-pre-wrap">
                    {JSON.stringify(currentConflict.server_data, null, 2)}
                  </pre>
                </ScrollArea>
                <div className="text-xs text-muted-foreground">
                  Current server state
                </div>
              </div>
            </div>

            {/* Diff highlights */}
            <Separator className="my-4" />
            <div className="space-y-2">
              <h4 className="text-sm font-medium">Key Differences</h4>
              <div className="flex flex-wrap gap-2">
                {getKeyDifferences(currentConflict.local_data, currentConflict.server_data).map((key) => (
                  <Badge key={key} variant="outline" className="text-xs">
                    {key}
                  </Badge>
                ))}
              </div>
            </div>
          </div>
        )}

        <DialogFooter className="flex-col sm:flex-row gap-2">
          <Button
            variant="outline"
            className="flex-1 gap-2"
            onClick={() => handleResolve('server')}
            disabled={isResolving}
          >
            <Cloud className="w-4 h-4" />
            Keep Server
          </Button>
          <Button
            variant="default"
            className="flex-1 gap-2"
            onClick={() => handleResolve('local')}
            disabled={isResolving}
          >
            <Smartphone className="w-4 h-4" />
            Keep My Changes
          </Button>
        </DialogFooter>

        {/* Navigation for multiple conflicts */}
        {conflicts.length > 1 && (
          <div className="flex items-center justify-center gap-2 pt-2">
            <Button
              variant="ghost"
              size="sm"
              disabled={currentIndex === 0}
              onClick={() => setCurrentIndex(i => i - 1)}
            >
              Previous
            </Button>
            <div className="flex gap-1">
              {conflicts.map((_, i) => (
                <div
                  key={i}
                  className={cn(
                    "w-2 h-2 rounded-full cursor-pointer transition-colors",
                    i === currentIndex ? "bg-primary" : "bg-muted-foreground/30"
                  )}
                  onClick={() => setCurrentIndex(i)}
                />
              ))}
            </div>
            <Button
              variant="ghost"
              size="sm"
              disabled={currentIndex === conflicts.length - 1}
              onClick={() => setCurrentIndex(i => i + 1)}
            >
              Next
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

// Helper to find differing keys between two objects
function getKeyDifferences(local: any, server: any): string[] {
  if (!local || !server) return [];
  
  const differences: string[] = [];
  const allKeys = new Set([...Object.keys(local), ...Object.keys(server)]);
  
  allKeys.forEach(key => {
    if (JSON.stringify(local[key]) !== JSON.stringify(server[key])) {
      differences.push(key);
    }
  });
  
  return differences;
}
