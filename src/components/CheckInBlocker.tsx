import { useState, useEffect } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES } from '@/types';
import { useWeeklyCheckIn } from '@/hooks/useWeeklyCheckIn';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { Textarea } from '@/components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { 
  AlertTriangle, CheckCircle, ChevronLeft, ChevronRight, 
  Lock, Calendar, Zap, Users, Clock, Shield
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { format, addHours } from 'date-fns';

type SkillKey = 'speed' | 'catching' | 'throwing' | 'listening' | 'leadership' | 'defense' | 'athleticism' | 'attitude';

const SNOOZE_KEY = 'checkin_snooze_until';
const SNOOZE_HOURS = 4; // 4 hour snooze

interface CheckInBlockerProps {
  players: PlayerWithAttributes[];
  children: React.ReactNode;
}

export function CheckInBlocker({ players, children }: CheckInBlockerProps) {
  const { isAdmin, isHeadCoach } = useAuth();
  const { 
    pendingPlayers, 
    completedCount, 
    totalPlayers, 
    submitRating,
    isCheckInComplete,
    weekStart,
    isLoading,
  } = useWeeklyCheckIn(players);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [ratings, setRatings] = useState<Record<SkillKey, number>>({
    speed: 3, catching: 3, throwing: 3, listening: 3, leadership: 3, defense: 3, athleticism: 3, attitude: 3
  });
  const [notes, setNotes] = useState('');
  const [isSnoozed, setIsSnoozed] = useState(false);

  // Check snooze status on mount
  useEffect(() => {
    const snoozeUntil = localStorage.getItem(SNOOZE_KEY);
    if (snoozeUntil) {
      const snoozeTime = new Date(snoozeUntil);
      if (snoozeTime > new Date()) {
        setIsSnoozed(true);
      } else {
        localStorage.removeItem(SNOOZE_KEY);
      }
    }
  }, []);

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

  // Reset index when pending players change
  useEffect(() => {
    if (currentIndex >= pendingPlayers.length && pendingPlayers.length > 0) {
      setCurrentIndex(0);
    }
  }, [pendingPlayers.length, currentIndex]);

  const handleRatingTap = (skill: SkillKey) => {
    setRatings(prev => ({
      ...prev,
      [skill]: prev[skill] >= 10 ? 1 : prev[skill] + 1
    }));
    
    if ('vibrate' in navigator) {
      navigator.vibrate(30);
    }
  };

  const handleSubmit = async () => {
    if (!currentPlayer) return;

    try {
      await submitRating.mutateAsync({
        playerId: currentPlayer.id,
        ...ratings,
        notes: notes || undefined,
      });

      toast.success(`${currentPlayer.name} rated!`);
      
      // Move to next player
      if (currentIndex < pendingPlayers.length - 1) {
        setCurrentIndex(currentIndex + 1);
      } else {
        setCurrentIndex(0);
      }
    } catch (error) {
      // Error handled by hook
    }
  };

  const handleSnooze = () => {
    const snoozeUntil = addHours(new Date(), SNOOZE_HOURS);
    localStorage.setItem(SNOOZE_KEY, snoozeUntil.toISOString());
    setIsSnoozed(true);
    toast.success(`Check-in snoozed for ${SNOOZE_HOURS} hours. Get back to coaching!`);
  };

  const handleAdminBypass = () => {
    // Admin bypass - no time limit
    localStorage.setItem(SNOOZE_KEY, addHours(new Date(), 24 * 7).toISOString()); // 1 week
    setIsSnoozed(true);
    toast.success('Admin bypass activated. Full access granted.');
  };

  // Empty roster (new team or demo mode): nothing to rate, never block the app.
  if (players.length === 0) {
    return <>{children}</>;
  }

  // Show loading state
  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // ADMIN ALWAYS GETS THROUGH - no blocking for head coach
  if (isAdmin || isHeadCoach) {
    return <>{children}</>;
  }

  // Allow through if check-in is complete OR snoozed
  if (isCheckInComplete || isSnoozed) {
    return <>{children}</>;
  }

  // BLOCK THE APP - Full-screen check-in required
  return (
    <div className="fixed inset-0 z-50 bg-background flex flex-col">
      {/* Header */}
      <div className="bg-destructive/10 border-b border-destructive/30 p-4">
        <div className="container flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-destructive/20 flex items-center justify-center">
            <Lock className="w-5 h-5 text-destructive" />
          </div>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-destructive" />
              <span className="font-bold text-destructive">Weekly Check-In Required</span>
            </div>
            <p className="text-xs text-muted-foreground">
              Complete ratings before accessing the app
            </p>
          </div>
          {/* Snooze Button in Header */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleSnooze}
            className="gap-1.5 border-warning text-warning hover:bg-warning/10"
          >
            <Clock className="w-4 h-4" />
            Snooze {SNOOZE_HOURS}h
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-auto">
        <div className="container py-6 space-y-4 max-w-lg mx-auto">
          {/* Week Info */}
          <div className="flex items-center justify-center gap-2 text-sm text-muted-foreground">
            <Calendar className="w-4 h-4" />
            Week of {format(new Date(weekStart), 'MMMM d, yyyy')}
          </div>

          {/* Progress */}
          <Card>
            <CardContent className="p-4 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <Users className="w-4 h-4 text-primary" />
                  <span className="font-medium">Progress</span>
                </div>
                <span className="text-lg font-bold text-primary">
                  {completedCount} / {totalPlayers}
                </span>
              </div>
              <Progress value={progress} className="h-3" />
              <p className="text-xs text-muted-foreground text-center">
                {pendingPlayers.length} players remaining
              </p>
            </CardContent>
          </Card>

          {/* Current Player */}
          {currentPlayer && (
            <Card className="border-primary/30">
              <CardHeader className="pb-3">
                <div className="flex items-center gap-4">
                  <div className="w-16 h-16 rounded-xl bg-primary flex items-center justify-center">
                    <span className="text-2xl font-black text-primary-foreground">
                      {currentPlayer.jersey_number}
                    </span>
                  </div>
                  <div className="flex-1">
                    <CardTitle className="text-xl">
                      {currentPlayer.name} {currentPlayer.last_name}
                    </CardTitle>
                    <p className="text-sm text-muted-foreground">
                      {currentPlayer.grade ? `Grade ${currentPlayer.grade}` : 'No grade'} 
                      {currentPlayer.school && ` • ${currentPlayer.school}`}
                    </p>
                  </div>
                </div>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Instructions */}
                <div className="flex items-center gap-2 text-xs text-muted-foreground bg-muted/50 rounded p-2">
                  <Zap className="w-3 h-3" />
                  Tap each skill to rate 1-10. Tap again to cycle.
                </div>

                {/* Skill Rating Grid */}
                <div className="grid grid-cols-4 gap-2">
                  {SKILL_ATTRIBUTES.map(attr => {
                    const value = ratings[attr.key as SkillKey];
                    const getColor = (v: number) => {
                      if (v >= 9) return "bg-primary/20 border-primary text-primary";
                      if (v >= 7) return "bg-success/20 border-success text-success";
                      if (v >= 5) return "bg-muted border-border";
                      if (v >= 3) return "bg-warning/20 border-warning text-warning";
                      return "bg-destructive/10 border-destructive/50 text-destructive";
                    };
                    
                    return (
                      <button
                        key={attr.key}
                        onClick={() => handleRatingTap(attr.key as SkillKey)}
                        className={cn(
                          "p-3 rounded-lg border-2 transition-all active:scale-95",
                          "flex flex-col items-center gap-1",
                          getColor(value)
                        )}
                      >
                        <span className="text-2xl font-black">{value}</span>
                        <span className="text-[10px] font-medium">{attr.shortLabel}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Total Score */}
                <div className="bg-muted/50 rounded-lg p-3 text-center">
                  <span className="text-xs text-muted-foreground">Composite Score: </span>
                  <span className="text-xl font-bold text-primary">
                    {Object.values(ratings).reduce((a, b) => a + b, 0)}/80
                  </span>
                </div>

                {/* Notes */}
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional notes for this week..."
                  className="min-h-[60px] text-sm"
                />

                {/* Submit */}
                <Button
                  onClick={handleSubmit}
                  disabled={submitRating.isPending}
                  className="w-full h-12 gap-2 text-lg"
                  size="lg"
                >
                  <CheckCircle className="w-5 h-5" />
                  Confirm & Next
                </Button>

                {/* Navigation */}
                <div className="flex items-center justify-between text-xs text-muted-foreground pt-2">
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

                {/* Snooze/Skip Section */}
                <div className="border-t border-border pt-4 mt-4">
                  <div className="text-center space-y-2">
                    <p className="text-xs text-muted-foreground">
                      Need to skip for now? Game time waits for no one.
                    </p>
                    <Button
                      variant="outline"
                      onClick={handleSnooze}
                      className="w-full gap-2 border-warning/50 text-warning hover:bg-warning/10"
                    >
                      <Clock className="w-4 h-4" />
                      Snooze for {SNOOZE_HOURS} Hours
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}