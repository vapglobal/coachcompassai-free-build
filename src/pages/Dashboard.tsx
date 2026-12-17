import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useLineupGenerator } from '@/hooks/useLineupGenerator';
import { useLineupProfiles } from '@/hooks/useLineupProfiles';
import { Header } from '@/components/Header';
import { AdminSidebar } from '@/components/AdminSidebar';
import { LineupGrid } from '@/components/LineupGrid';
import { HotSwapButton } from '@/components/HotSwapButton';
import { PlayerCard } from '@/components/PlayerCard';
import { PlayerProfileDrawer } from '@/components/roster/PlayerProfileDrawer';
import { CheckInBlocker } from '@/components/CheckInBlocker';
import { QuickNavCards } from '@/components/QuickNavCards';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, Zap, RefreshCw, CheckCircle, XCircle, Camera } from 'lucide-react';
import { MediaHubPanel } from '@/components/media/MediaHubPanel';
import { LeagueNewsFeedWidget } from '@/components/media/LeagueNewsFeedWidget';
import { toast } from 'sonner';
import { PlayerWithAttributes } from '@/types';
import { Seo } from '@/components/seo/Seo';
import { ProductStructuredData } from '@/components/seo/ProductStructuredData';
import { FirstLoginTour } from '@/components/onboarding/FirstLoginTour';
import { TrialBanner } from '@/components/billing/TrialBanner';
import { BenchmarkGate } from '@/components/benchmarks/BenchmarkGate';
import { SetupChecklist, useSetupChecklist } from '@/components/onboarding/SetupChecklist';

