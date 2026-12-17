import { BenchmarkGate } from '@/components/benchmarks/BenchmarkGate';
import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { Header } from '@/components/Header';
import { RatingStars } from '@/components/RatingStars';
import { RosterTable } from '@/components/roster/RosterTable';
import { CsvUploader } from '@/components/roster/CsvUploader';
import { ParentContactsPanel } from '@/components/roster/ParentContactsPanel';
import { ExportShareToolbar } from '@/components/ExportShareToolbar';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PlayerWithAttributes, PlayerAttributes } from '@/types';
import { Save, X, User, Star, UserPlus } from 'lucide-react';
import { QuickAddPlayers } from '@/components/onboarding/QuickAddPlayers';
import { Navigate } from 'react-router-dom';
import { useQueryClient } from '@tanstack/react-query';
import { exportRosterCSV, exportRosterPDF } from '@/lib/exports';

const ATTRIBUTE_LABELS = {
  speed: 'Speed',
  catching: 'Catching',
  listening: 'Listening/Coachability',
  leadership: 'Leadership',
  defense: 'Defense/Flag Pull',
  athleticism: 'Athleticism',
  attitude: 'Attitude/Effort',
};

export default function RosterManagement() {
  const { isHeadCoach, isLoading: authLoading } = useAuth();
  const queryClient = useQueryClient();
  const { players, isLoading, updatePlayer, updateAttributes } = usePlayers();
  const [editingPlayer, setEditingPlayer] = useState<PlayerWithAttributes | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [editForm, setEditForm] = useState<{
    name: string;
    last_name: string;
    jersey_number: number;
    birthday: string;
    grade: string;
    school: string;
    attributes: Partial<PlayerAttributes>;
    coach_notes: string;
  } | null>(null);

  if (authLoading || isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isHeadCoach) {
    return <Navigate to="/" replace />;
  }

  const handleEdit = (player: PlayerWithAttributes) => {
    setEditingPlayer(player);
    setEditForm({
      name: player.name,
      last_name: player.last_name || '',
      jersey_number: player.jersey_number,
      birthday: player.birthday || '',
      grade: player.grade || '',
      school: player.school || '',
      attributes: player.attributes || {},
      coach_notes: player.attributes?.coach_notes || '',
    });
  };

  const handleSave = async () => {
    if (!editingPlayer || !editForm) return;

    // Update player basic info
    await updatePlayer.mutateAsync({
      id: editingPlayer.id,
      name: editForm.name,
      last_name: editForm.last_name || null,
      jersey_number: editForm.jersey_number,
      birthday: editForm.birthday || null,
      grade: editForm.grade || null,
      school: editForm.school || null,
    });

    // Update attributes if they exist
    if (editingPlayer.attributes) {
      await updateAttributes.mutateAsync({
        player_id: editingPlayer.id,
        ...editForm.attributes,
        coach_notes: editForm.coach_notes,
      });
    }

    setEditingPlayer(null);
    setEditForm(null);
  };

  const handleAttributeChange = (key: keyof PlayerAttributes, value: number) => {
    if (!editForm) return;
    setEditForm({
      ...editForm,
      attributes: {
        ...editForm.attributes,
        [key]: value,
      },
    });
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container py-6 space-y-6">
        <BenchmarkGate />
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">Roster Management</h1>
            <p className="text-muted-foreground">
              Drag columns to reorder • Click headers to sort • Edit players inline
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button className="min-h-11 gap-2" onClick={() => setAddOpen(true)}>
              <UserPlus className="h-4 w-4" aria-hidden /> Add players
            </Button>
            <ExportShareToolbar
              title="Team Roster"
              onExportCSV={() => exportRosterCSV(players)}
              onExportPDF={() => exportRosterPDF(players)}
              variant="compact"
            />
            <CsvUploader onUploadComplete={() => queryClient.invalidateQueries({ queryKey: ['players'] })} />
          </div>
        </div>

        <ParentContactsPanel players={players} />

        <RosterTable players={players} onEdit={handleEdit} />

        <Dialog open={addOpen} onOpenChange={setAddOpen}>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>Add players</DialogTitle>
            </DialogHeader>
            <QuickAddPlayers autoFocus takenNumbers={players.map(p => p.jersey_number)} onAdded={() => setAddOpen(false)} />
          </DialogContent>
        </Dialog>

        {/* Edit Dialog */}
        <Dialog open={!!editingPlayer} onOpenChange={() => setEditingPlayer(null)}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <span className="text-primary font-bold">#{editingPlayer?.jersey_number}</span>
                {editingPlayer?.name} {editingPlayer?.last_name}
              </DialogTitle>
            </DialogHeader>

            {editForm && (
              <Tabs defaultValue="info" className="w-full">
                <TabsList className="grid w-full grid-cols-2">
                  <TabsTrigger value="info" className="gap-2">
                    <User className="w-4 h-4" />
                    Info
                  </TabsTrigger>
                  <TabsTrigger value="skills" className="gap-2">
                    <Star className="w-4 h-4" />
                    Skills
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="info" className="space-y-4 pt-4">
                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>First Name</Label>
                      <Input
                        value={editForm.name}
                        onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Last Name</Label>
                      <Input
                        value={editForm.last_name}
                        onChange={(e) => setEditForm({ ...editForm, last_name: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Jersey Number</Label>
                      <Input
                        type="number"
                        value={editForm.jersey_number}
                        onChange={(e) => setEditForm({ ...editForm, jersey_number: parseInt(e.target.value) })}
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>Birthday</Label>
                      <Input
                        type="date"
                        value={editForm.birthday}
                        onChange={(e) => setEditForm({ ...editForm, birthday: e.target.value })}
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label>Grade</Label>
                      <Input
                        value={editForm.grade}
                        onChange={(e) => setEditForm({ ...editForm, grade: e.target.value })}
                        placeholder="e.g., 3rd, 4th, 5th"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label>School</Label>
                      <Input
                        value={editForm.school}
                        onChange={(e) => setEditForm({ ...editForm, school: e.target.value })}
                      />
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="skills" className="space-y-4 pt-4">
                  <div className="space-y-4">
                    <h4 className="font-semibold text-sm text-muted-foreground uppercase tracking-wider">
                      Skill Ratings (1-5)
                    </h4>
                    {(Object.keys(ATTRIBUTE_LABELS) as (keyof typeof ATTRIBUTE_LABELS)[]).map((key) => (
                      <div key={key} className="flex items-center justify-between">
                        <Label className="text-sm">{ATTRIBUTE_LABELS[key]}</Label>
                        <RatingStars
                          value={(editForm.attributes[key as keyof PlayerAttributes] as number) || 3}
                          onChange={(v) => handleAttributeChange(key as keyof PlayerAttributes, v)}
                        />
                      </div>
                    ))}
                  </div>

                  <div className="space-y-2 pt-4 border-t border-border">
                    <Label>Coach Notes (Hidden from parents)</Label>
                    <Textarea
                      value={editForm.coach_notes}
                      onChange={(e) => setEditForm({ ...editForm, coach_notes: e.target.value })}
                      placeholder="Private coaching notes..."
                      rows={3}
                    />
                  </div>
                </TabsContent>

                <div className="flex gap-3 pt-4 border-t border-border mt-6">
                  <Button onClick={handleSave} className="flex-1 gap-2">
                    <Save className="w-4 h-4" />
                    Save Changes
                  </Button>
                  <Button variant="outline" onClick={() => setEditingPlayer(null)}>
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              </Tabs>
            )}
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}