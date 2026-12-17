import { useState } from 'react';
import { useOpponentTeams, useOpponentTeamMutations } from '@/hooks/useOpponentTeams';
import { OpponentTeam } from '@/types/whiteboard';
import { OPPONENT_PRESETS } from '@/types/lineupConfig';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Slider } from '@/components/ui/slider';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Users, Plus, Trophy, TrendingUp, Gauge, Brain, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface OpponentModelingPanelProps {
  selectedOpponent: OpponentTeam | null;
  onOpponentSelect: (opponent: OpponentTeam | null) => void;
}

export function OpponentModelingPanel({
  selectedOpponent,
  onOpponentSelect,
}: OpponentModelingPanelProps) {
  const { data: teams = [], isLoading } = useOpponentTeams();
  const { createTeam } = useOpponentTeamMutations();
  const [isExpanded, setIsExpanded] = useState(true);
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [newTeam, setNewTeam] = useState<Partial<OpponentTeam>>({
    name: '',
    gradeLevel: '4th',
    averageSpeed: 7,
    averageAthleticism: 7,
    averageLeadership: 6,
    averageAwareness: 6,
    winCount: 0,
    lossCount: 0,
    isActive: true,
  });

  const handlePresetSelect = (presetName: string) => {
    const preset = OPPONENT_PRESETS.find(p => p.name === presetName);
    if (preset) {
      setNewTeam(prev => ({
        ...prev,
        gradeLevel: preset.gradeLevel,
        averageSpeed: preset.averageSpeed,
        averageAthleticism: preset.averageAthleticism,
        averageLeadership: preset.averageLeadership,
        averageAwareness: preset.averageAwareness,
      }));
    }
  };

  const handleCreateTeam = () => {
    if (!newTeam.name) return;
    createTeam.mutate(newTeam as Omit<OpponentTeam, 'id'>);
    setShowCreateDialog(false);
    setNewTeam({
      name: '',
      gradeLevel: '4th',
      averageSpeed: 7,
      averageAthleticism: 7,
      averageLeadership: 6,
      averageAwareness: 6,
      winCount: 0,
      lossCount: 0,
      isActive: true,
    });
  };

  const getWinRate = (team: OpponentTeam) => {
    const total = team.winCount + team.lossCount;
    if (total === 0) return null;
    return Math.round((team.winCount / total) * 100);
  };

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Users className="w-4 h-4 text-orange-400" />
            Opponent Modeling
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      </CardHeader>

      {isExpanded && (
        <CardContent className="space-y-3">
          {/* Team Selector */}
          <Select 
            value={selectedOpponent?.id || 'none'} 
            onValueChange={(v) => {
              if (v === 'none') {
                onOpponentSelect(null);
              } else {
                const team = teams.find(t => t.id === v);
                if (team) onOpponentSelect(team);
              }
            }}
          >
            <SelectTrigger>
              <SelectValue placeholder="Select opponent team..." />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="none">No opponent (default)</SelectItem>
              {teams.map(team => (
                <SelectItem key={team.id} value={team.id}>
                  <div className="flex items-center gap-2">
                    <span>{team.name}</span>
                    <Badge variant="outline" className="text-[10px]">
                      {team.gradeLevel}
                    </Badge>
                  </div>
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {/* Selected Opponent Stats */}
          {selectedOpponent && (
            <div className="p-3 bg-muted/50 rounded-lg space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-semibold">{selectedOpponent.name}</span>
                {getWinRate(selectedOpponent) !== null && (
                  <Badge variant="outline" className="gap-1">
                    <Trophy className="w-3 h-3" />
                    {selectedOpponent.winCount}-{selectedOpponent.lossCount}
                  </Badge>
                )}
              </div>
              
              <div className="grid grid-cols-2 gap-2 text-xs">
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 p-1.5 bg-background rounded">
                      <Gauge className="w-3 h-3 text-blue-400" />
                      <span>Speed: {selectedOpponent.averageSpeed}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    Expected defender speed - affects how fast they animate
                  </TooltipContent>
                </Tooltip>
                
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 p-1.5 bg-background rounded">
                      <TrendingUp className="w-3 h-3 text-green-400" />
                      <span>Athletic: {selectedOpponent.averageAthleticism}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    Overall athleticism - affects reaction time in animation
                  </TooltipContent>
                </Tooltip>
                
                <Tooltip>
                  <TooltipTrigger asChild>
                    <div className="flex items-center gap-1.5 p-1.5 bg-background rounded">
                      <Brain className="w-3 h-3 text-purple-400" />
                      <span>Awareness: {selectedOpponent.averageAwareness}</span>
                    </div>
                  </TooltipTrigger>
                  <TooltipContent>
                    Coverage awareness - affects zone discipline
                  </TooltipContent>
                </Tooltip>
                
                <div className="flex items-center gap-1.5 p-1.5 bg-background rounded">
                  <Users className="w-3 h-3 text-orange-400" />
                  <span>Grade: {selectedOpponent.gradeLevel}</span>
                </div>
              </div>
            </div>
          )}

          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1">
            {OPPONENT_PRESETS.slice(0, 4).map(preset => (
              <Button
                key={preset.name}
                variant="outline"
                size="sm"
                className="text-xs h-7"
                onClick={() => {
                  onOpponentSelect({
                    id: 'preset-' + preset.name,
                    name: preset.name,
                    gradeLevel: preset.gradeLevel,
                    averageSpeed: preset.averageSpeed,
                    averageAthleticism: preset.averageAthleticism,
                    averageLeadership: preset.averageLeadership,
                    averageAwareness: preset.averageAwareness,
                    winCount: 0,
                    lossCount: 0,
                    isActive: true,
                  });
                }}
              >
                {preset.gradeLevel}
              </Button>
            ))}
          </div>

          {/* Create New Team */}
          <Dialog open={showCreateDialog} onOpenChange={setShowCreateDialog}>
            <DialogTrigger asChild>
              <Button variant="outline" size="sm" className="w-full gap-2">
                <Plus className="w-4 h-4" />
                Add Opponent Team
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create Opponent Team</DialogTitle>
              </DialogHeader>
              
              <div className="space-y-4">
                <div className="space-y-2">
                  <Label>Team Name</Label>
                  <Input
                    value={newTeam.name || ''}
                    onChange={(e) => setNewTeam(prev => ({ ...prev, name: e.target.value }))}
                    placeholder="e.g., Team Violet"
                  />
                </div>

                <div className="space-y-2">
                  <Label>Start from Preset</Label>
                  <Select onValueChange={handlePresetSelect}>
                    <SelectTrigger>
                      <SelectValue placeholder="Select preset..." />
                    </SelectTrigger>
                    <SelectContent>
                      {OPPONENT_PRESETS.map(preset => (
                        <SelectItem key={preset.name} value={preset.name}>
                          {preset.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label>Grade Level</Label>
                    <Select 
                      value={newTeam.gradeLevel} 
                      onValueChange={(v) => setNewTeam(prev => ({ ...prev, gradeLevel: v }))}
                    >
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="3rd">3rd Grade</SelectItem>
                        <SelectItem value="4th">4th Grade</SelectItem>
                        <SelectItem value="5th">5th Grade</SelectItem>
                        <SelectItem value="Mixed">Mixed</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  
                  <div className="space-y-2">
                    <Label>Record (W-L)</Label>
                    <div className="flex gap-2">
                      <Input
                        type="number"
                        min={0}
                        value={newTeam.winCount || 0}
                        onChange={(e) => setNewTeam(prev => ({ ...prev, winCount: parseInt(e.target.value) || 0 }))}
                        className="w-16"
                      />
                      <span className="self-center">-</span>
                      <Input
                        type="number"
                        min={0}
                        value={newTeam.lossCount || 0}
                        onChange={(e) => setNewTeam(prev => ({ ...prev, lossCount: parseInt(e.target.value) || 0 }))}
                        className="w-16"
                      />
                    </div>
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <Label>Average Speed</Label>
                      <span className="text-sm font-mono">{newTeam.averageSpeed}</span>
                    </div>
                    <Slider
                      value={[newTeam.averageSpeed || 7]}
                      onValueChange={([v]) => setNewTeam(prev => ({ ...prev, averageSpeed: v }))}
                      min={1}
                      max={10}
                      step={0.5}
                    />
                  </div>
                  
                  <div className="space-y-2">
                    <div className="flex justify-between">
                      <Label>Average Athleticism</Label>
                      <span className="text-sm font-mono">{newTeam.averageAthleticism}</span>
                    </div>
                    <Slider
                      value={[newTeam.averageAthleticism || 7]}
                      onValueChange={([v]) => setNewTeam(prev => ({ ...prev, averageAthleticism: v }))}
                      min={1}
                      max={10}
                      step={0.5}
                    />
                  </div>
                </div>
              </div>

              <DialogFooter>
                <Button variant="outline" onClick={() => setShowCreateDialog(false)}>
                  Cancel
                </Button>
                <Button onClick={handleCreateTeam} disabled={!newTeam.name}>
                  Create Team
                </Button>
              </DialogFooter>
            </DialogContent>
          </Dialog>
        </CardContent>
      )}
    </Card>
  );
}
