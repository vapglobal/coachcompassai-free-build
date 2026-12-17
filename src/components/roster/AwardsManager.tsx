import { useState } from 'react';
import { PlayerWithAttributes, PlayerAward, AwardType } from '@/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Crown, Trophy, Award, Plus, Trash2 } from 'lucide-react';
import { format } from 'date-fns';

interface AwardsManagerProps {
  player: PlayerWithAttributes;
  awards: PlayerAward[];
  onAddAward: (award: Omit<PlayerAward, 'id' | 'created_at'>) => void;
  onDeleteAward: (awardId: string) => void;
  currentSeason?: string;
}

const PRESET_AWARDS = [
  { type: 'captain' as AwardType, name: 'Game Captain', icon: Crown },
  { type: 'mvp' as AwardType, name: 'Game MVP', icon: Trophy },
  { type: 'mvp' as AwardType, name: 'Season MVP', icon: Trophy },
  { type: 'custom' as AwardType, name: 'Most Improved', icon: Award },
  { type: 'custom' as AwardType, name: 'Best Teammate', icon: Award },
  { type: 'custom' as AwardType, name: 'Defensive Player', icon: Award },
  { type: 'custom' as AwardType, name: 'Offensive Player', icon: Award },
  { type: 'custom' as AwardType, name: 'Hustle Award', icon: Award },
];

export function AwardsManager({
  player,
  awards,
  onAddAward,
  onDeleteAward,
  currentSeason = new Date().getFullYear() + '-Spring',
}: AwardsManagerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customName, setCustomName] = useState('');
  const [awardType, setAwardType] = useState<AwardType>('custom');
  const [notes, setNotes] = useState('');

  const handleQuickAdd = (preset: typeof PRESET_AWARDS[0]) => {
    onAddAward({
      player_id: player.id,
      award_type: preset.type,
      award_name: preset.name,
      game_id: null,
      season: currentSeason,
      awarded_at: new Date().toISOString().split('T')[0],
      awarded_by: null,
      notes: null,
    });
  };

  const handleCustomAdd = () => {
    if (!customName.trim()) return;
    
    onAddAward({
      player_id: player.id,
      award_type: awardType,
      award_name: customName,
      game_id: null,
      season: currentSeason,
      awarded_at: new Date().toISOString().split('T')[0],
      awarded_by: null,
      notes: notes || null,
    });
    
    setCustomName('');
    setNotes('');
    setIsOpen(false);
  };

  const getAwardIcon = (type: AwardType) => {
    switch (type) {
      case 'captain': return <Crown className="w-3 h-3" />;
      case 'mvp': return <Trophy className="w-3 h-3" />;
      default: return <Award className="w-3 h-3" />;
    }
  };

  const getAwardColor = (type: AwardType) => {
    switch (type) {
      case 'captain': return 'bg-primary/10 text-primary border-primary/30';
      case 'mvp': return 'bg-warning/10 text-warning border-warning/30';
      default: return 'bg-accent/10 text-accent-foreground border-accent/30';
    }
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-semibold text-sm">Awards & Recognition</h4>
        <Dialog open={isOpen} onOpenChange={setIsOpen}>
          <DialogTrigger asChild>
            <Button size="sm" variant="outline" className="gap-1">
              <Plus className="w-3 h-3" />
              Custom
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Add Custom Award for {player.name}</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <div className="space-y-2">
                <Label>Award Type</Label>
                <Select value={awardType} onValueChange={(v) => setAwardType(v as AwardType)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="captain">Captain</SelectItem>
                    <SelectItem value="mvp">MVP</SelectItem>
                    <SelectItem value="custom">Custom Award</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Award Name</Label>
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="e.g., Most Improved Player"
                />
              </div>
              <div className="space-y-2">
                <Label>Notes (optional)</Label>
                <Textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Why this player earned this award..."
                  rows={2}
                />
              </div>
              <Button onClick={handleCustomAdd} className="w-full">
                Add Award
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {/* Quick add buttons */}
      <div className="flex flex-wrap gap-1">
        {PRESET_AWARDS.slice(0, 4).map((preset, i) => (
          <Button
            key={i}
            size="sm"
            variant="outline"
            className="gap-1 text-xs h-7"
            onClick={() => handleQuickAdd(preset)}
          >
            <preset.icon className="w-3 h-3" />
            {preset.name}
          </Button>
        ))}
      </div>

      {/* Existing awards */}
      {awards.length > 0 && (
        <div className="space-y-1">
          {awards.map((award) => (
            <div
              key={award.id}
              className={`flex items-center justify-between p-2 rounded-md border ${getAwardColor(award.award_type as AwardType)}`}
            >
              <div className="flex items-center gap-2">
                {getAwardIcon(award.award_type as AwardType)}
                <span className="text-sm font-medium">{award.award_name}</span>
                <span className="text-xs text-muted-foreground">
                  {format(new Date(award.awarded_at), 'MMM d, yyyy')}
                </span>
              </div>
              <Button
                size="sm"
                variant="ghost"
                className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
                onClick={() => onDeleteAward(award.id)}
              >
                <Trash2 className="w-3 h-3" />
              </Button>
            </div>
          ))}
        </div>
      )}

      {awards.length === 0 && (
        <p className="text-xs text-muted-foreground text-center py-2">
          No awards yet. Use quick buttons or add custom awards.
        </p>
      )}
    </div>
  );
}
