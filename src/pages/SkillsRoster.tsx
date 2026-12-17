import { useState, useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { usePlayerHistory, useAllAwards } from '@/hooks/usePlayerHistory';
import { PlayerWithAttributes, SKILL_ATTRIBUTES, SkillKey, PlayerAward } from '@/types';
import { Header } from '@/components/Header';
import { PlayerSkillCard } from '@/components/roster/PlayerSkillCard';
import { EditableSkillsGrid } from '@/components/roster/EditableSkillsGrid';
import { SkillProgressionChart } from '@/components/roster/SkillProgressionChart';
import { AwardsManager } from '@/components/roster/AwardsManager';
import { HistoricalSkillEntry } from '@/components/roster/HistoricalSkillEntry';
import { ExportShareToolbar } from '@/components/ExportShareToolbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Switch } from '@/components/ui/switch';
import { Label } from '@/components/ui/label';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Edit, Save, Search, TrendingUp, Trophy, Users, LayoutGrid, List, History, ChevronDown } from 'lucide-react';
import { Navigate } from 'react-router-dom';
import { toast } from 'sonner';
import { exportSkillsCSV, exportSkillsPDF, formatSkillsAsText } from '@/lib/exports';

export default function SkillsRoster() {
  const { isHeadCoach, isCoach, isLoading: authLoading } = useAuth();
  const { players, isLoading, updateAttributes, toggleAvailability } = usePlayers();
  const { allAwards } = useAllAwards();
  
  const [viewMode, setViewMode] = useState<'cards' | 'grid'>('grid');
  const [isEditing, setIsEditing] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showUnavailable, setShowUnavailable] = useState(true);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerWithAttributes | null>(null);
  const [activeTab, setActiveTab] = useState('history');
  const [showHistoricalEntry, setShowHistoricalEntry] = useState(false);

  // Get history and awards for selected player
  const { history, awards: playerAwards, recordSnapshot, addAward, deleteAward } = usePlayerHistory(selectedPlayer?.id);

  // Calculate awards count per player
  const playerAwardsMap = useMemo(() => {
    const map: Record<string, { captainCount: number; mvpCount: number }> = {};
    allAwards.forEach((award) => {
      if (!map[award.player_id]) {
        map[award.player_id] = { captainCount: 0, mvpCount: 0 };
      }
      if (award.award_type === 'captain') {
        map[award.player_id].captainCount++;
      } else if (award.award_type === 'mvp') {
        map[award.player_id].mvpCount++;
      }
    });
    return map;
  }, [allAwards]);

  // Filter players
  const filteredPlayers = useMemo(() => {
    return players.filter((p) => {
      const matchesSearch = p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.jersey_number.toString().includes(searchQuery);
      const matchesAvailability = showUnavailable || p.availability;
      return matchesSearch && matchesAvailability;
    });
  }, [players, searchQuery, showUnavailable]);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  const handleSaveSkills = async (playerId: string, skills: Record<SkillKey, number>) => {
    try {
      // Update current attributes
      await updateAttributes.mutateAsync({
        player_id: playerId,
        ...skills,
      });

      // Record snapshot for history tracking
      await recordSnapshot.mutateAsync({
        player_id: playerId,
        recorded_at: new Date().toISOString(),
        recorded_by: null,
        ...skills,
        notes: null,
      });

      toast.success('Skills saved');
    } catch (error) {
      console.error('Failed to save skills:', error);
    }
  };

  const handleToggleAvailability = (playerId: string, available: boolean) => {
    toggleAvailability.mutate({ id: playerId, availability: available });
  };

  const handleViewHistory = (player: PlayerWithAttributes) => {
    setSelectedPlayer(player);
    setActiveTab('history');
  };

  const handleAddAward = async (award: Omit<PlayerAward, 'id' | 'created_at'>) => {
    await addAward.mutateAsync(award);
  };

  const handleDeleteAward = async (awardId: string) => {
    await deleteAward.mutateAsync(awardId);
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-6 space-y-6">
        {/* Header Section */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              <Users className="w-6 h-6 text-primary" />
              Skills Roster
            </h1>
            <p className="text-muted-foreground">
              Rate players 1-10 and track their development throughout the season
            </p>
          </div>
          
          <div className="flex flex-wrap items-center gap-2">
            {/* Export toolbar */}
            <ExportShareToolbar
              title="Player Skills"
              onExportCSV={() => exportSkillsCSV(filteredPlayers)}
              onExportPDF={() => exportSkillsPDF(filteredPlayers)}
              shareText={formatSkillsAsText(filteredPlayers)}
              variant="compact"
            />

            {/* View toggle */}
            <div className="flex items-center border rounded-lg p-0.5">
              <Button
                variant={viewMode === 'grid' ? 'default' : 'ghost'}
                size="sm"
                className="h-8 gap-1.5"
                onClick={() => setViewMode('grid')}
              >
                <List className="w-4 h-4" />
                Grid
              </Button>
              <Button
                variant={viewMode === 'cards' ? 'default' : 'ghost'}
                size="sm"
                className="h-8 gap-1.5"
                onClick={() => setViewMode('cards')}
              >
                <LayoutGrid className="w-4 h-4" />
                Cards
              </Button>
            </div>

            {isHeadCoach && viewMode === 'cards' && (
              <Button
                onClick={() => setIsEditing(!isEditing)}
                variant={isEditing ? 'default' : 'outline'}
                className="gap-2"
              >
                {isEditing ? (
                  <>
                    <Save className="w-4 h-4" />
                    Done
                  </>
                ) : (
                  <>
                    <Edit className="w-4 h-4" />
                    Edit
                  </>
                )}
              </Button>
            )}
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search by name or jersey..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <div className="flex items-center gap-2">
            <Switch
              id="show-unavailable"
              checked={showUnavailable}
              onCheckedChange={setShowUnavailable}
            />
            <Label htmlFor="show-unavailable" className="text-sm">
              Show unavailable
            </Label>
          </div>
          <Badge variant="secondary">
            {filteredPlayers.length} players
          </Badge>
        </div>

        {/* Skill Legend */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-muted-foreground">Scale:</span>
            <Badge variant="outline" className="text-destructive">1-2 Needs Work</Badge>
            <Badge variant="outline" className="text-warning">3-4 Dev</Badge>
            <Badge variant="outline">5-6 Avg</Badge>
            <Badge variant="outline" className="text-success">7-8 Strong</Badge>
            <Badge variant="outline" className="text-primary">9-10 Elite</Badge>
          </div>
          
          <Button
            variant="outline"
            size="sm"
            onClick={() => setShowHistoricalEntry(!showHistoricalEntry)}
            className="gap-1.5"
          >
            <History className="w-3.5 h-3.5" />
            Historical Entry
            <ChevronDown className={`w-3 h-3 transition-transform ${showHistoricalEntry ? 'rotate-180' : ''}`} />
          </Button>
        </div>

        {/* Historical Entry Collapsible */}
        <Collapsible open={showHistoricalEntry} onOpenChange={setShowHistoricalEntry}>
          <CollapsibleContent>
            <HistoricalSkillEntry 
              players={players} 
              onBackfillComplete={() => toast.success('3 weeks of historical data created!')}
            />
          </CollapsibleContent>
        </Collapsible>

        {/* Grid View */}
        {viewMode === 'grid' && (
          <EditableSkillsGrid
            players={filteredPlayers}
            onSaveSkills={handleSaveSkills}
            onToggleAvailability={handleToggleAvailability}
            isEditable={isHeadCoach}
          />
        )}

        {/* Cards View */}
        {viewMode === 'cards' && (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filteredPlayers.map((player) => (
              <PlayerSkillCard
                key={player.id}
                player={player}
                isEditing={isEditing && isHeadCoach}
                onSave={handleSaveSkills}
                onViewHistory={handleViewHistory}
                awards={playerAwardsMap[player.id]}
              />
            ))}
          </div>
        )}

        {filteredPlayers.length === 0 && (
          <div className="text-center py-12 text-muted-foreground">
            No players found matching your search.
          </div>
        )}

        {/* Player Detail Dialog */}
        <Dialog open={!!selectedPlayer} onOpenChange={() => setSelectedPlayer(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="text-2xl font-black text-primary">
                  #{selectedPlayer?.jersey_number}
                </span>
                {selectedPlayer?.name}
              </DialogTitle>
            </DialogHeader>

            <Tabs value={activeTab} onValueChange={setActiveTab}>
              <TabsList className="grid w-full grid-cols-2">
                <TabsTrigger value="history" className="gap-1">
                  <TrendingUp className="w-4 h-4" />
                  Skill History
                </TabsTrigger>
                <TabsTrigger value="awards" className="gap-1">
                  <Trophy className="w-4 h-4" />
                  Awards
                </TabsTrigger>
              </TabsList>
              
              <TabsContent value="history" className="mt-4">
                <SkillProgressionChart
                  history={history}
                  playerName={selectedPlayer?.name || ''}
                />
              </TabsContent>
              
              <TabsContent value="awards" className="mt-4">
                {selectedPlayer && (
                  <AwardsManager
                    player={selectedPlayer}
                    awards={playerAwards}
                    onAddAward={handleAddAward}
                    onDeleteAward={handleDeleteAward}
                  />
                )}
              </TabsContent>
            </Tabs>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}