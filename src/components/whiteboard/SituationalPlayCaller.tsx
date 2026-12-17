import { useState, useEffect, useMemo } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Slider } from '@/components/ui/slider';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { 
  GameSituation, 
  PlaySuggestion, 
  PlayerForSuggestion,
  LEAGUE_5V5_RULES,
} from '@/types/playCalling';
import { 
  generatePlaySuggestions, 
  analyzeSituation,
  SituationAnalysis,
} from '@/lib/playCallingSuggestions';
import { 
  Target, Zap, AlertTriangle, TrendingUp, 
  ChevronRight, Users, Route, Lightbulb,
  Info, ArrowUp, ArrowDown, Minus,
  Play, Shield, Swords, Clock
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface SituationalPlayCallerProps {
  availablePlayers: PlayerForSuggestion[];
  onPlaySelect: (play: PlaySuggestion) => void;
  initialSituation?: Partial<GameSituation>;
}

const DEFAULT_SITUATION: GameSituation = {
  down: 1,
  distance: 25, // Need to cross midfield
  fieldPosition: 5, // Starting at own 5
  half: 1,
  ourScore: 0,
  opponentScore: 0,
  timeoutsRemaining: 1,
  blitzUsedThisDrive: false,
};

export function SituationalPlayCaller({
  availablePlayers,
  onPlaySelect,
  initialSituation,
}: SituationalPlayCallerProps) {
  const [situation, setSituation] = useState<GameSituation>({
    ...DEFAULT_SITUATION,
    ...initialSituation,
  });
  
  const [suggestions, setSuggestions] = useState<PlaySuggestion[]>([]);
  const [analysis, setAnalysis] = useState<SituationAnalysis | null>(null);
  const [selectedPlay, setSelectedPlay] = useState<PlaySuggestion | null>(null);

  // Update suggestions when situation changes
  useEffect(() => {
    const newSuggestions = generatePlaySuggestions(situation, availablePlayers, 5);
    setSuggestions(newSuggestions);
    setAnalysis(analyzeSituation(situation));
  }, [situation, availablePlayers]);

  const updateSituation = (updates: Partial<GameSituation>) => {
    setSituation(prev => ({ ...prev, ...updates }));
  };

  const handlePlayClick = (play: PlaySuggestion) => {
    setSelectedPlay(play);
    onPlaySelect(play);
  };

  // Calculate field position description
  const fieldPositionLabel = useMemo(() => {
    const pos = situation.fieldPosition;
    if (pos < 25) return `Own ${pos}`;
    if (pos === 25) return 'Midfield';
    if (pos < 45) return `Opp ${50 - pos}`;
    if (pos < 50) return `Red Zone (${50 - pos}yd line)`;
    return 'Goal Line';
  }, [situation.fieldPosition]);

  // Determine if in no-run zone
  const inNoRunZone = situation.fieldPosition >= 45;

  return (
    <TooltipProvider delayDuration={200}>
      <div className="space-y-4">
        {/* Situation Input Panel */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" />
                Game Situation
              </CardTitle>
              <Badge variant="outline" className="font-mono">
                {situation.down === 1 ? '1st' : situation.down === 2 ? '2nd' : situation.down === 3 ? '3rd' : '4th'} & {situation.distance}
              </Badge>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {/* Down Selector */}
            <div className="space-y-2">
              <label className="text-xs font-medium text-muted-foreground">Down</label>
              <div className="grid grid-cols-4 gap-2">
                {[1, 2, 3, 4].map((d) => (
                  <Button
                    key={d}
                    variant={situation.down === d ? 'default' : 'outline'}
                    size="sm"
                    onClick={() => updateSituation({ down: d as 1 | 2 | 3 | 4 })}
                    className={cn(
                      d === 4 && situation.down === 4 && 'bg-destructive hover:bg-destructive/90'
                    )}
                  >
                    {d === 1 ? '1st' : d === 2 ? '2nd' : d === 3 ? '3rd' : '4th'}
                  </Button>
                ))}
              </div>
            </div>

            {/* Distance Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">Distance to Go</label>
                <span className="text-sm font-mono font-bold">{situation.distance} yards</span>
              </div>
              <Slider
                value={[situation.distance]}
                onValueChange={([v]) => updateSituation({ distance: v })}
                min={1}
                max={25}
                step={1}
                className="w-full"
              />
              <div className="flex justify-between text-[10px] text-muted-foreground">
                <span>1 yd</span>
                <span>Short</span>
                <span>Medium</span>
                <span>Long</span>
                <span>25 yds</span>
              </div>
            </div>

            {/* Field Position Slider */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-medium text-muted-foreground">Field Position</label>
                <div className="flex items-center gap-2">
                  <span className="text-sm font-mono font-bold">{fieldPositionLabel}</span>
                  {inNoRunZone && (
                    <Badge variant="destructive" className="text-[10px]">
                      NO-RUN ZONE
                    </Badge>
                  )}
                </div>
              </div>
              <div className="relative">
                <Slider
                  value={[situation.fieldPosition]}
                  onValueChange={([v]) => updateSituation({ fieldPosition: v })}
                  min={5}
                  max={50}
                  step={5}
                  className="w-full"
                />
                {/* Field markers */}
                <div className="absolute top-full mt-1 w-full flex justify-between text-[9px] text-muted-foreground">
                  <span>Own 5</span>
                  <span>Mid</span>
                  <span>Opp 20</span>
                  <span>Red Zone</span>
                  <span>GL</span>
                </div>
              </div>
            </div>

            {/* Score Display */}
            <div className="flex items-center gap-4 pt-2">
              <div className="flex items-center gap-2">
                <Swords className="w-4 h-4 text-primary" />
                <span className="text-sm">Us:</span>
                <input
                  type="number"
                  value={situation.ourScore}
                  onChange={(e) => updateSituation({ ourScore: parseInt(e.target.value) || 0 })}
                  className="w-12 text-center font-mono font-bold border rounded px-1"
                  min={0}
                />
              </div>
              <div className="flex items-center gap-2">
                <Shield className="w-4 h-4 text-muted-foreground" />
                <span className="text-sm">Them:</span>
                <input
                  type="number"
                  value={situation.opponentScore}
                  onChange={(e) => updateSituation({ opponentScore: parseInt(e.target.value) || 0 })}
                  className="w-12 text-center font-mono font-bold border rounded px-1"
                  min={0}
                />
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-muted-foreground" />
                <select
                  value={situation.half}
                  onChange={(e) => updateSituation({ half: parseInt(e.target.value) as 1 | 2 })}
                  className="border rounded px-2 py-1 text-sm"
                >
                  <option value={1}>1st Half</option>
                  <option value={2}>2nd Half</option>
                </select>
              </div>
            </div>
          </CardContent>
        </Card>

        {/* Situation Analysis */}
        {analysis && (
          <Card className={cn(
            "border-l-4",
            analysis.urgency === 'critical' && "border-l-destructive bg-destructive/5",
            analysis.urgency === 'high' && "border-l-orange-500 bg-orange-500/5",
            analysis.urgency === 'medium' && "border-l-yellow-500 bg-yellow-500/5",
            analysis.urgency === 'low' && "border-l-green-500 bg-green-500/5"
          )}>
            <CardContent className="py-3 space-y-3">
              {/* Key Insight */}
              <div className="flex items-start gap-2">
                <Lightbulb className="w-4 h-4 text-primary shrink-0 mt-0.5" />
                <p className="text-sm font-medium">{analysis.keyInsight}</p>
              </div>

              {/* Run/Pass Ratio */}
              <div className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="text-muted-foreground">Suggested Play Mix</span>
                  <span className="font-mono">
                    {analysis.runPassRatio.run}% Run / {analysis.runPassRatio.pass}% Pass
                  </span>
                </div>
                <div className="flex h-2 rounded-full overflow-hidden">
                  <div 
                    className="bg-green-500" 
                    style={{ width: `${analysis.runPassRatio.run}%` }}
                  />
                  <div 
                    className="bg-blue-500" 
                    style={{ width: `${analysis.runPassRatio.pass}%` }}
                  />
                </div>
                <div className="flex justify-between text-[10px] text-muted-foreground">
                  <span>🏃 Run</span>
                  <span>🏈 Pass</span>
                </div>
              </div>

              {/* Situation Tags */}
              <div className="flex flex-wrap gap-1">
                {analysis.currentSituation.map((sit) => (
                  <Badge key={sit} variant="secondary" className="text-[10px]">
                    {sit.replace(/_/g, ' ')}
                  </Badge>
                ))}
                <Badge 
                  variant={analysis.recommendedStyle === 'aggressive' ? 'destructive' : 
                          analysis.recommendedStyle === 'conservative' ? 'secondary' : 'default'}
                  className="text-[10px]"
                >
                  {analysis.recommendedStyle}
                </Badge>
              </div>

              {/* No-Run Zone Warning */}
              {analysis.mustPassZone && (
                <div className="flex items-center gap-2 p-2 bg-destructive/10 rounded-md">
                  <AlertTriangle className="w-4 h-4 text-destructive" />
                  <span className="text-xs font-medium text-destructive">
                    NO-RUN ZONE: All plays must be passes (league rule)
                  </span>
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Play Suggestions */}
        <Card>
          <CardHeader className="pb-2">
            <div className="flex items-center justify-between">
              <CardTitle className="text-sm flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                Recommended Plays
              </CardTitle>
              <span className="text-xs text-muted-foreground">
                Based on down, distance & personnel
              </span>
            </div>
          </CardHeader>
          <CardContent className="space-y-2">
            {suggestions.map((play, index) => (
              <button
                key={play.id}
                onClick={() => handlePlayClick(play)}
                className={cn(
                  "w-full text-left p-3 rounded-lg border transition-all",
                  "hover:border-primary hover:bg-primary/5",
                  selectedPlay?.id === play.id && "border-primary bg-primary/10"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm">{play.name}</span>
                      <Badge 
                        variant={play.playType === 'pass' ? 'default' : 
                                play.playType === 'run' ? 'secondary' : 'outline'}
                        className="text-[10px]"
                      >
                        {play.playType}
                      </Badge>
                      <Badge 
                        variant={play.riskLevel === 'high' ? 'destructive' : 
                                play.riskLevel === 'low' ? 'secondary' : 'outline'}
                        className="text-[10px]"
                      >
                        {play.riskLevel} risk
                      </Badge>
                    </div>
                    
                    {/* Reasoning */}
                    <p className="text-xs text-muted-foreground mt-1 line-clamp-2">
                      {play.reasoning}
                    </p>
                    
                    {/* Routes */}
                    {play.recommendedRoutes && play.recommendedRoutes.length > 0 && (
                      <div className="flex items-center gap-1 mt-2">
                        <Route className="w-3 h-3 text-muted-foreground" />
                        <div className="flex flex-wrap gap-1">
                          {play.recommendedRoutes.slice(0, 3).map((r, i) => (
                            <Badge key={i} variant="outline" className="text-[10px]">
                              {r.position}: {r.routeName}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    )}
                    
                    {/* Player recommendations */}
                    {play.playerRecommendations && play.playerRecommendations.length > 0 && (
                      <div className="flex items-center gap-1 mt-1">
                        <Users className="w-3 h-3 text-muted-foreground" />
                        <span className="text-[10px] text-muted-foreground">
                          Best fit: {play.playerRecommendations.map(p => p.playerName).join(', ')}
                        </span>
                      </div>
                    )}
                  </div>
                  
                  {/* Confidence Meter */}
                  <div className="flex flex-col items-center gap-1">
                    <div 
                      className={cn(
                        "w-10 h-10 rounded-full flex items-center justify-center text-xs font-bold",
                        play.confidence >= 80 && "bg-green-500/20 text-green-600",
                        play.confidence >= 60 && play.confidence < 80 && "bg-yellow-500/20 text-yellow-600",
                        play.confidence < 60 && "bg-red-500/20 text-red-600"
                      )}
                    >
                      {play.confidence}%
                    </div>
                    <span className="text-[9px] text-muted-foreground">match</span>
                  </div>
                </div>
              </button>
            ))}
            
            {suggestions.length === 0 && (
              <div className="text-center py-8 text-muted-foreground">
                <Info className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No players available for suggestions</p>
                <p className="text-xs">Add players to your roster to get personalized recommendations</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </TooltipProvider>
  );
}