export default function Dashboard() {
  const { isCoach, isHeadCoach } = useAuth();
  const { players, availablePlayers, isLoading, toggleAvailability } = usePlayers();
  const { profiles, defaultProfile } = useLineupProfiles();
  const { lineup, activeProfile, generateLineup } = useLineupGenerator(availablePlayers);
  const [selectedProfileId, setSelectedProfileId] = useState<string | null>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<PlayerWithAttributes | null>(null);
  // While a new coach is setting up (team, players, Game Day) nothing else interrupts: no tour, no benchmark prompt.
  const setup = useSetupChecklist(players.length);
  const settingUp = setup.visible && !setup.complete;
  
  const currentProfile = profiles.find(p => p.id === selectedProfileId) || defaultProfile;

  const handleGenerateLineup = () => {
    if (availablePlayers.length < 6) {
      toast.error('Need at least 6 available players');
      return;
    }
    if (!currentProfile) {
      toast.error('No lineup profile selected');
      return;
    }
    generateLineup(currentProfile);
    toast.success(`${currentProfile.name} lineup generated!`);
  };

  const handleRedAlert = () => {
    const aggressiveProfile = profiles.find(p => p.strategy_type === 'aggressive');
    if (aggressiveProfile && availablePlayers.length >= 6) {
      setSelectedProfileId(aggressiveProfile.id);
      generateLineup(aggressiveProfile);
      toast.success('COMPETITIVE lineup activated!');
    }
  };

  const handleToggleAvailability = (e: React.MouseEvent, playerId: string, current: boolean) => {
    e.stopPropagation();
    toggleAvailability.mutate({ id: playerId, availability: !current });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-10 h-10 border-3 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // HARD BLOCK: Coaches must complete weekly check-in before accessing app
  const dashboardContent = (
    <div className="min-h-screen bg-background">
      <Seo
        title="Team Dashboard | CoachCompass"
        description="Your CoachCompass team dashboard: today's availability, lineups, upcoming games, team stats and photos in one place."
        path="/"
        noindex
      />
      <ProductStructuredData
        pageName="CoachCompass Team Dashboard"
        pagePath="/"
        pageDescription="Private CoachCompass workspace for an authenticated team member."
      />
      <Header />
      <FirstLoginTour enabled={!settingUp} />
      
      <div className="flex">
        <AdminSidebar />
        <main className="flex-1 container py-4 space-y-4">
        <SetupChecklist playerCount={players.length} takenNumbers={players.map(p => p.jersey_number)} />
        {!settingUp && <BenchmarkGate />}
        <TrialBanner />
        {/* Quick Navigation */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          <div className="lg:col-span-2">
            <QuickNavCards />
          </div>
          <LeagueNewsFeedWidget />
        </div>

        {/* Status Bar */}
        <div className="flex items-center gap-2">
          <Badge variant="outline" className="gap-1.5 px-2.5 py-1">
            <Users className="w-3.5 h-3.5" />
            {availablePlayers.length}/{players.length} Available
          </Badge>
          {activeProfile && (
            <Badge 
              variant={activeProfile.strategy_type === 'aggressive' ? 'destructive' : 'secondary'} 
              className="gap-1.5 px-2.5 py-1"
            >
              <Zap className="w-3.5 h-3.5" />
              {activeProfile.name}
            </Badge>
          )}
        </div>

        <Tabs defaultValue="lineup" className="w-full">
          <TabsList className="w-full max-w-lg">
            <TabsTrigger value="lineup" className="flex-1">Lineup</TabsTrigger>
            <TabsTrigger value="roster" className="flex-1">Roster</TabsTrigger>
            <TabsTrigger value="media" className="flex-1 gap-1">
              <Camera className="w-3.5 h-3.5" />
              Media
            </TabsTrigger>
          </TabsList>

          {/* LINEUP TAB */}
          <TabsContent value="lineup" className="mt-3 space-y-3">
            {/* Controls */}
            <Card className="border-border/50">
              <CardContent className="p-3 space-y-3">
                <div className="flex gap-2">
                  <Select 
                    value={selectedProfileId || defaultProfile?.id || ''} 
                    onValueChange={setSelectedProfileId}
                  >
                    <SelectTrigger className="flex-1 h-9">
                      <SelectValue placeholder="Strategy..." />
                    </SelectTrigger>
                    <SelectContent>
                      {profiles.map(profile => (
                        <SelectItem key={profile.id} value={profile.id}>
                          {profile.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button
                    onClick={handleGenerateLineup}
                    size="sm"
                    className="gap-1.5 h-9"
                    disabled={availablePlayers.length < 6}
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Generate
                  </Button>
                </div>

                {isCoach && lineup && (
                  <HotSwapButton 
                    onClick={handleRedAlert}
                    disabled={activeProfile?.strategy_type === 'aggressive'}
                  />
                )}
              </CardContent>
            </Card>

            {/* Lineup Display */}
            {lineup ? (
              <Card className="border-border/50">
                <CardContent className="p-3">
                  <LineupGrid lineup={lineup} />
                </CardContent>
              </Card>
            ) : (
              <Card className="border-border/50">
                <CardContent className="py-8 text-center text-muted-foreground">
                  Tap Generate to create lineup
                </CardContent>
              </Card>
            )}
          </TabsContent>

          {/* ROSTER TAB */}
          <TabsContent value="roster" className="mt-3">
            <Card className="border-border/50">
              <CardHeader className="p-3 pb-2">
                <CardTitle className="text-sm font-medium flex items-center gap-2">
                  <Users className="w-4 h-4" />
                  Today's Roster
                </CardTitle>
              </CardHeader>
              <CardContent className="p-2">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                  {players.map((player) => (
                    <div key={player.id} className="relative">
                      <PlayerCard 
                        player={player} 
                        showAttributes={isCoach}
                        compact
                        onClick={() => setSelectedPlayer(player)}
                      />
                      {isCoach && (
                        <button
                          onClick={(e) => handleToggleAvailability(e, player.id, player.availability)}
                          className={`absolute top-1 right-1 w-5 h-5 rounded-full flex items-center justify-center transition-colors ${
                            player.availability 
                              ? 'bg-success text-success-foreground' 
                              : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          {player.availability ? (
                            <CheckCircle className="w-3 h-3" />
                          ) : (
                            <XCircle className="w-3 h-3" />
                          )}
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          {/* MEDIA TAB */}
          <TabsContent value="media" className="mt-3">
            <MediaHubPanel />
          </TabsContent>
        </Tabs>
        </main>
      </div>

      {/* Player Profile Drawer */}
      <PlayerProfileDrawer
        key={selectedPlayer?.id ?? 'no-player'}
        player={selectedPlayer}
        open={!!selectedPlayer}
        onClose={() => setSelectedPlayer(null)}
      />
    </div>
  );

  // For coaches, wrap content in check-in blocker
  if (isCoach) {
    return (
      <CheckInBlocker players={players}>
        {dashboardContent}
      </CheckInBlocker>
    );
  }

  // Non-coaches see dashboard without blocker
  return dashboardContent;
}
