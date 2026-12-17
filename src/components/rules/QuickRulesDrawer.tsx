import { useState } from 'react';
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { 
  BookOpen, 
  Search, 
  Shield, 
  Users, 
  Trophy, 
  Clock, 
  AlertTriangle,
  ChevronRight,
  Timer,
  FileText
} from 'lucide-react';
import {
  QUICK_FACTS,
  DEFINITIONS,
  OFFENSE_RULES,
  DEFENSE_RULES,
  GAME_FLOW,
  SCORING_RULES,
  DEFENSIVE_PENALTIES,
  OFFENSIVE_PENALTIES,
  FIELD_FACTS,
  searchRules,
  searchPenalties,
  type RuleSection,
  type Penalty,
} from '@/data/rulesReference';
import { useContentVisibility } from '@/hooks/useContentVisibility';
import { MARIN_HEAT_SLUG } from '@/lib/contentVisibility/registry';

const iconMap: Record<string, React.ReactNode> = {
  BookOpen: <BookOpen className="h-4 w-4" />,
  Shield: <Shield className="h-4 w-4" />,
  Users: <Users className="h-4 w-4" />,
  Trophy: <Trophy className="h-4 w-4" />,
  Clock: <Clock className="h-4 w-4" />,
};

interface QuickRulesDrawerProps {
  trigger?: React.ReactNode;
}

