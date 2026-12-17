import { useState, useMemo, useCallback } from 'react';
import { PlayerWithAttributes, Position, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS } from '@/types';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Swords, Shield, Users, RefreshCw, Zap, Target, Shuffle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

type RotationMode = 'competitive' | 'balanced' | 'development';

interface DepthAssignment {
  [position: string]: {
    first: string | null;
    second: string | null;
    third: string | null;
  };
}

interface SmartDepthChartEditorProps {
  players: PlayerWithAttributes[];
  onSave?: (offense: DepthAssignment, defense: DepthAssignment) => void;
  initialOffense?: DepthAssignment;
  initialDefense?: DepthAssignment;
}

const ROTATION_MODE_INFO: Record<RotationMode, { label: string; icon: React.ReactNode; description: string }> = {
  competitive: {
    label: 'Competitive',
    icon: <Target className="w-4 h-4" />,
    description: 'Best players start, depth based on skill',
  },
  balanced: {
    label: 'Balanced',
    icon: <Shuffle className="w-4 h-4" />,
    description: 'Mix skill levels across positions',
  },
  development: {
    label: 'Development',
    icon: <Zap className="w-4 h-4" />,
    description: 'Rotate all players evenly',
  },
};

export function SmartDepthChartEditor({
  players,
  onSave,
  initialOffense,
  initialDefense,
}: SmartDepthChartEditorProps) {
  const [rotationMode, setRotationMode] = useState<RotationMode>('balanced');
  const [offenseDepth, setOffenseDepth] = useState<DepthAssignment>(
    initialOffense || createEmptyDepth(OFFENSIVE_POSITIONS)
  );
  const [defenseDepth, setDefenseDepth] = useState<DepthAssignment>(
    initialDefense || createEmptyDepth(DEFENSIVE_POSITIONS)
  );

  // Get all assigned player IDs across both sides
  const assignedPlayerIds = useMemo(() => {
    const ids = new Set<string>();
    
    const addFromDepth = (depth: DepthAssignment) => {
      Object.values(depth).forEach(slot => {
        if (slot.first) ids.add(slot.first);
        if (slot.second) ids.add(slot.second);
        if (slot.third) ids.add(slot.third);
      });
    };
    
    addFromDepth(offenseDepth);
    addFromDepth(defenseDepth);
    
    return ids;
  }, [offenseDepth, defenseDepth]);

  // Get available players for a specific slot (not assigned elsewhere)
  const getAvailablePlayers = useCallback((
    side: 'offense' | 'defense',
    position: Position,
    depthLevel: 'first' | 'second' | 'third',
    currentValue: string | null
  ): PlayerWithAttributes[] => {
    const depth = side === 'offense' ? offenseDepth : defenseDepth;
    const slot = depth[position];
    
    // Players assigned in OTHER slots (not this one)
    const assignedElsewhere = new Set<string>();
    
    // Check all offense positions
    Object.entries(offenseDepth).forEach(([pos, slots]) => {
      if (pos !== position || side !== 'offense') {
        if (slots.first) assignedElsewhere.add(slots.first);
        if (slots.second) assignedElsewhere.add(slots.second);
        if (slots.third) assignedElsewhere.add(slots.third);
      } else {
        // Same position - add other depth levels
        if (depthLevel !== 'first' && slots.first) assignedElsewhere.add(slots.first);
        if (depthLevel !== 'second' && slots.second) assignedElsewhere.add(slots.second);
        if (depthLevel !== 'third' && slots.third) assignedElsewhere.add(slots.third);
      }
    });
    
    // Check all defense positions
    Object.entries(defenseDepth).forEach(([pos, slots]) => {
      if (pos !== position || side !== 'defense') {
        if (slots.first) assignedElsewhere.add(slots.first);
        if (slots.second) assignedElsewhere.add(slots.second);
        if (slots.third) assignedElsewhere.add(slots.third);
      } else {
        // Same position - add other depth levels
        if (depthLevel !== 'first' && slots.first) assignedElsewhere.add(slots.first);
        if (depthLevel !== 'second' && slots.second) assignedElsewhere.add(slots.second);
        if (depthLevel !== 'third' && slots.third) assignedElsewhere.add(slots.third);
      }
    });
    
    // Include current value in available list
    return players.filter(p => 
      p.availability && 
      (!assignedElsewhere.has(p.id) || p.id === currentValue)
    );
  }, [players, offenseDepth, defenseDepth]);

  // Handle player assignment change with auto-cascade
  const handleAssignment = useCallback((
    side: 'offense' | 'defense',
    position: Position,
    depthLevel: 'first' | 'second' | 'third',
    playerId: string | null
  ) => {
    const setDepth = side === 'offense' ? setOffenseDepth : setDefenseDepth;
    
    setDepth(prev => {
      const updated = { ...prev };
      const slot = { ...updated[position] };
      
      // If we're setting a new starter
      if (depthLevel === 'first') {
        // If new starter was previously in 2nd, cascade
        if (playerId && slot.second === playerId) {
          slot.second = slot.first; // Old starter becomes 2nd
        } else if (playerId && slot.third === playerId) {
          slot.third = slot.second;
          slot.second = slot.first;
        }
        slot.first = playerId;
      } else if (depthLevel === 'second') {
        if (playerId && slot.third === playerId) {
          slot.third = slot.second;
        }
        slot.second = playerId;
      } else {
        slot.third = playerId;
      }
      
      updated[position] = slot;
      return updated;
    });
  }, []);

  // Auto-generate depth chart based on rotation mode
  const autoGenerate = useCallback(() => {
    let sorted: PlayerWithAttributes[];
    
    if (rotationMode === 'competitive') {
      // Sort by string assignment, then CCIndex score
      sorted = [...players].filter(p => p.availability).sort((a, b) => {
        const stringDiff = (a.string_assignment || 2) - (b.string_assignment || 2);
        if (stringDiff !== 0) return stringDiff;
        return (b.horse_score || b.composite_score || 0) - (a.horse_score || a.composite_score || 0);
      });
    } else if (rotationMode === 'development') {
      // Shuffle for random distribution
      sorted = [...players].filter(p => p.availability).sort(() => Math.random() - 0.5);
    } else {
      // Balanced: interleave high and low skill
      const bySkill = [...players].filter(p => p.availability).sort((a, b) => 
        (b.horse_score || 0) - (a.horse_score || 0)
      );
      sorted = [];
      let left = 0, right = bySkill.length - 1;
      while (left <= right) {
        if (sorted.length % 2 === 0) sorted.push(bySkill[left++]);
        else sorted.push(bySkill[right--]);
      }
    }

    const assignToPositions = (positions: Position[]): DepthAssignment => {
      const result: DepthAssignment = {};
      const used = new Set<string>();
      
      positions.forEach(pos => {
        const available = sorted.filter(p => !used.has(p.id));
        const first = available[0]?.id || null;
        const second = available[1]?.id || null;
        const third = available[2]?.id || null;
        
        if (first) used.add(first);
        // Don't add 2nd/3rd to used - allow shared backups
        
        result[pos] = { first, second, third };
      });
      
      return result;
    };

    setOffenseDepth(assignToPositions(OFFENSIVE_POSITIONS));
    setDefenseDepth(assignToPositions(DEFENSIVE_POSITIONS));
    toast.success(`Generated ${ROTATION_MODE_INFO[rotationMode].label} depth chart`);
  }, [players, rotationMode]);

  const getPlayerById = (id: string | null): PlayerWithAttributes | null => {
    if (!id) return null;
    return players.find(p => p.id === id) || null;
  };

  const handleSave = () => {
    onSave?.(offenseDepth, defenseDepth);
    toast.success('Depth chart saved');
  };

  return (
    <div className="space-y-4">
      {/* Controls */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex-1">
              <label className="text-xs font-medium text-muted-foreground mb-1 block">Rotation Mode</label>
              <div className="flex gap-1">
                {(Object.keys(ROTATION_MODE_INFO) as RotationMode[]).map(mode => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={rotationMode === mode ? 'default' : 'outline'}
                    onClick={() => setRotationMode(mode)}
                    className="gap-1.5"
                  >
                    {ROTATION_MODE_INFO[mode].icon}
                    <span className="hidden sm:inline">{ROTATION_MODE_INFO[mode].label}</span>
                  </Button>
                ))}
              </div>
            </div>
            
            <div className="flex gap-2">
              <Button onClick={autoGenerate} variant="outline" className="gap-1.5">
                <RefreshCw className="w-4 h-4" />
                Auto-Generate
              </Button>
              {onSave && (
                <Button onClick={handleSave} className="gap-1.5">
                  Save
                </Button>
              )}
            </div>
          </div>
          
          <p className="text-xs text-muted-foreground mt-2">
            {ROTATION_MODE_INFO[rotationMode].description}
          </p>
        </CardContent>
      </Card>

      {/* Player count */}
      <div className="flex items-center gap-2 px-1">
        <Badge variant="outline" className="gap-1">
          <Users className="w-3 h-3" />
          {players.filter(p => p.availability).length} Available
        </Badge>
        <Badge variant="secondary" className="gap-1">
          {assignedPlayerIds.size} Assigned
        </Badge>
      </div>

      {/* Offense */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Swords className="w-4 h-4 text-primary" />
            Offense
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {OFFENSIVE_POSITIONS.map(position => (
              <PositionEditor
                key={position}
                position={position}
                slot={offenseDepth[position]}
                getAvailablePlayers={(depth, current) => getAvailablePlayers('offense', position, depth, current)}
                getPlayerById={getPlayerById}
                onAssign={(depth, playerId) => handleAssignment('offense', position, depth, playerId)}
              />
            ))}
          </div>
        </CardContent>
      </Card>

      {/* Defense */}
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-primary" />
            Defense
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
            {DEFENSIVE_POSITIONS.map(position => (
              <PositionEditor
                key={position}
                position={position}
                slot={defenseDepth[position]}
                getAvailablePlayers={(depth, current) => getAvailablePlayers('defense', position, depth, current)}
                getPlayerById={getPlayerById}
                onAssign={(depth, playerId) => handleAssignment('defense', position, depth, playerId)}
              />
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface PositionEditorProps {
  position: Position;
  slot: { first: string | null; second: string | null; third: string | null };
  getAvailablePlayers: (depth: 'first' | 'second' | 'third', current: string | null) => PlayerWithAttributes[];
  getPlayerById: (id: string | null) => PlayerWithAttributes | null;
  onAssign: (depth: 'first' | 'second' | 'third', playerId: string | null) => void;
}

function PositionEditor({
  position,
  slot,
  getAvailablePlayers,
  getPlayerById,
  onAssign,
}: PositionEditorProps) {
  return (
    <div className="bg-muted/50 rounded-lg p-2 border">
      <div className="text-xs font-black text-primary uppercase mb-2 text-center border-b pb-1">
        {position}
      </div>
      <div className="space-y-1.5">
        <DepthSelect
          depth={1}
          value={slot.first}
          availablePlayers={getAvailablePlayers('first', slot.first)}
          getPlayerById={getPlayerById}
          onChange={(id) => onAssign('first', id)}
        />
        <DepthSelect
          depth={2}
          value={slot.second}
          availablePlayers={getAvailablePlayers('second', slot.second)}
          getPlayerById={getPlayerById}
          onChange={(id) => onAssign('second', id)}
        />
        <DepthSelect
          depth={3}
          value={slot.third}
          availablePlayers={getAvailablePlayers('third', slot.third)}
          getPlayerById={getPlayerById}
          onChange={(id) => onAssign('third', id)}
        />
      </div>
    </div>
  );
}

interface DepthSelectProps {
  depth: 1 | 2 | 3;
  value: string | null;
  availablePlayers: PlayerWithAttributes[];
  getPlayerById: (id: string | null) => PlayerWithAttributes | null;
  onChange: (playerId: string | null) => void;
}

function DepthSelect({
  depth,
  value,
  availablePlayers,
  getPlayerById,
  onChange,
}: DepthSelectProps) {
  const player = getPlayerById(value);
  
  return (
    <div className="flex items-center gap-1">
      <span className={cn(
        "w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-bold shrink-0",
        depth === 1 ? "bg-primary text-primary-foreground" :
        depth === 2 ? "bg-secondary text-secondary-foreground" :
        "bg-muted text-muted-foreground"
      )}>
        {depth}
      </span>
      
      <Select
        value={value || 'none'}
        onValueChange={(v) => onChange(v === 'none' ? null : v)}
      >
        <SelectTrigger className={cn(
          "h-7 text-xs flex-1",
          depth === 1 && "font-semibold"
        )}>
          <SelectValue>
            {player ? (
              <span className="flex items-center gap-1">
                <span className="font-mono">#{player.jersey_number}</span>
                <span className="truncate">{player.name}</span>
              </span>
            ) : (
              <span className="text-muted-foreground">—</span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="none">
            <span className="text-muted-foreground">— Clear —</span>
          </SelectItem>
          {availablePlayers.map(p => (
            <SelectItem key={p.id} value={p.id}>
              <span className="flex items-center gap-2">
                <span className="font-mono font-bold">#{p.jersey_number}</span>
                <span>{p.name}</span>
                {p.string_assignment === 1 && (
                  <Badge variant="outline" className="text-[9px] px-1">1st</Badge>
                )}
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

function createEmptyDepth(positions: Position[]): DepthAssignment {
  const result: DepthAssignment = {};
  positions.forEach(pos => {
    result[pos] = { first: null, second: null, third: null };
  });
  return result;
}

export type { DepthAssignment, RotationMode };
