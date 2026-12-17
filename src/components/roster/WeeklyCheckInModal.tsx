import { useState, useEffect } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES } from '@/types';
import { useWeeklyCheckIn } from '@/hooks/useWeeklyCheckIn';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { 
  AlertTriangle, CheckCircle, ChevronLeft, ChevronRight, 
  Save, Zap, Calendar
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { format } from 'date-fns';

interface WeeklyCheckInModalProps {
  players: PlayerWithAttributes[];
  open: boolean;
  onComplete: () => void;
}

type SkillKey = 'speed' | 'catching' | 'throwing' | 'listening' | 'leadership' | 'defense' | 'athleticism' | 'attitude';

export function WeeklyCheckInModal({ players, open, onComplete }: WeeklyCheckInModalProps) {
  const { 
    pendingPlayers, 
    completedCount, 
    totalPlayers, 
    submitRating,
    isCheckInComplete,
    weekStart
  } = useWeeklyCheckIn(players);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [ratings, setRatings] = useState<Record<SkillKey, number>>({
    speed: 3, catching: 3, throwing: 3, listening: 3, leadership: 3, defense: 3, athleticism: 3, attitude: 3
  });
  const [notes, setNotes] = useState('');

  const currentPlayer = pendingPlayers[currentIndex];
  const progress = totalPlayers > 0 ? (completedCount / totalPlayers) * 100 : 0;

  // Initialize ratings from player's current attributes
  useEffect(() => {
    if (currentPlayer?.attributes) {
      setRatings({
        speed: currentPlayer.attributes.speed,
        catching: currentPlayer.attributes.catching,
        throwing: currentPlayer.attributes.throwing ?? 3,
        listening: currentPlayer.attributes.listening,
        leadership: currentPlayer.attributes.leadership,
        defense: currentPlayer.attributes.defense,
        athleticism: currentPlayer.attributes.athleticism,
        attitude: currentPlayer.attributes.attitude,
      });
      setNotes('');
    }
  }, [currentPlayer]);

  // Check if complete
  useEffect(() => {
    if (isCheckInComplete && open) {
      toast.success('Weekly check-in complete! 🎉');
      onComplete();
    }
  }, [isCheckInComplete, open, onComplete]);

  const handleRatingTap = (skill: SkillKey) => {
    setRatings(prev => ({
      ...prev,
      [skill]: prev[skill] >= 5 ? 1 : prev[skill] + 1
    }));
    
    if ('vibrate' in navigator) {
      navigator.vibrate(30);
    }
  };

  const handleSubmit = async () => {
    if (!currentPlayer) return;

    await submitRating.mutateAsync({
      playerId: currentPlayer.id,
      ...ratings,
      notes: notes || undefined,
    });

    toast.success(`${currentPlayer.name} rated!`);
    
    // Move to next player or complete
    if (currentIndex < pendingPlayers.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  const handleSkip = () => {
    if (currentIndex < pendingPlayers.length - 1) {
      setCurrentIndex(currentIndex + 1);
    }
  };

  if (!currentPlayer) {
    return null;
  }

  return (
    <Dialog open={open && !isCheckInComplete}>
      <DialogContent className="max-w-md" onPointerDownOutside={(e) => e.preventDefault()}>
        <DialogHeader>
          <div className="flex items-center gap-2 text-destructive mb-2">
            <AlertTriangle className="w-5 h-5" />
            <span className="text-sm font-medium">Weekly Check-In Required</span>
          </div>
          <DialogTitle className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            Week of {format(new Date(weekStart), 'MMM d, yyyy')}
          </DialogTitle>
          <DialogDescription>
            Rate all players before accessing the app
          </DialogDescription>
        </DialogHeader>

        {/* Progress */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Progress</span>
            <span className="font-medium">{completedCount} / {totalPlayers}</span>
          </div>
          <Progress value={progress} className="h-2" />
        </div>

        {/* Current Player */}
        <div className="bg-muted/50 rounded-lg p-3 flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-primary flex items-center justify-center">
            <span className="text-xl font-black text-primary-foreground">
              {currentPlayer.jersey_number}
            </span>
          </div>
          <div className="flex-1">
            <div className="font-bold">{currentPlayer.name} {currentPlayer.last_name}</div>
            <div className="text-xs text-muted-foreground">
              {pendingPlayers.length - currentIndex} players remaining
            </div>
          </div>
        </div>

        {/* Skill Rating Grid - Tap to increment */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <Zap className="w-3 h-3" />
            Tap each skill to rate 1-5. Tap again to cycle.
          </div>
          <div className="grid grid-cols-4 gap-2">
            {SKILL_ATTRIBUTES.map(attr => {
              const value = ratings[attr.key as SkillKey];
              return (
                <button
                  key={attr.key}
                  onClick={() => handleRatingTap(attr.key as SkillKey)}
                  className={cn(
                    "p-2 rounded border transition-all active:scale-95",
                    "flex flex-col items-center gap-1",
                    value >= 5 && "bg-primary/20 border-primary text-primary",
                    value === 4 && "bg-success/20 border-success text-success",
                    value === 3 && "bg-muted border-border",
                    value < 3 && "bg-destructive/10 border-destructive/50 text-destructive"
                  )}
                >
                  <span className="text-2xl font-black">{value}</span>
                  <span className="text-[10px] font-medium">{attr.shortLabel}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Notes */}
        <Textarea
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Optional notes for this week..."
          className="min-h-[60px] text-sm"
        />

        {/* Actions */}
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={handleSkip}
            disabled={currentIndex >= pendingPlayers.length - 1}
            className="flex-1"
          >
            Skip for now
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={submitRating.isPending}
            className="flex-1 gap-1"
          >
            <CheckCircle className="w-4 h-4" />
            Confirm
          </Button>
        </div>

        {/* Navigation */}
        <div className="flex items-center justify-between text-xs text-muted-foreground">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentIndex(Math.max(0, currentIndex - 1))}
            disabled={currentIndex === 0}
          >
            <ChevronLeft className="w-4 h-4" /> Prev
          </Button>
          <span>{currentIndex + 1} of {pendingPlayers.length}</span>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setCurrentIndex(Math.min(pendingPlayers.length - 1, currentIndex + 1))}
            disabled={currentIndex >= pendingPlayers.length - 1}
          >
            Next <ChevronRight className="w-4 h-4" />
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
