import { useState, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  LINEUP_PROFILES,
  POSITION_REQUIREMENTS,
  OPPONENT_PRESETS,
  LineupProfile,
  PositionRequirement,
  OpponentDefaults,
  SkillKey,
  getOffensePositions,
  getDefensePositions,
} from '@/types/lineupConfig';
import {
  Settings2, Zap, Shield, Swords, Target, Users,
  ChevronDown, ChevronRight, Info, Star, Trophy,
  Flame, Scale, Sprout, Lock, TrendingUp
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface LineupConfigEditorProps {
  selectedProfileId: string;
  onProfileChange: (profileId: string) => void;
  onPositionWeightsChange?: (position: string, weights: Record<SkillKey, number>) => void;
  compact?: boolean;
}

const SKILL_LABELS: Record<SkillKey, { label: string; emoji: string; description: string }> = {
  speed: { label: 'Speed', emoji: '⚡', description: 'Raw running speed and acceleration' },
  catching: { label: 'Catching', emoji: '🙌', description: 'Ability to catch passes under pressure' },
  throwing: { label: 'Throwing', emoji: '🎯', description: 'Arm accuracy and throwing distance' },
  athleticism: { label: 'Athleticism', emoji: '🏃', description: 'Overall physical ability, agility, coordination' },
  leadership: { label: 'Leadership', emoji: '👑', description: 'Ability to lead, communicate, stay calm' },
  defense: { label: 'Defense', emoji: '🛡️', description: 'Flag pulling, coverage, tackling instincts' },
  listening: { label: 'Listening', emoji: '👂', description: 'Follows instructions, executes plays correctly' },
  attitude: { label: 'Attitude', emoji: '💪', description: 'Effort, coachability, positive mindset' },
};

const PROFILE_ICONS: Record<string, React.ReactNode> = {
  'full-throttle': <Flame className="w-4 h-4 text-orange-500" />,
  'championship-mode': <Trophy className="w-4 h-4 text-yellow-500" />,
  'competitive': <Zap className="w-4 h-4 text-blue-500" />,
  'balanced': <Scale className="w-4 h-4 text-green-500" />,
  'player-development': <Sprout className="w-4 h-4 text-emerald-500" />,
  'iron-curtain': <Shield className="w-4 h-4 text-purple-500" />,
};

export function LineupConfigEditor({
  selectedProfileId,
  onProfileChange,
  onPositionWeightsChange,
  compact = false,
}: LineupConfigEditorProps) {
  const [activeTab, setActiveTab] = useState<'profiles' | 'positions' | 'opponent'>('profiles');
  const [expandedPosition, setExpandedPosition] = useState<string | null>(null);

  const selectedProfile = useMemo(() => 
    LINEUP_PROFILES.find(p => p.id === selectedProfileId) || LINEUP_PROFILES[3],
    [selectedProfileId]
  );

  const offensePositions = getOffensePositions();
  const defensePositions = getDefensePositions();

  if (compact) {
    return (
      <TooltipProvider delayDuration={200}>
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Settings2 className="w-4 h-4 text-primary" />
                Lineup Strategy
              </CardTitle>
              <Badge variant="outline" className="gap-1">
                {PROFILE_ICONS[selectedProfile.id]}
                {selectedProfile.name}
              </Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-3 gap-2">
              {LINEUP_PROFILES.slice(0, 6).map(profile => (
                <Tooltip key={profile.id}>
                  <TooltipTrigger asChild>
                    <Button
                      variant={selectedProfileId === profile.id ? 'default' : 'outline'}
                      size="sm"
                      className={cn(
                        "w-full gap-1 text-xs",
                        selectedProfileId === profile.id && "ring-2 ring-primary"
                      )}
                      onClick={() => onProfileChange(profile.id)}
                    >
                      {PROFILE_ICONS[profile.id]}
                      <span className="truncate">{profile.name.split(' ')[0]}</span>
                    </Button>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[200px]">
                    <p className="font-semibold">{profile.name}</p>
                    <p className="text-xs text-muted-foreground">{profile.description}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
            </div>
            
            {/* Play Time Distribution */}
            <div className="mt-3 pt-3 border-t space-y-1">
              <p className="text-xs text-muted-foreground">Play Time Split</p>
              <div className="flex h-2 rounded-full overflow-hidden">
                <div 
                  className="bg-green-500" 
                  style={{ width: `${selectedProfile.starterMinutes}%` }}
                  title={`Starters: ${selectedProfile.starterMinutes}%`}
                />
                <div 
                  className="bg-yellow-500" 
                  style={{ width: `${selectedProfile.rotationMinutes}%` }}
                  title={`Rotation: ${selectedProfile.rotationMinutes}%`}
                />
                <div 
                  className="bg-blue-500" 
                  style={{ width: `${selectedProfile.developmentMinutes}%` }}
                  title={`Development: ${selectedProfile.developmentMinutes}%`}
                />
              </div>
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>🟢 Starters {selectedProfile.starterMinutes}%</span>
                <span>🟡 Rotation {selectedProfile.rotationMinutes}%</span>
                <span>🔵 Dev {selectedProfile.developmentMinutes}%</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </TooltipProvider>
    );
  }

  return (
    <TooltipProvider delayDuration={200}>
      <Card className="h-full">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings2 className="w-5 h-5 text-primary" />
            Lineup Configuration
          </CardTitle>
          <CardDescription>
            Configure position requirements, strategy profiles, and opponent defaults
          </CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs value={activeTab} onValueChange={(v) => setActiveTab(v as any)}>
            <TabsList className="grid grid-cols-3 mb-4">
              <TabsTrigger value="profiles" className="gap-1">
                <Target className="w-3 h-3" />
                Profiles
              </TabsTrigger>
              <TabsTrigger value="positions" className="gap-1">
                <Users className="w-3 h-3" />
                Positions
              </TabsTrigger>
              <TabsTrigger value="opponent" className="gap-1">
                <Swords className="w-3 h-3" />
                Opponent
              </TabsTrigger>
            </TabsList>

            {/* PROFILES TAB */}
            <TabsContent value="profiles" className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                {LINEUP_PROFILES.map(profile => (
                  <Card 
                    key={profile.id}
                    className={cn(
                      "cursor-pointer transition-all hover:border-primary/50",
                      selectedProfileId === profile.id && "border-primary ring-2 ring-primary/20"
                    )}
                    onClick={() => onProfileChange(profile.id)}
                  >
                    <CardContent className="p-3">
                      <div className="flex items-start gap-2">
                        <div className="p-2 rounded-lg bg-muted">
                          {PROFILE_ICONS[profile.id]}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-sm">{profile.name}</p>
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {profile.description}
                          </p>
                        </div>
                        {selectedProfileId === profile.id && (
                          <Badge variant="default" className="shrink-0">
                            Active
                          </Badge>
                        )}
                      </div>
                      
                      {/* Multiplier Preview */}
                      <div className="mt-2 flex flex-wrap gap-1">
                        {Object.entries(profile.skillMultipliers)
                          .filter(([_, v]) => v !== 1)
                          .slice(0, 3)
                          .map(([skill, mult]) => (
                            <Badge 
                              key={skill} 
                              variant={mult > 1 ? 'default' : 'secondary'}
                              className="text-[10px]"
                            >
                              {SKILL_LABELS[skill as SkillKey]?.emoji} {mult > 1 ? '+' : ''}{Math.round((mult - 1) * 100)}%
                            </Badge>
                          ))
                        }
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>

              {/* Selected Profile Details */}
              {selectedProfile && (
                <Card className="bg-muted/50">
                  <CardContent className="p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <h4 className="font-semibold flex items-center gap-2">
                        {PROFILE_ICONS[selectedProfile.id]}
                        {selectedProfile.name} Details
                      </h4>
                      <Badge variant="outline">{selectedProfile.strategyType}</Badge>
                    </div>

                    {/* Skill Multipliers */}
                    <div className="space-y-2">
                      <p className="text-xs font-medium text-muted-foreground">Skill Weight Adjustments</p>
                      <div className="grid grid-cols-7 gap-1">
                        {(Object.keys(selectedProfile.skillMultipliers) as SkillKey[]).map(skill => {
                          const mult = selectedProfile.skillMultipliers[skill];
                          const isBoost = mult > 1;
                          const isNerf = mult < 1;
                          
                          return (
                            <Tooltip key={skill}>
                              <TooltipTrigger asChild>
                                <div className={cn(
                                  "text-center p-2 rounded-lg border",
                                  isBoost && "bg-green-500/10 border-green-500/30",
                                  isNerf && "bg-red-500/10 border-red-500/30",
                                  !isBoost && !isNerf && "bg-muted"
                                )}>
                                  <div className="text-lg">{SKILL_LABELS[skill].emoji}</div>
                                  <div className={cn(
                                    "text-xs font-mono font-bold",
                                    isBoost && "text-green-600",
                                    isNerf && "text-red-600"
                                  )}>
                                    {mult > 1 ? '+' : ''}{Math.round((mult - 1) * 100)}%
                                  </div>
                                </div>
                              </TooltipTrigger>
                              <TooltipContent>
                                <p>{SKILL_LABELS[skill].label}: {mult}x weight</p>
                              </TooltipContent>
                            </Tooltip>
                          );
                        })}
                      </div>
                    </div>

                    {/* Strategy Flags */}
                    <div className="flex flex-wrap gap-2">
                      {selectedProfile.prioritizeExperience && (
                        <Badge variant="secondary" className="gap-1">
                          <Star className="w-3 h-3" /> Experience First
                        </Badge>
                      )}
                      {selectedProfile.prioritizeSpeed && (
                        <Badge variant="secondary" className="gap-1">
                          <Zap className="w-3 h-3" /> Speed First
                        </Badge>
                      )}
                      {selectedProfile.prioritizeDefense && (
                        <Badge variant="secondary" className="gap-1">
                          <Shield className="w-3 h-3" /> Defense First
                        </Badge>
                      )}
                      {selectedProfile.allowRiskyCombinations && (
                        <Badge variant="outline" className="gap-1 text-orange-600">
                          <TrendingUp className="w-3 h-3" /> Risky Combos OK
                        </Badge>
                      )}
                    </div>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            {/* POSITIONS TAB */}
            <TabsContent value="positions">
              <ScrollArea className="h-[400px] pr-4">
                <div className="space-y-4">
                  {/* Offense */}
                  <div>
                    <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                      <Swords className="w-4 h-4 text-primary" />
                      Offense Positions
                    </h4>
                    <div className="space-y-2">
                      {offensePositions.map(pos => (
                        <PositionWeightCard 
                          key={pos.position} 
                          requirement={pos}
                          isExpanded={expandedPosition === pos.position}
                          onToggle={() => setExpandedPosition(
                            expandedPosition === pos.position ? null : pos.position
                          )}
                        />
                      ))}
                    </div>
                  </div>

                  {/* Defense */}
                  <div>
                    <h4 className="font-semibold text-sm mb-2 flex items-center gap-2">
                      <Shield className="w-4 h-4 text-primary" />
                      Defense Positions
                    </h4>
                    <div className="space-y-2">
                      {defensePositions.map(pos => (
                        <PositionWeightCard 
                          key={pos.position} 
                          requirement={pos}
                          isExpanded={expandedPosition === pos.position}
                          onToggle={() => setExpandedPosition(
                            expandedPosition === pos.position ? null : pos.position
                          )}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </ScrollArea>
            </TabsContent>

            {/* OPPONENT TAB */}
            <TabsContent value="opponent" className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Set opponent defaults to adjust lineup recommendations based on competition level.
              </p>
              
              <div className="grid grid-cols-1 gap-3">
                {OPPONENT_PRESETS.map(preset => (
                  <Card key={preset.name} className="cursor-pointer hover:border-primary/50">
                    <CardContent className="p-3">
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="font-semibold text-sm">{preset.name}</p>
                          <p className="text-xs text-muted-foreground">{preset.description}</p>
                        </div>
                        <Badge variant="outline">{preset.gradeLevel}</Badge>
                      </div>
                      
                      <div className="mt-2 grid grid-cols-4 gap-2 text-center">
                        <div>
                          <div className="text-lg">⚡</div>
                          <div className="text-xs text-muted-foreground">Speed</div>
                          <div className="font-bold">{preset.averageSpeed}/10</div>
                        </div>
                        <div>
                          <div className="text-lg">🏃</div>
                          <div className="text-xs text-muted-foreground">Athletic</div>
                          <div className="font-bold">{preset.averageAthleticism}/10</div>
                        </div>
                        <div>
                          <div className="text-lg">👑</div>
                          <div className="text-xs text-muted-foreground">Leadership</div>
                          <div className="font-bold">{preset.averageLeadership}/10</div>
                        </div>
                        <div>
                          <div className="text-lg">🧠</div>
                          <div className="text-xs text-muted-foreground">Awareness</div>
                          <div className="font-bold">{preset.averageAwareness}/10</div>
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}

// Sub-component for position weights
function PositionWeightCard({ 
  requirement, 
  isExpanded, 
  onToggle 
}: { 
  requirement: PositionRequirement; 
  isExpanded: boolean;
  onToggle: () => void;
}) {
  const priorityColors = {
    critical: 'text-red-500 bg-red-500/10',
    high: 'text-orange-500 bg-orange-500/10',
    medium: 'text-yellow-500 bg-yellow-500/10',
    low: 'text-green-500 bg-green-500/10',
  };

  return (
    <Collapsible open={isExpanded} onOpenChange={onToggle}>
      <CollapsibleTrigger asChild>
        <div className="p-3 border rounded-lg cursor-pointer hover:bg-muted/50 transition-colors">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-muted-foreground" />
              ) : (
                <ChevronRight className="w-4 h-4 text-muted-foreground" />
              )}
              <span className="font-semibold">{requirement.position}</span>
              <span className="text-sm text-muted-foreground">- {requirement.name}</span>
            </div>
            <Badge variant="secondary" className={priorityColors[requirement.priority]}>
              {requirement.priority}
            </Badge>
          </div>
        </div>
      </CollapsibleTrigger>
      
      <CollapsibleContent>
        <div className="p-3 pt-0 space-y-3">
          <p className="text-xs text-muted-foreground pl-6">{requirement.description}</p>
          
          {/* Skill Weights Visual */}
          <div className="pl-6 space-y-2">
            {(Object.entries(requirement.weights) as [SkillKey, number][])
              .sort((a, b) => b[1] - a[1])
              .map(([skill, weight]) => (
                <div key={skill} className="flex items-center gap-2">
                  <span className="w-6 text-center">{SKILL_LABELS[skill].emoji}</span>
                  <span className="w-20 text-xs">{SKILL_LABELS[skill].label}</span>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div 
                      className={cn(
                        "h-full rounded-full",
                        weight >= 80 && "bg-green-500",
                        weight >= 50 && weight < 80 && "bg-yellow-500",
                        weight < 50 && "bg-gray-400"
                      )}
                      style={{ width: `${weight}%` }}
                    />
                  </div>
                  <span className="w-8 text-xs font-mono text-right">{weight}</span>
                </div>
              ))}
          </div>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}
