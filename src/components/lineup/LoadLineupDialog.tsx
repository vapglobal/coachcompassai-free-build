import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { FolderOpen, Calendar, Trash2, Loader2 } from 'lucide-react';
import { format, parseISO } from 'date-fns';
import { SavedLineup } from '@/hooks/useSavedLineups';
import { cn } from '@/lib/utils';

interface LoadLineupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  savedLineups: SavedLineup[];
  isLoading: boolean;
  onLoad: (lineup: SavedLineup) => void;
  onDelete?: (id: string) => void;
}

export function LoadLineupDialog({
  open,
  onOpenChange,
  savedLineups,
  isLoading,
  onLoad,
  onDelete,
}: LoadLineupDialogProps) {
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const handleDelete = async (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    if (!onDelete) return;
    setDeletingId(id);
    try {
      await onDelete(id);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <FolderOpen className="w-5 h-5 text-primary" />
            Load Saved Lineup
          </DialogTitle>
        </DialogHeader>

        {isLoading ? (
          <div className="flex items-center justify-center py-8">
            <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
          </div>
        ) : savedLineups.length === 0 ? (
          <div className="text-center py-8 text-muted-foreground">
            <FolderOpen className="w-10 h-10 mx-auto mb-3 opacity-50" />
            <p>No saved lineups yet</p>
            <p className="text-sm">Generate and save a lineup to see it here</p>
          </div>
        ) : (
          <ScrollArea className="max-h-[400px]">
            <div className="space-y-2 pr-4">
              {savedLineups.map((lineup) => (
                <div
                  key={lineup.id}
                  className={cn(
                    "p-3 rounded-lg border border-border hover:border-primary hover:bg-muted/50 cursor-pointer transition-colors",
                    "flex items-center justify-between gap-3"
                  )}
                  onClick={() => {
                    onLoad(lineup);
                    onOpenChange(false);
                  }}
                >
                  <div className="flex-1 min-w-0">
                    <div className="font-medium truncate">{lineup.name}</div>
                    <div className="flex items-center gap-2 text-xs text-muted-foreground mt-0.5">
                      <Calendar className="w-3 h-3" />
                      {format(parseISO(lineup.game_date), 'MMM d, yyyy')}
                    </div>
                    {lineup.notes && (
                      <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                        {lineup.notes}
                      </p>
                    )}
                  </div>
                  
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="text-xs">
                      {format(parseISO(lineup.created_at), 'h:mm a')}
                    </Badge>
                    {onDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={(e) => handleDelete(e, lineup.id)}
                        disabled={deletingId === lineup.id}
                      >
                        {deletingId === lineup.id ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="w-3.5 h-3.5" />
                        )}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </ScrollArea>
        )}
      </DialogContent>
    </Dialog>
  );
}
