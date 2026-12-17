import { useTeams, useCurrentTeam } from '@/hooks/useTeams';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import { Users } from 'lucide-react';

interface TeamSwitcherProps {
  compact?: boolean;
  className?: string;
  showLabel?: boolean;
}

export function TeamSwitcher({ compact = false, className, showLabel = false }: TeamSwitcherProps) {
  const { activeTeams, isLoading } = useTeams();
  const { currentTeam, setCurrentTeam } = useCurrentTeam();

  if (isLoading || activeTeams.length === 0) {
    return null;
  }

  // If user doesn't have multi-team access, or only one team exists, show single badge
  // Anyone on two or more teams can switch between them ("My teams"); one team shows a plain badge.
  if (activeTeams.length === 1) {
    if (!compact) {
      return (
        <Badge 
          variant="outline" 
          className={cn("gap-1.5 py-1 px-2.5", className)}
          style={{ 
            borderColor: currentTeam?.primary_color,
            color: currentTeam?.primary_color,
            backgroundColor: `${currentTeam?.primary_color}15`,
          }}
        >
          {currentTeam?.logo_url ? (
            <img src={currentTeam.logo_url} alt={`${currentTeam.name} team logo`} className="w-4 h-4 object-contain" />
          ) : (
            <Users className="w-3 h-3" />
          )}
          {currentTeam?.short_name}
        </Badge>
      );
    }
    return null;
  }

  return (
    <div className={cn("flex items-center gap-2", className)}>
      {showLabel && <span className="text-xs text-muted-foreground hidden sm:inline">Team:</span>}
      <Select value={currentTeam?.id || ''} onValueChange={setCurrentTeam}>
        <SelectTrigger 
          className={cn(
            compact ? "h-8 w-auto gap-1.5 text-xs px-2.5 font-medium" : "w-[220px]",
            "transition-all duration-200 border-border bg-background"
          )}
        >
          <SelectValue>
            {currentTeam && (
              <span className="flex items-center gap-2">
                {currentTeam.logo_url ? (
                  <img src={currentTeam.logo_url} alt={`${currentTeam.name} team logo`} className="w-4 h-4 object-contain" />
                ) : (
                  <Users className="w-3 h-3" />
                )}
                <span className="font-medium">{compact ? currentTeam.short_name : currentTeam.name}</span>
              </span>
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent className="bg-background border-border">
          {activeTeams.map(team => (
            <SelectItem 
              key={team.id} 
              value={team.id} 
              className="cursor-pointer"
            >
              <span className="flex items-center gap-3">
                {team.logo_url ? (
                  <img src={team.logo_url} alt={`${team.name} team logo`} className="w-5 h-5 object-contain" />
                ) : (
                  <span 
                    className="w-4 h-4 rounded-full ring-2 ring-offset-1"
                    style={{ 
                      backgroundColor: team.primary_color,
                      borderColor: team.secondary_color,
                    }}
                  />
                )}
                <div className="flex flex-col">
                  <span className="font-medium">{team.name}</span>
                  <span className="text-xs text-muted-foreground">
                    {team.grade_level || team.sport} • {team.short_name}
                  </span>
                </div>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}