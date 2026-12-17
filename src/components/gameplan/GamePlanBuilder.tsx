import { useState, useCallback, useRef } from 'react';
import { useGamePlans, useGamePlanPlays, useGamePlanMutations, GamePlan } from '@/hooks/useGamePlans';
import { usePlays, useFormations } from '@/hooks/usePlaybook';
import { useGames } from '@/hooks/usePlaybook';
import { useOpponentTeams } from '@/hooks/useOpponentTeams';
import { useAuth } from '@/contexts/AuthContext';
import { useCurrentTeam } from '@/hooks/useTeams';
import { RuleReminders } from '@/components/leagues/RuleReminders';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Play } from '@/types/playbook';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';
import {
  Plus, Trash2, GripVertical, ArrowRight, Target, Gamepad2,
  ClipboardList, Trophy, TrendingUp, ChevronRight, FileText,
  Repeat, Shield, Swords, Zap, Star
} from 'lucide-react';
import { toast } from 'sonner';
import { Navigate, useNavigate } from 'react-router-dom';

const SITUATIONS = [
  'Opening Drive', '3rd & Short', '3rd & Long', 'Red Zone',
  'Goal Line', '2-Minute Drill', 'Must Score', 'Play Action',
  'Screen Setup', 'Trick Play', 'Safe / Kill Clock', 'Custom'
];

