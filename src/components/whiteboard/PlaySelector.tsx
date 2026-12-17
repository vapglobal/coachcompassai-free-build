import { Play, Formation, PlayType } from '@/types/playbook';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ScrollArea } from '@/components/ui/scroll-area';
import { BookOpen, Layout } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PlaySelectorProps {
  plays: Play[];
  formations: Formation[];
  playType: PlayType;
  selectedPlayId?: string;
  selectedFormationId?: string;
  onPlaySelect: (play: Play) => void;
  onFormationSelect: (formation: Formation) => void;
}

export function PlaySelector({
  plays,
  formations,
  playType,
  selectedPlayId,
  selectedFormationId,
  onPlaySelect,
  onFormationSelect,
}: PlaySelectorProps) {
  const filteredPlays = plays.filter(p => p.play_type === playType);
  const filteredFormations = formations.filter(f => f.play_type === playType);

  const getCategoryColor = (category: string) => {
    switch (category) {
      case 'passing': return 'bg-blue-500/20 text-blue-400';
      case 'running': return 'bg-green-500/20 text-green-400';
      case 'trick': return 'bg-purple-500/20 text-purple-400';
      case 'goal_line': return 'bg-yellow-500/20 text-yellow-400';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <Card className="h-full">
      <CardHeader className="pb-2">
        <CardTitle className="text-lg flex items-center gap-2">
          <BookOpen className="w-5 h-5" />
          Playbook
        </CardTitle>
      </CardHeader>
      <CardContent className="p-0">
        <Tabs defaultValue="plays" className="w-full">
          <TabsList className="w-full rounded-none border-b">
            <TabsTrigger value="plays" className="flex-1">Plays</TabsTrigger>
            <TabsTrigger value="formations" className="flex-1">Formations</TabsTrigger>
          </TabsList>

          <TabsContent value="plays" className="m-0">
            <ScrollArea className="h-[300px]">
              <div className="p-2 space-y-1">
                {filteredPlays.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground text-sm">
                    No {playType} plays available
                  </p>
                ) : (
                  filteredPlays.map((play) => (
                    <button
                      key={play.id}
                      onClick={() => onPlaySelect(play)}
                      className={cn(
                        "w-full p-3 rounded-lg text-left transition-colors",
                        selectedPlayId === play.id
                          ? "bg-primary/20 border border-primary"
                          : "hover:bg-muted border border-transparent"
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium">{play.name}</span>
                        <Badge variant="secondary" className={getCategoryColor(play.category)}>
                          {play.category}
                        </Badge>
                      </div>
                      {play.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {play.description}
                        </p>
                      )}
                      {play.is_preset && (
                        <Badge variant="outline" className="mt-1 text-xs">
                          Preset
                        </Badge>
                      )}
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>

          <TabsContent value="formations" className="m-0">
            <ScrollArea className="h-[300px]">
              <div className="p-2 space-y-1">
                {filteredFormations.length === 0 ? (
                  <p className="text-center py-8 text-muted-foreground text-sm">
                    No {playType} formations available
                  </p>
                ) : (
                  filteredFormations.map((formation) => (
                    <button
                      key={formation.id}
                      onClick={() => onFormationSelect(formation)}
                      className={cn(
                        "w-full p-3 rounded-lg text-left transition-colors",
                        selectedFormationId === formation.id
                          ? "bg-primary/20 border border-primary"
                          : "hover:bg-muted border border-transparent"
                      )}
                    >
                      <div className="flex items-center gap-2">
                        <Layout className="w-4 h-4 text-muted-foreground" />
                        <span className="font-medium">{formation.name}</span>
                      </div>
                      {formation.description && (
                        <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                          {formation.description}
                        </p>
                      )}
                      {formation.is_preset && (
                        <Badge variant="outline" className="mt-1 text-xs">
                          Preset
                        </Badge>
                      )}
                    </button>
                  ))
                )}
              </div>
            </ScrollArea>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
