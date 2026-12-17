import { useState } from 'react';
import { useDefensiveSchemes } from '@/hooks/useDefensiveSchemes';
import { DefensiveScheme } from '@/types/whiteboard';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Shield, Users, Zap, Target, ChevronDown, ChevronUp } from 'lucide-react';
import { cn } from '@/lib/utils';

interface DefensiveSchemeSelectorProps {
  selectedScheme: DefensiveScheme | null;
  onSchemeSelect: (scheme: DefensiveScheme) => void;
  onApplyToField: (scheme: DefensiveScheme) => void;
}

const COVERAGE_ICONS = {
  man: Users,
  zone: Target,
  hybrid: Zap,
};

const COVERAGE_COLORS = {
  man: 'bg-red-500/20 text-red-300 border-red-500/50',
  zone: 'bg-blue-500/20 text-blue-300 border-blue-500/50',
  hybrid: 'bg-purple-500/20 text-purple-300 border-purple-500/50',
};

export function DefensiveSchemeSelector({
  selectedScheme,
  onSchemeSelect,
  onApplyToField,
}: DefensiveSchemeSelectorProps) {
  const { data: schemes = [], isLoading } = useDefensiveSchemes();
  const [isExpanded, setIsExpanded] = useState(true);

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-4">
          <div className="animate-pulse space-y-2">
            <div className="h-4 bg-muted rounded w-3/4" />
            <div className="h-8 bg-muted rounded" />
          </div>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardHeader className="pb-2">
        <div className="flex items-center justify-between">
          <CardTitle className="text-sm flex items-center gap-2">
            <Shield className="w-4 h-4 text-blue-400" />
            Defensive Schemes
          </CardTitle>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => setIsExpanded(!isExpanded)}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </Button>
        </div>
      </CardHeader>
      
      {isExpanded && (
        <CardContent>
          <ScrollArea className="max-h-[300px]">
            <div className="space-y-2">
              {schemes.map((scheme) => {
                const Icon = COVERAGE_ICONS[scheme.coverageType];
                const isSelected = selectedScheme?.id === scheme.id;
                
                return (
                  <Tooltip key={scheme.id}>
                    <TooltipTrigger asChild>
                      <button
                        onClick={() => onSchemeSelect(scheme)}
                        className={cn(
                          "w-full p-3 rounded-lg border text-left transition-all",
                          isSelected
                            ? "bg-primary/20 border-primary"
                            : "bg-card hover:bg-muted border-border"
                        )}
                      >
                        <div className="flex items-center gap-2 mb-1">
                          <Badge 
                            variant="outline" 
                            className={cn("text-[10px] px-1.5", COVERAGE_COLORS[scheme.coverageType])}
                          >
                            <Icon className="w-3 h-3 mr-1" />
                            {scheme.coverageType.toUpperCase()}
                          </Badge>
                          <span className="font-semibold text-sm">{scheme.shortName}</span>
                        </div>
                        <p className="text-xs text-muted-foreground line-clamp-1">
                          {scheme.name}
                        </p>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent side="left" className="max-w-[250px]">
                      <div className="space-y-2">
                        <p className="font-semibold">{scheme.name}</p>
                        <p className="text-xs">{scheme.description}</p>
                        {scheme.strengths.length > 0 && (
                          <div>
                            <p className="text-xs text-green-400 font-medium">Strengths:</p>
                            <ul className="text-xs text-muted-foreground">
                              {scheme.strengths.slice(0, 2).map((s, i) => (
                                <li key={i}>• {s}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {scheme.weaknesses.length > 0 && (
                          <div>
                            <p className="text-xs text-red-400 font-medium">Weaknesses:</p>
                            <ul className="text-xs text-muted-foreground">
                              {scheme.weaknesses.slice(0, 2).map((w, i) => (
                                <li key={i}>• {w}</li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    </TooltipContent>
                  </Tooltip>
                );
              })}
            </div>
          </ScrollArea>

          {selectedScheme && (
            <div className="mt-3 pt-3 border-t">
              <Button
                size="sm"
                className="w-full gap-2"
                onClick={() => onApplyToField(selectedScheme)}
              >
                <Shield className="w-4 h-4" />
                Apply {selectedScheme.shortName} to Field
              </Button>
            </div>
          )}
        </CardContent>
      )}
    </Card>
  );
}
