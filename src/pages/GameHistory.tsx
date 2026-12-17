import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useGames, usePlayExecutions, usePlays, usePlaybookMutations } from '@/hooks/usePlaybook';
import { Header } from '@/components/Header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Game, PlayResult, Play } from '@/types/playbook';
import { Plus, Calendar, Trophy, TrendingUp, TrendingDown, Minus, ChevronRight } from 'lucide-react';
import { format } from 'date-fns';
import { Navigate, Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

const PLAY_RESULT_CONFIG: Record<PlayResult, { label: string; color: string; icon: typeof TrendingUp }> = {
  touchdown: { label: 'TD', color: 'bg-success text-success-foreground', icon: Trophy },
  first_down: { label: '1st Down', color: 'bg-primary text-primary-foreground', icon: TrendingUp },
  gain: { label: 'Gain', color: 'bg-blue-500/20 text-blue-400', icon: TrendingUp },
  no_gain: { label: 'No Gain', color: 'bg-muted text-muted-foreground', icon: Minus },
  loss: { label: 'Loss', color: 'bg-destructive/20 text-destructive', icon: TrendingDown },
  turnover: { label: 'Turnover', color: 'bg-destructive text-destructive-foreground', icon: TrendingDown },
  incomplete: { label: 'Incomplete', color: 'bg-muted text-muted-foreground', icon: Minus },
};

export default function GameHistory() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { data: games = [], isLoading: gamesLoading } = useGames();
  const { data: plays = [] } = usePlays();
  const { createGame, updateGame } = usePlaybookMutations();

  const [showNewGame, setShowNewGame] = useState(false);
  const [selectedGameId, setSelectedGameId] = useState<string>();
  const [newGame, setNewGame] = useState({
    opponent_name: '',
    opponent_color: '',
    location: '',
    game_date: new Date().toISOString().split('T')[0],
  });

  const { data: executions = [] } = usePlayExecutions(selectedGameId);
  const selectedGame = games.find(g => g.id === selectedGameId);

  const handleCreateGame = () => {
    if (!newGame.opponent_name.trim()) return;

    createGame.mutate({
      ...newGame,
      our_score: 0,
      opponent_score: 0,
      half: 1,
      is_active: true,
    });

    setShowNewGame(false);
    setNewGame({
      opponent_name: '',
      opponent_color: '',
      location: '',
      game_date: new Date().toISOString().split('T')[0],
    });
  };

  const getGameResult = (game: Game) => {
    if (game.our_score > game.opponent_score) return { label: 'W', color: 'bg-success' };
    if (game.our_score < game.opponent_score) return { label: 'L', color: 'bg-destructive' };
    return { label: 'T', color: 'bg-muted' };
  };

  const getPlayName = (playId?: string) => {
    if (!playId) return 'Custom Play';
    const play = plays.find(p => p.id === playId);
    return play?.name || 'Unknown Play';
  };

  if (authLoading || gamesLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container py-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold">Game History</h1>
            <p className="text-muted-foreground">Track plays, formations, and outcomes</p>
          </div>
          <Button onClick={() => setShowNewGame(true)} className="gap-2">
            <Plus className="w-4 h-4" />
            New Game
          </Button>
        </div>

        <div className="grid lg:grid-cols-[1fr_400px] gap-6">
          {/* Games List */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="w-5 h-5" />
                Games
              </CardTitle>
            </CardHeader>
            <CardContent>
              {games.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <p>No games recorded yet</p>
                  <Button
                    variant="outline"
                    className="mt-4"
                    onClick={() => setShowNewGame(true)}
                  >
                    Create First Game
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  {games.map((game) => {
                    const result = getGameResult(game);
                    return (
                      <button
                        key={game.id}
                        onClick={() => setSelectedGameId(game.id)}
                        className={cn(
                          "w-full p-4 rounded-lg text-left transition-colors flex items-center gap-4",
                          selectedGameId === game.id
                            ? "bg-primary/20 border border-primary"
                            : "hover:bg-muted border border-transparent"
                        )}
                      >
                        <div className={cn(
                          "w-10 h-10 rounded-full flex items-center justify-center font-bold text-sm",
                          result.color
                        )}>
                          {result.label}
                        </div>
                        <div className="flex-1">
                          <div className="flex items-center gap-2">
                            <span className="font-semibold">vs {game.opponent_name}</span>
                            {game.opponent_color && (
                              <div
                                className="w-4 h-4 rounded-full border"
                                style={{ backgroundColor: game.opponent_color }}
                              />
                            )}
                          </div>
                          <div className="text-sm text-muted-foreground">
                            {format(new Date(game.game_date), 'MMM d, yyyy')}
                            {game.location && ` • ${game.location}`}
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="text-2xl font-black">
                            <span className="text-primary">{game.our_score}</span>
                            <span className="text-muted-foreground mx-1">-</span>
                            <span>{game.opponent_score}</span>
                          </div>
                        </div>
                        <ChevronRight className="w-5 h-5 text-muted-foreground" />
                      </button>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>

          {/* Game Details */}
          <Card>
            <CardHeader>
              <CardTitle>
                {selectedGame ? `vs ${selectedGame.opponent_name}` : 'Select a Game'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedGame ? (
                <div className="space-y-4">
                  {/* Score */}
                  <div className="text-center py-4 bg-muted rounded-lg">
                    <div className="text-4xl font-black">
                      <span className="text-primary">{selectedGame.our_score}</span>
                      <span className="text-muted-foreground mx-2">-</span>
                      <span>{selectedGame.opponent_score}</span>
                    </div>
                    <p className="text-sm text-muted-foreground mt-1">
                      {format(new Date(selectedGame.game_date), 'EEEE, MMMM d, yyyy')}
                    </p>
                  </div>

                  {/* Actions */}
                  <div className="flex gap-2">
                    <Link to={`/whiteboard?game=${selectedGame.id}`} className="flex-1">
                      <Button variant="outline" className="w-full">
                        Open Whiteboard
                      </Button>
                    </Link>
                  </div>

                  {/* Play History */}
                  <div>
                    <h4 className="font-semibold mb-2">Play History</h4>
                    {executions.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4">
                        No plays recorded for this game
                      </p>
                    ) : (
                      <ScrollArea className="h-[300px]">
                        <div className="space-y-2">
                          {executions.map((exec) => {
                            const resultConfig = exec.result ? PLAY_RESULT_CONFIG[exec.result] : null;
                            return (
                              <div
                                key={exec.id}
                                className="p-3 rounded-lg bg-muted/50 border"
                              >
                                <div className="flex items-center justify-between">
                                  <span className="font-medium text-sm">
                                    {getPlayName(exec.play_id)}
                                  </span>
                                  {resultConfig && (
                                    <Badge className={resultConfig.color}>
                                      {resultConfig.label}
                                      {exec.yards_gained !== undefined && exec.yards_gained !== 0 && (
                                        <span className="ml-1">({exec.yards_gained > 0 ? '+' : ''}{exec.yards_gained})</span>
                                      )}
                                    </Badge>
                                  )}
                                </div>
                                {exec.notes && (
                                  <p className="text-xs text-muted-foreground mt-1">
                                    {exec.notes}
                                  </p>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </ScrollArea>
                    )}
                  </div>
                </div>
              ) : (
                <div className="text-center py-12 text-muted-foreground">
                  <p>Select a game to view details</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </main>

      {/* New Game Dialog */}
      <Dialog open={showNewGame} onOpenChange={setShowNewGame}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Create New Game</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div className="space-y-2">
              <Label>Opponent Team Name</Label>
              <Input
                value={newGame.opponent_name}
                onChange={(e) => setNewGame(prev => ({ ...prev, opponent_name: e.target.value }))}
                placeholder="Team White, Team Black, etc."
              />
            </div>
            <div className="space-y-2">
              <Label>Opponent Color (optional)</Label>
              <Input
                type="color"
                value={newGame.opponent_color || '#888888'}
                onChange={(e) => setNewGame(prev => ({ ...prev, opponent_color: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Game Date</Label>
              <Input
                type="date"
                value={newGame.game_date}
                onChange={(e) => setNewGame(prev => ({ ...prev, game_date: e.target.value }))}
              />
            </div>
            <div className="space-y-2">
              <Label>Location (optional)</Label>
              <Input
                value={newGame.location}
                onChange={(e) => setNewGame(prev => ({ ...prev, location: e.target.value }))}
                placeholder="Field name or address"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowNewGame(false)}>
              Cancel
            </Button>
            <Button onClick={handleCreateGame} disabled={!newGame.opponent_name.trim()}>
              Create Game
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
