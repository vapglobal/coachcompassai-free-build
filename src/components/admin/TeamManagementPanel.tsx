import { useState } from 'react';
import { BRAND_TEAM_COLORS } from '@/lib/brandColors';
import { useTeams, Team, CreateTeamInput } from '@/hooks/useTeams';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Plus, Users, Palette, Settings, Trash2, Copy, Edit2 } from 'lucide-react';
import { toast } from 'sonner';
import { TeamLeagueField } from '@/components/leagues/TeamLeagueField';
import { useVisibleLeagueIndex } from '@/hooks/useLeagues';
import { setStoredTeamLeague, teamLeaguePatch, resolveTeamLeague } from '@/lib/leagues/teamLeague';
import type { League } from '@/lib/leagues/types';

const SPORTS = [
  { value: 'flag_football', label: 'Flag Football' },
  { value: 'soccer', label: 'Soccer' },
  { value: 'baseball', label: 'Baseball' },
  { value: 'basketball', label: 'Basketball' },
  { value: 'lacrosse', label: 'Lacrosse' },
];

const GRADE_LEVELS = [
  '5-6', '7-8', '9-10', '11-12', 'U6', 'U8', 'U10', 'U12', 'U14',
];

export function TeamManagementPanel() {
  const { teams, activeTeams, isLoading, createTeam, updateTeam, deleteTeam } = useTeams();
  const [showCreateDialog, setShowCreateDialog] = useState(false);
  const [editingTeam, setEditingTeam] = useState<Team | null>(null);
  const { data: leagueIndex } = useVisibleLeagueIndex();
  const [leagueChoice, setLeagueChoice] = useState<{ league: League | null; season: string | null }>({ league: null, season: null });
  const [formData, setFormData] = useState<CreateTeamInput>({
    name: '',
    short_name: '',
    sport: 'flag_football',
    primary_color: BRAND_TEAM_COLORS.primary_color,
    secondary_color: BRAND_TEAM_COLORS.secondary_color,
    accent_color: '#fbbf24',
    grade_level: '',
    league_name: '',
  });

  const handleCreate = async () => {
    if (!formData.name || !formData.short_name) {
      toast.error('Name and short name are required');
      return;
    }

    const patch = leagueChoice.league ? teamLeaguePatch(leagueChoice.league, leagueChoice.season, null) : {};
    const created = await createTeam.mutateAsync({ ...formData, ...patch });
    if (created?.id && leagueChoice.league) setStoredTeamLeague(created.id, { slug: leagueChoice.league.slug, season: leagueChoice.season });
    setShowCreateDialog(false);
    resetForm();
  };

  const handleUpdate = async () => {
    if (!editingTeam) return;
    
    const hadLeague = typeof editingTeam.config?.league_slug === 'string';
    const patch = leagueChoice.league || hadLeague ? teamLeaguePatch(leagueChoice.league, leagueChoice.season, editingTeam.config) : {};
    await updateTeam.mutateAsync({
      id: editingTeam.id,
      ...formData,
      ...patch,
    });
    // The device copy applies at once, also where the team row cannot be saved (demo mode).
    setStoredTeamLeague(editingTeam.id, leagueChoice.league ? { slug: leagueChoice.league.slug, season: leagueChoice.season } : null);
    setEditingTeam(null);
    resetForm();
  };

  const handleDelete = async (team: Team) => {
    if (!confirm(`Delete "${team.name}"? This will remove all associated data.`)) return;
    await deleteTeam.mutateAsync(team.id);
  };

  const handleClone = async (team: Team) => {
    await createTeam.mutateAsync({
      name: `${team.name} (Copy)`,
      short_name: `${team.short_name}2`,
      sport: team.sport,
      primary_color: team.primary_color,
      secondary_color: team.secondary_color,
      accent_color: team.accent_color,
      grade_level: team.grade_level || undefined,
      league_name: team.league_name || undefined,
    });
  };

  const resetForm = () => {
    setLeagueChoice({ league: null, season: null });
    setFormData({
      name: '',
      short_name: '',
      sport: 'flag_football',
      primary_color: BRAND_TEAM_COLORS.primary_color,
      secondary_color: BRAND_TEAM_COLORS.secondary_color,
      accent_color: '#fbbf24',
      grade_level: '',
      league_name: '',
    });
  };

  const openEdit = (team: Team) => {
    setLeagueChoice(resolveTeamLeague(team, leagueIndex?.leagues ?? []));
    setFormData({
      name: team.name,
      short_name: team.short_name,
      sport: team.sport,
      primary_color: team.primary_color,
      secondary_color: team.secondary_color,
      accent_color: team.accent_color,
      grade_level: team.grade_level || '',
      league_name: team.league_name || '',
      logo_url: team.logo_url || '',
    });
    setEditingTeam(team);
  };

  if (isLoading) {
    return <div className="p-4 text-center text-muted-foreground">Loading teams...</div>;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-lg font-semibold">Teams</h3>
          <p className="text-sm text-muted-foreground">
            Manage multiple teams with different rosters, colors, and settings
          </p>
        </div>
        <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
          <Plus className="w-4 h-4" />
          New Team
        </Button>
      </div>

      {activeTeams.length === 0 ? (
        <Card>
          <CardContent className="py-8 text-center">
            <Users className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground mb-4">No teams created yet</p>
            <Button onClick={() => setShowCreateDialog(true)} className="gap-2">
              <Plus className="w-4 h-4" />
              Create Your First Team
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {activeTeams.map(team => (
            <Card key={team.id} className="overflow-hidden">
              <div 
                className="h-2" 
                style={{ background: `linear-gradient(to right, ${team.primary_color}, ${team.secondary_color})` }}
              />
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between">
                  <div>
                    <CardTitle className="text-base">{team.name}</CardTitle>
                    <p className="text-xs text-muted-foreground">{team.short_name}</p>
                  </div>
                  <Badge variant="outline" className="text-xs">
                    {SPORTS.find(s => s.value === team.sport)?.label || team.sport}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent>
                <div className="space-y-2 text-sm">
                  {team.grade_level && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span>Grade:</span>
                      <span className="font-medium text-foreground">{team.grade_level}</span>
                    </div>
                  )}
                  {team.league_name && (
                    <div className="flex items-center gap-2 text-muted-foreground">
                      <span>League:</span>
                      <span className="font-medium text-foreground">{team.league_name}</span>
                    </div>
                  )}
                  
                  {/* Color swatches */}
                  <div className="flex items-center gap-2 pt-2">
                    <div 
                      className="w-6 h-6 rounded-full border" 
                      style={{ backgroundColor: team.primary_color }}
                      title="Primary"
                    />
                    <div 
                      className="w-6 h-6 rounded-full border" 
                      style={{ backgroundColor: team.secondary_color }}
                      title="Secondary"
                    />
                    <div 
                      className="w-6 h-6 rounded-full border" 
                      style={{ backgroundColor: team.accent_color }}
                      title="Accent"
                    />
                  </div>
                </div>

                <div className="flex items-center gap-1 mt-4 pt-3 border-t">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => openEdit(team)}
                    className="gap-1 h-7 text-xs"
                  >
                    <Edit2 className="w-3 h-3" />
                    Edit
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleClone(team)}
                    className="gap-1 h-7 text-xs"
                  >
                    <Copy className="w-3 h-3" />
                    Clone
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(team)}
                    className="gap-1 h-7 text-xs text-destructive hover:text-destructive"
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Create/Edit Dialog */}
      <Dialog open={showCreateDialog || !!editingTeam} onOpenChange={(open) => {
        if (!open) {
          setShowCreateDialog(false);
          setEditingTeam(null);
          resetForm();
        }
      }}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>
              {editingTeam ? 'Edit Team' : 'Create New Team'}
            </DialogTitle>
          </DialogHeader>

          <Tabs defaultValue="basic" className="mt-4">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="basic" className="gap-1">
                <Settings className="w-3 h-3" />
                Basic
              </TabsTrigger>
              <TabsTrigger value="colors" className="gap-1">
                <Palette className="w-3 h-3" />
                Colors
              </TabsTrigger>
            </TabsList>

            <TabsContent value="basic" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Team Name *</Label>
                <Input
                  placeholder="e.g., Comets 10U"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label>Short Name *</Label>
                <Input
                  placeholder="HEAT"
                  value={formData.short_name}
                  onChange={(e) => setFormData({ ...formData, short_name: e.target.value.toUpperCase() })}
                  maxLength={10}
                />
              </div>

              <div className="space-y-2">
                <Label>Sport</Label>
                <Select
                  value={formData.sport}
                  onValueChange={(v) => setFormData({ ...formData, sport: v })}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {SPORTS.map(s => (
                      <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Grade Level</Label>
                <Select
                  value={formData.grade_level}
                  onValueChange={(v) => setFormData({ ...formData, grade_level: v })}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Select..." />
                  </SelectTrigger>
                  <SelectContent>
                    {GRADE_LEVELS.map(g => (
                      <SelectItem key={g} value={g}>{g}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <TeamLeagueField
                  slug={leagueChoice.league?.slug ?? null}
                  season={leagueChoice.season}
                  sport={formData.sport}
                  onChange={(league, season) => {
                    setLeagueChoice({ league, season });
                    setFormData({ ...formData, league_name: league?.name ?? '' });
                  }}
                />
                {!leagueChoice.league && formData.league_name && (
                  <p className="text-xs text-muted-foreground">Current league name: {formData.league_name}. Pick a league above to link its rules.</p>
                )}
              </div>
            </TabsContent>

            <TabsContent value="colors" className="space-y-4 pt-4">
              <div className="space-y-2">
                <Label>Primary Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={formData.primary_color}
                    onChange={(e) => setFormData({ ...formData, primary_color: e.target.value })}
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    value={formData.primary_color}
                    onChange={(e) => setFormData({ ...formData, primary_color: e.target.value })}
                    className="flex-1 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Secondary Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={formData.secondary_color}
                    onChange={(e) => setFormData({ ...formData, secondary_color: e.target.value })}
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    value={formData.secondary_color}
                    onChange={(e) => setFormData({ ...formData, secondary_color: e.target.value })}
                    className="flex-1 font-mono"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <Label>Accent Color</Label>
                <div className="flex gap-2">
                  <Input
                    type="color"
                    value={formData.accent_color}
                    onChange={(e) => setFormData({ ...formData, accent_color: e.target.value })}
                    className="w-16 h-10 p-1"
                  />
                  <Input
                    value={formData.accent_color}
                    onChange={(e) => setFormData({ ...formData, accent_color: e.target.value })}
                    className="flex-1 font-mono"
                  />
                </div>
              </div>

              {/* Preview */}
              <div className="p-4 rounded-lg border">
                <p className="text-xs text-muted-foreground mb-2">Preview</p>
                <div 
                  className="h-12 rounded-lg flex items-center justify-center font-bold text-white"
                  style={{ 
                    background: `linear-gradient(135deg, ${formData.primary_color}, ${formData.secondary_color})`,
                  }}
                >
                  <span style={{ color: formData.accent_color }}>
                    {formData.short_name || 'TEAM'}
                  </span>
                </div>
              </div>
            </TabsContent>
          </Tabs>

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => {
              setShowCreateDialog(false);
              setEditingTeam(null);
              resetForm();
            }}>
              Cancel
            </Button>
            <Button onClick={editingTeam ? handleUpdate : handleCreate}>
              {editingTeam ? 'Save Changes' : 'Create Team'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