export function QuickRulesDrawer({ trigger }: QuickRulesDrawerProps) {
  const { isVisible } = useContentVisibility();
  const shown = isVisible('league_rules', MARIN_HEAT_SLUG);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('quick');

  const searchResults = searchQuery.length > 1 ? searchRules(searchQuery) : [];
  const penaltyResults = searchQuery.length > 1 ? searchPenalties(searchQuery) : [];

  const renderSection = (section: RuleSection) => (
    <div key={section.id} className="space-y-2">
      <h4 className="font-semibold text-primary flex items-center gap-2">
        {iconMap[section.icon]}
        {section.title}
      </h4>
      <div className="space-y-2">
        {section.items.map(item => (
          <div key={item.id} className="bg-muted/50 rounded-lg p-3">
            <p className="font-medium text-sm">{item.term}</p>
            <p className="text-xs text-muted-foreground mt-1">{item.definition}</p>
          </div>
        ))}
      </div>
    </div>
  );

  const renderPenalty = (penalty: Penalty) => (
    <div 
      key={penalty.id} 
      className={`flex items-center justify-between p-3 rounded-lg ${
        penalty.team === 'defense' ? 'bg-blue-500/10' : 'bg-destructive/10'
      }`}
    >
      <div className="flex-1">
        <p className="font-medium text-sm">{penalty.name}</p>
        {penalty.additionalEffect && (
          <p className="text-xs text-muted-foreground">{penalty.additionalEffect}</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        {penalty.isSpotFoul && (
          <Badge variant="outline" className="text-xs">Spot</Badge>
        )}
        <Badge variant={penalty.team === 'defense' ? 'default' : 'destructive'}>
          {penalty.team === 'defense' ? '+' : '-'}{penalty.yards}
        </Badge>
      </div>
    </div>
  );

  // An admin hid the Marin Heat rulebook: its quick reference goes with it.
  if (!shown) return null;

  return (
    <Sheet>
      <SheetTrigger asChild>
        {trigger || (
          <Button variant="outline" size="sm" className="gap-2">
            <BookOpen className="h-4 w-4" />
            Rules
          </Button>
        )}
      </SheetTrigger>
      <SheetContent side="right" className="w-[400px] sm:w-[540px] p-0">
        <SheetHeader className="p-4 pb-0">
          <SheetTitle className="flex items-center gap-2">
            <BookOpen className="h-5 w-5 text-primary" />
            Quick Rules Reference
          </SheetTitle>
        </SheetHeader>

        {/* Search */}
        <div className="p-4 border-b">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search rules, penalties..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
        </div>

        {/* Search Results */}
        {searchQuery.length > 1 && (
          <div className="p-4 border-b bg-muted/30">
            <p className="text-sm font-medium mb-2">
              Found {searchResults.length + penaltyResults.length} results
            </p>
            <ScrollArea className="h-[200px]">
              <div className="space-y-2">
                {searchResults.map(item => (
                  <div key={item.id} className="bg-background rounded-lg p-3">
                    <p className="font-medium text-sm">{item.term}</p>
                    <p className="text-xs text-muted-foreground">{item.definition}</p>
                  </div>
                ))}
                {penaltyResults.map(renderPenalty)}
              </div>
            </ScrollArea>
          </div>
        )}

        {/* Tabs */}
        <Tabs value={activeTab} onValueChange={setActiveTab} className="flex-1">
          <TabsList className="w-full grid grid-cols-4 m-4 mb-0" style={{ width: 'calc(100% - 2rem)' }}>
            <TabsTrigger value="quick" className="text-xs">Quick</TabsTrigger>
            <TabsTrigger value="rules" className="text-xs">Rules</TabsTrigger>
            <TabsTrigger value="penalties" className="text-xs">Penalties</TabsTrigger>
            <TabsTrigger value="field" className="text-xs">Field</TabsTrigger>
          </TabsList>

          <ScrollArea className="h-[calc(100vh-280px)]">
            {/* Quick Facts Tab */}
            <TabsContent value="quick" className="p-4 space-y-4 mt-0">
              <div className="grid gap-2">
                {QUICK_FACTS.map(fact => (
                  <div 
                    key={fact.id} 
                    className="flex items-center gap-3 bg-muted/50 rounded-lg p-3"
                  >
                    <div className="p-2 rounded-full bg-primary/10">
                      <Timer className="h-4 w-4 text-primary" />
                    </div>
                    <div>
                      <Badge variant="outline" className="text-xs mb-1">{fact.category}</Badge>
                      <p className="text-sm font-medium">{fact.fact}</p>
                    </div>
                  </div>
                ))}
              </div>

              <a 
                href="/docs/MARIN_HEAT_GIRLS_ON_FIRE_RULEBOOK.pdf" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg hover:bg-primary/20 transition-colors"
              >
                <FileText className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <p className="font-medium text-sm">League rulebook (PDF)</p>
                  <p className="text-xs text-muted-foreground">Marin Heat Girls On Fire 5v5 official rules</p>
                </div>
                <ChevronRight className="h-4 w-4" />
              </a>
              <a 
                href="https://nflflag.com/rules" 
                target="_blank" 
                rel="noopener noreferrer"
                className="flex items-center gap-2 p-3 bg-primary/10 rounded-lg hover:bg-primary/20 transition-colors"
              >
                <FileText className="h-5 w-5 text-primary" />
                <div className="flex-1">
                  <p className="font-medium text-sm">NFL FLAG rules (reference)</p>
                  <p className="text-xs text-muted-foreground">Source: nflflag.com</p>
                </div>
                <ChevronRight className="h-4 w-4" />
              </a>
            </TabsContent>

            {/* Rules Tab */}
            <TabsContent value="rules" className="p-4 space-y-6 mt-0">
              {renderSection(DEFINITIONS)}
              {renderSection(OFFENSE_RULES)}
              {renderSection(DEFENSE_RULES)}
              {renderSection(GAME_FLOW)}
              {renderSection(SCORING_RULES)}
            </TabsContent>

            {/* Penalties Tab */}
            <TabsContent value="penalties" className="p-4 space-y-4 mt-0">
              <div>
                <h4 className="font-semibold text-blue-500 flex items-center gap-2 mb-3">
                  <Shield className="h-4 w-4" />
                  Defensive Penalties
                </h4>
                <div className="space-y-2">
                  {DEFENSIVE_PENALTIES.map(renderPenalty)}
                </div>
              </div>

              <div>
                <h4 className="font-semibold text-destructive flex items-center gap-2 mb-3">
                  <AlertTriangle className="h-4 w-4" />
                  Offensive Penalties
                </h4>
                <div className="space-y-2">
                  {OFFENSIVE_PENALTIES.map(renderPenalty)}
                </div>
              </div>
            </TabsContent>

            {/* Field Tab */}
            <TabsContent value="field" className="p-4 space-y-4 mt-0">
              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h4 className="font-semibold">Field Dimensions</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Width:</span>
                    <span className="font-medium">{FIELD_FACTS.fieldWidth} yards</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Total Length:</span>
                    <span className="font-medium">{FIELD_FACTS.fieldLength} yards</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">End Zones:</span>
                    <span className="font-medium">{FIELD_FACTS.endZoneDepth} yards each</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Playing Field:</span>
                    <span className="font-medium">{FIELD_FACTS.playingField} yards</span>
                  </div>
                </div>
              </div>

              <div className="bg-destructive/10 rounded-lg p-4 space-y-3">
                <h4 className="font-semibold flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 text-destructive" />
                  No-Run Zone
                </h4>
                <p className="text-sm text-muted-foreground">
                  {FIELD_FACTS.noRunZone} yards before each end zone. All plays must be passes in this zone.
                </p>
              </div>

              <div className="bg-primary/10 rounded-lg p-4 space-y-3">
                <h4 className="font-semibold flex items-center gap-2">
                  <Shield className="h-4 w-4 text-primary" />
                  Rush Line
                </h4>
                <p className="text-sm text-muted-foreground">
                  {FIELD_FACTS.rushLine} yards from LOS. Blitzer must start behind this line and raise hand to declare.
                </p>
              </div>

              <div className="bg-muted/50 rounded-lg p-4 space-y-3">
                <h4 className="font-semibold">Game Settings</h4>
                <div className="grid grid-cols-2 gap-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Half Length:</span>
                    <span className="font-medium">{FIELD_FACTS.halfLength} min</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Play Clock:</span>
                    <span className="font-medium">{FIELD_FACTS.playClock} sec</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Pass Clock:</span>
                    <span className="font-medium">{FIELD_FACTS.passClock} sec</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted-foreground">Timeouts/Half:</span>
                    <span className="font-medium">{FIELD_FACTS.timeoutsPerHalf}</span>
                  </div>
                </div>
              </div>
            </TabsContent>
          </ScrollArea>
        </Tabs>
      </SheetContent>
    </Sheet>
  );
}
