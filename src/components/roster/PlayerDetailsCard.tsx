import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Pencil, Plus, Save, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import type { PlayerWithAttributes } from '@/types';

const MAX = 2000;

type FieldId = 'bio' | 'notes' | 'context';
const FIELDS: Array<{ id: FieldId; title: string; empty: string; placeholder: string }> = [
  { id: 'bio', title: 'Bio', empty: 'No bio yet. Add a line about who they are: positions, favourite part of the game, goals.', placeholder: 'Plays wide receiver and safety. Wants to be QB next season.' },
  { id: 'notes', title: 'Coach notes', empty: 'No notes yet. Private to coaches on this team.', placeholder: 'Responds well to one-on-one cues. Working on hands catching.' },
  { id: 'context', title: 'Context', empty: 'Nothing here yet. Add anything coaches should know: availability, injuries, carpools, schedule.', placeholder: 'Misses the first 10 minutes on Tuesdays (piano).' },
];

/** Bio, coach notes and context for one player, each with add/edit for coaches. */
export function PlayerDetailsCard({ player }: { player: PlayerWithAttributes }) {
  const { isCoach } = useAuth();
  const { updatePlayer, updateAttributes } = usePlayers();
  const values: Record<FieldId, string> = {
    bio: player.bio ?? '',
    notes: player.attributes?.coach_notes ?? '',
    context: player.context_notes ?? '',
  };
  const [editing, setEditing] = useState<FieldId | null>(null);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);

  const start = (id: FieldId) => { setEditing(id); setDraft(values[id]); };
  const save = async () => {
    if (!editing) return;
    const text = draft.trim().slice(0, MAX) || null;
    setSaving(true);
    try {
      if (editing === 'notes') await updateAttributes.mutateAsync({ player_id: player.id, coach_notes: text ?? '' });
      else await updatePlayer.mutateAsync({ id: player.id, [editing === 'bio' ? 'bio' : 'context_notes']: text });
      setEditing(null);
    } finally { setSaving(false); }
  };

  return (
    <Card data-testid="player-details">
      <CardHeader className="pb-2"><CardTitle className="text-sm">About {player.name}</CardTitle></CardHeader>
      <CardContent className="space-y-4">
        {FIELDS.filter((f) => f.id !== 'notes' || isCoach).map((f) => (
          <section key={f.id} aria-label={f.title} className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <h4 className="text-xs font-bold uppercase text-muted-foreground">{f.title}</h4>
              {isCoach && editing !== f.id && (
                <Button size="sm" variant="ghost" className="min-h-11 gap-1" onClick={() => start(f.id)} aria-label={`${values[f.id] ? 'Edit' : 'Add'} ${f.title.toLowerCase()}`}>
                  {values[f.id] ? <Pencil className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />} {values[f.id] ? 'Edit' : 'Add'}
                </Button>
              )}
            </div>
            {editing === f.id ? (
              <div className="space-y-2">
                <Textarea autoFocus value={draft} maxLength={MAX} placeholder={f.placeholder} onChange={(e) => setDraft(e.target.value)} aria-label={f.title} className="min-h-24 text-base" />
                <div className="flex gap-2">
                  <Button size="sm" className="min-h-11 gap-1" onClick={save} disabled={saving}><Save className="h-4 w-4" /> Save</Button>
                  <Button size="sm" variant="outline" className="min-h-11 gap-1" onClick={() => setEditing(null)} disabled={saving}><X className="h-4 w-4" /> Cancel</Button>
                </div>
              </div>
            ) : values[f.id] ? (
              <p className="whitespace-pre-wrap text-sm leading-tight">{values[f.id]}</p>
            ) : (
              <p className="text-sm leading-tight text-muted-foreground">{f.empty}</p>
            )}
          </section>
        ))}
        {!player.attributes && (
          <p className="text-sm leading-tight text-muted-foreground">
            No skill ratings yet. {isCoach && <Link to="/skills" className="font-semibold text-primary underline">Rate skills</Link>}
          </p>
        )}
      </CardContent>
    </Card>
  );
}
