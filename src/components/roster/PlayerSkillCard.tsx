import { useState } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES, SkillKey, PlayerAttributes } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { SkillSlider } from './SkillSlider';
import { Crown, Trophy, Save, History, TrendingUp, Calendar } from 'lucide-react';
import { cn } from '@/lib/utils';
import { format, formatDistanceToNow } from 'date-fns';

interface PlayerSkillCardProps {
  player: PlayerWithAttributes;
  isEditing: boolean;
  onSave: (playerId: string, attributes: Record<SkillKey, number>) => void;
  onViewHistory: (player: PlayerWithAttributes) => void;
  awards?: { captainCount: number; mvpCount: number };
}

export function PlayerSkillCard({
  player,
  isEditing,
  onSave,
  onViewHistory,
  awards = { captainCount: 0, mvpCount: 0 },
}: PlayerSkillCardProps) {
  const [skills, setSkills] = useState<Record<SkillKey, number>>(() => {
    const attrs = player.attributes;
    return {
      speed: attrs?.speed ?? 5,
      catching: attrs?.catching ?? 5,
      throwing: attrs?.throwing ?? 5,
      listening: attrs?.listening ?? 5,
      leadership: attrs?.leadership ?? 5,
      defense: attrs?.defense ?? 5,
      athleticism: attrs?.athleticism ?? 5,
      attitude: attrs?.attitude ?? 5,
    };
  });

  const [hasChanges, setHasChanges] = useState(false);

  const handleSkillChange = (key: SkillKey, value: number) => {
    setSkills((prev) => ({ ...prev, [key]: value }));
    setHasChanges(true);
  };

  const handleSave = () => {
    onSave(player.id, skills);
    setHasChanges(false);
  };

  const totalScore = Object.values(skills).reduce((a, b) => a + b, 0);
  const avgScore = (totalScore / 8).toFixed(1);

  return (
    <Card className={cn(
      "transition-all duration-200",
      !player.availability && "opacity-60",
      hasChanges && "ring-2 ring-primary"
    )}>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl font-black text-primary">
              #{player.jersey_number}
            </span>
            <CardTitle className="text-lg">{player.name}</CardTitle>
          </div>
          <div className="flex items-center gap-1">
            {awards.captainCount > 0 && (
              <Badge variant="outline" className="gap-1 text-xs">
                <Crown className="w-3 h-3 text-primary" />
                {awards.captainCount}
              </Badge>
            )}
            {awards.mvpCount > 0 && (
              <Badge variant="outline" className="gap-1 text-xs">
                <Trophy className="w-3 h-3 text-warning" />
                {awards.mvpCount}
              </Badge>
            )}
          </div>
        </div>
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <span>Avg: <strong className="text-foreground">{avgScore}</strong></span>
          <span>•</span>
          <span>Total: <strong className="text-foreground">{totalScore}/80</strong></span>
        </div>
        {player.attributes?.updated_at && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground mt-1">
            <Calendar className="w-3 h-3" />
            <span title={format(new Date(player.attributes.updated_at), 'PPpp')}>
              Updated {formatDistanceToNow(new Date(player.attributes.updated_at), { addSuffix: true })}
            </span>
          </div>
        )}
      </CardHeader>
      <CardContent className="space-y-3">
        <div className="grid gap-2">
          {SKILL_ATTRIBUTES.map((attr) => (
            <SkillSlider
              key={attr.key}
              label={attr.label}
              shortLabel={attr.shortLabel}
              value={skills[attr.key]}
              onChange={(v) => handleSkillChange(attr.key, v)}
              disabled={!isEditing}
            />
          ))}
        </div>

        <div className="flex gap-2 pt-2">
          {isEditing && hasChanges && (
            <Button size="sm" onClick={handleSave} className="flex-1 gap-1">
              <Save className="w-3 h-3" />
              Save
            </Button>
          )}
          <Button
            size="sm"
            variant="outline"
            onClick={() => onViewHistory(player)}
            className="gap-1"
          >
            <TrendingUp className="w-3 h-3" />
            History
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