export default function GamePlanBuilder() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { currentTeam } = useCurrentTeam();
  const { data: gamePlans = [], isLoading: plansLoading } = useGamePlans(currentTeam?.id);
  const { data: allPlays = [] } = usePlays();
  const { data: formations = [] } = useFormations();
  const { data: games = [] } = useGames();
  const { data: opponents = [] } = useOpponentTeams();
  const navigate = useNavigate();
  const {
    createGamePlan, updateGamePlan, deleteGamePlan,
    addPlayToPlan, removePlayFromPlan
  } = useGamePlanMutations();

  const [selectedPlanId, setSelectedPlanId] = useState<string>();
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [showAddPlay, setShowAddPlay] = useState(false);
  const [newPlan, setNewPlan] = useState({
    name: '',
    description: '',
    opponent_team_id: '',
    game_date: new Date().toISOString().split('T')[0],
    strategy_notes: '',
  });

  const { data: planPlays = [] } = useGamePlanPlays(selectedPlanId);
  // On a phone the plan opens under the list: bring it (and Launch Game Day) into view when a plan is tapped.
  const detailRef = useRef<HTMLDivElement>(null);
  const selectPlan = useCallback((id: string) => {
    setSelectedPlanId(id);
    if (typeof window !== 'undefined' && window.innerWidth < 1024) {
      window.setTimeout(() => detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' }), 60);
    }
  }, []);
  const selectedPlan = gamePlans.find(p => p.id === selectedPlanId);

  // Opponent analysis: find past games against selected opponent
  const opponentGames = selectedPlan?.opponent_team_id
    ? games.filter(g => {
        const opponent = opponents.find(o => o.id === selectedPlan.opponent_team_id);
        return opponent && g.opponent_name.toLowerCase().includes(opponent.name.toLowerCase());
      })
    : [];

  const handleCreatePlan = () => {
    if (!newPlan.name.trim()) return;
    createGamePlan.mutate({
      name: newPlan.name,
      description: newPlan.description || null,
      opponent_team_id: newPlan.opponent_team_id || null,
      game_date: newPlan.game_date || null,
      game_id: null,
      strategy_notes: newPlan.strategy_notes || null,
      status: 'draft',
      team_id: currentTeam?.id || null,
    }, {
      onSuccess: (data) => {
        setSelectedPlanId(data.id);
        setShowNewPlan(false);
        setNewPlan({ name: '', description: '', opponent_team_id: '', game_date: '', strategy_notes: '' });
      }
    });
  };

  const handleAddPlayToPlan = (play: Play, situation?: string, mirror?: boolean) => {
    if (!selectedPlanId) return;
    addPlayToPlan.mutate({
      game_plan_id: selectedPlanId,
      play_id: play.id,
      formation_id: null,
      play_order: planPlays.length,
      situation: situation || null,
      notes: null,
      is_mirror: mirror || false,
    });
  };

  const handleActivatePlan = () => {
    if (!selectedPlanId || planPlays.length === 0) return;
    updateGamePlan.mutate({ id: selectedPlanId, status: 'active' });
    // Game Day > Live starts the game with this plan's plays on the board.
    navigate(`/gameday?tab=live&plan=${selectedPlanId}&start=1`);
  };

  if (authLoading || plansLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) return <Navigate to="/" replace />;

  return (
    <div className="min-h-screen bg-background overflow-x-clip">
      <Header />
      <main className="container min-w-0 py-4 space-y-4 sm:py-6 sm:space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
              <ClipboardList className="w-6 h-6 shrink-0" />
              Game Plan Builder
            </h1>
            <p className="text-sm text-muted-foreground">Build a plan, then launch it on Game Day</p>
          </div>
          <Button onClick={() => setShowNewPlan(true)} className="min-h-11 gap-2">
            <Plus className="w-4 h-4" />
            New Game Plan
          </Button>
        </div>

        <RuleReminders context={{ surface: 'gameplan', limit: 4 }} />

        <div className="grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[300px_minmax(0,1fr)] gap-4 lg:gap-6">
          {/* Plans List */}
          <Card>
            <CardHeader className="pb-2">
              <CardTitle className="text-base">Game Plans</CardTitle>
            </CardHeader>
            <CardContent className="p-2">
              {/* On a phone the list stays short so the plan and its Launch button are right under it. */}
              <div className="max-h-[30vh] overflow-y-auto lg:h-[60vh] lg:max-h-none" data-testid="game-plan-list">
                <div className="space-y-1">
                  {gamePlans.length === 0 ? (
                    <p className="text-sm text-muted-foreground text-center py-8">
                      No game plans yet
                    </p>
                  ) : (
                    gamePlans.map(plan => {
                      const opponent = opponents.find(o => o.id === plan.opponent_team_id);
                      return (
                        <button
                          key={plan.id}
                          onClick={() => selectPlan(plan.id)}
                          className={cn(
                            "w-full min-h-11 p-3 rounded-lg text-left transition-colors",
                            selectedPlanId === plan.id
                              ? "bg-primary/20 border border-primary"
                              : "hover:bg-muted border border-transparent"
                          )}
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-sm">{plan.name}</span>
                            <Badge variant={
                              plan.status === 'active' ? 'default' :
                              plan.status === 'completed' ? 'secondary' : 'outline'
                            } className="text-xs">
                              {plan.status}
                            </Badge>
                          </div>
                          {opponent && (
                            <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                              <Shield className="w-3 h-3" />
                              vs {opponent.name}
                            </div>
                          )}
                          {plan.game_date && (
                            <div className="text-xs text-muted-foreground">
                              {format(new Date(plan.game_date), 'MMM d, yyyy')}
                            </div>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Plan Detail */}
          {selectedPlan ? (
            <div className="space-y-4 scroll-mt-20" ref={detailRef} data-testid="game-plan-detail">
              {/* Plan Header */}
              <Card>
                <CardContent className="p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                    <div className="min-w-0">
                      <h2 className="text-xl font-bold">{selectedPlan.name}</h2>
                      {selectedPlan.description && (
                        <p className="text-sm text-muted-foreground">{selectedPlan.description}</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="min-h-11 gap-1.5 text-destructive"
                        onClick={() => {
                          deleteGamePlan.mutate(selectedPlan.id);
                          setSelectedPlanId(undefined);
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </Button>
                      <Button
                        size="sm"
                        className="min-h-11 gap-1.5 bg-green-600 hover:bg-green-700"
                        onClick={handleActivatePlan}
                        disabled={planPlays.length === 0}
                        data-testid="launch-game-day"
                      >
                        <Gamepad2 className="w-3.5 h-3.5" />
                        Launch Game Day
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="min-h-11 gap-1.5"
                        onClick={() => navigate(`/gameday?tab=live&plan=${selectedPlanId}`)}
                        disabled={planPlays.length === 0}
                        data-testid="run-plan-live"
                      >
                        <Zap className="w-3.5 h-3.5" />
                        Run live with rule reminders
                      </Button>
                    </div>
                  </div>

                  {/* Opponent Analysis */}
                  {opponentGames.length > 0 && (
                    <div className="bg-muted/50 rounded-lg p-3 mb-3">
                      <h4 className="font-semibold text-sm flex items-center gap-1.5 mb-2">
                        <TrendingUp className="w-4 h-4" />
                        Past Results vs This Opponent
                      </h4>
                      <div className="flex gap-3 flex-wrap">
                        {opponentGames.slice(0, 5).map(g => {
                          const won = g.our_score > g.opponent_score;
                          return (
                            <div key={g.id} className={cn(
                              "px-3 py-1.5 rounded-md text-xs font-bold",
                              won ? "bg-green-500/20 text-green-600" : "bg-red-500/20 text-red-600"
                            )}>
                              {won ? 'W' : 'L'} {g.our_score}-{g.opponent_score}
                              <span className="font-normal ml-1 opacity-70">
                                {format(new Date(g.game_date), 'M/d')}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {selectedPlan.strategy_notes && (
                    <div className="bg-muted/50 rounded-lg p-3">
                      <h4 className="font-semibold text-sm flex items-center gap-1.5 mb-1">
                        <FileText className="w-4 h-4" />
                        Strategy Notes
                      </h4>
                      <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                        {selectedPlan.strategy_notes}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              {/* Play Queue */}
              <Card>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between">
                    <CardTitle className="text-base flex items-center gap-2">
                      <Zap className="w-4 h-4" />
                      Play Queue ({planPlays.length} plays)
                    </CardTitle>
                    <Button size="sm" variant="outline" className="gap-1.5" onClick={() => setShowAddPlay(true)}>
                      <Plus className="w-3.5 h-3.5" />
                      Add Play
                    </Button>
                  </div>
                </CardHeader>
                <CardContent>
                  {planPlays.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <p className="text-sm">No plays added yet</p>
                      <Button variant="outline" className="mt-3 gap-2" onClick={() => setShowAddPlay(true)}>
                        <Plus className="w-4 h-4" />
                        Add First Play
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-1">
                      {planPlays.map((pp, idx) => {
                        const play = allPlays.find(p => p.id === pp.play_id);
                        return (
                          <div key={pp.id} className="flex items-center gap-2 p-2 rounded-lg hover:bg-muted group">
                            <div className="w-7 h-7 rounded-full bg-primary/20 flex items-center justify-center text-xs font-bold text-primary">
                              {idx + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center gap-2">
                                <span className="font-medium text-sm truncate">
                                  {play?.name || 'Unknown'}
                                </span>
                                {pp.is_mirror && (
                                  <Badge variant="outline" className="text-[10px] px-1 h-4">
                                    <Repeat className="w-2.5 h-2.5 mr-0.5" />
                                    FLIP
                                  </Badge>
                                )}
                              </div>
                              {pp.situation && (
                                <span className="text-xs text-muted-foreground">{pp.situation}</span>
                              )}
                            </div>
                            <Button
                              variant="ghost"
                              size="icon"
                              className="h-7 w-7 opacity-0 group-hover:opacity-100"
                              onClick={() => removePlayFromPlan.mutate({ id: pp.id, gamePlanId: selectedPlan.id })}
                            >
                              <Trash2 className="w-3.5 h-3.5 text-destructive" />
                            </Button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </CardContent>
              </Card>
            </div>
          ) : (
            <Card>
              <CardContent className="flex items-center justify-center py-20 text-muted-foreground">
                <div className="text-center">
                  <ClipboardList className="w-12 h-12 mx-auto mb-3 opacity-30" />
                  <p>Select a game plan or create a new one</p>
                </div>
              </CardContent>
            </Card>
          )}
        </div>
      </main>

      {/* New Plan Dialog */}
      <Dialog open={showNewPlan} onOpenChange={setShowNewPlan}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>New Game Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Plan Name</Label>
              <Input
                value={newPlan.name}
                onChange={(e) => setNewPlan(p => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Week 4 vs Panthers"
              />
            </div>
            <div className="space-y-2">
              <Label>Opponent (optional)</Label>
              <Select
                value={newPlan.opponent_team_id}
                onValueChange={(v) => setNewPlan(p => ({ ...p, opponent_team_id: v }))}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select opponent" />
                </SelectTrigger>
                <SelectContent>
                  {opponents.map(o => (
                    <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Game Date</Label>
              <Input
                type="date"
                value={newPlan.game_date}
                onChange={(e) => setNewPlan(p => ({ ...p, game_date: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Strategy Notes</Label>
              <Textarea
                value={newPlan.strategy_notes}
                onChange={(e) => setNewPlan(p => ({ ...p, strategy_notes: e.target.value }))}
                placeholder="Key strategies, tendencies to exploit..."
                rows={3}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewPlan(false)}>Cancel</Button>
            <Button onClick={handleCreatePlan} disabled={!newPlan.name.trim()}>Create</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Play Dialog */}
      <Dialog open={showAddPlay} onOpenChange={setShowAddPlay}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>Add Play to Game Plan</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex gap-2 flex-wrap mb-2">
              {['passing', 'running', 'trick', 'goal_line', 'custom'].map(cat => (
                <Badge key={cat} variant="outline" className="text-xs capitalize">{cat}</Badge>
              ))}
            </div>
            <ScrollArea className="h-[400px]">
              <div className="space-y-1">
                {allPlays.filter(p => p.play_type === 'offense').map(play => (
                  <div key={play.id} className="flex items-center justify-between p-3 rounded-lg hover:bg-muted border border-transparent hover:border-border">
                    <div>
                      <span className="font-medium">{play.name}</span>
                      <div className="flex items-center gap-2 mt-0.5">
                        <Badge variant="secondary" className="text-[10px]">{play.category}</Badge>
                        {play.description && (
                          <span className="text-xs text-muted-foreground line-clamp-1">{play.description}</span>
                        )}
                      </div>
                    </div>
                    <div className="flex gap-1 shrink-0">
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
                        handleAddPlayToPlan(play);
                        toast.success(`Added: ${play.name}`);
                      }}>
                        <Plus className="w-3 h-3 mr-1" />
                        Add
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => {
                        handleAddPlayToPlan(play, undefined, true);
                        toast.success(`Added mirrored: ${play.name}`);
                      }}>
                        <Repeat className="w-3 h-3 mr-1" />
                        Flip
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </ScrollArea>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddPlay(false)}>Done</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
