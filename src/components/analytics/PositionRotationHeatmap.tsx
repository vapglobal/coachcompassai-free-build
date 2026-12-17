import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger, TooltipProvider } from '@/components/ui/tooltip';
import { usePositionRotation } from '@/hooks/usePositionRotation';
import { OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS } from '@/types';
import { Grid3X3, Printer, Download, Users } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export function PositionRotationHeatmap() {
  const { data, isLoading } = usePositionRotation();

  const handlePrint = () => {
    if (!data) return;
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    printWindow.document.write(generatePrintHTML(data));
    printWindow.document.close();
  };

  const handleExportCSV = () => {
    if (!data) return;
    
    const allPositions = [...OFFENSIVE_POSITIONS, ...DEFENSIVE_POSITIONS];
    const headers = ['Jersey', 'Player', 'Games', ...allPositions];
    const rows = data.players.map(p => [
      p.jerseyNumber,
      p.playerName,
      p.totalGames,
      ...allPositions.map(pos => p.positionCounts[pos] || 0),
    ]);

    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `position-rotation-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV downloaded');
  };

  if (isLoading) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        </CardContent>
      </Card>
    );
  }

  if (!data || data.players.length === 0) {
    return (
      <Card>
        <CardHeader>
          <CardTitle className="text-base flex items-center gap-2">
            <Grid3X3 className="w-4 h-4 text-primary" />
            Position Rotation Heatmap
          </CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <Users className="w-12 h-12 mx-auto mb-2 opacity-30" />
            <p>No lineup data yet</p>
            <p className="text-xs mt-1">Save lineups on Game Day to see rotation patterns</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const getHeatColor = (count: number, max: number): string => {
    if (count === 0) return 'bg-muted/30';
    const intensity = count / max;
    if (intensity >= 0.8) return 'bg-primary text-primary-foreground';
    if (intensity >= 0.6) return 'bg-primary/80 text-primary-foreground';
    if (intensity >= 0.4) return 'bg-primary/60 text-white';
    if (intensity >= 0.2) return 'bg-primary/40';
    return 'bg-primary/20';
  };

  return (
    <TooltipProvider delayDuration={100}>
      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <CardTitle className="text-base flex items-center gap-2">
              <Grid3X3 className="w-4 h-4 text-primary" />
              Position Rotation Heatmap
              <Badge variant="outline" className="text-xs ml-2">
                {data.players.length} players
              </Badge>
            </CardTitle>
            
            <div className="flex gap-1">
              <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5 h-7 text-xs">
                <Printer className="w-3.5 h-3.5" />
                Print
              </Button>
              <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-1.5 h-7 text-xs">
                <Download className="w-3.5 h-3.5" />
                CSV
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto -mx-4 px-4">
            <table className="w-full text-xs border-collapse min-w-[700px]">
              <thead>
                <tr>
                  <th className="text-left py-1.5 px-2 font-semibold sticky left-0 bg-background z-10 border-b">#</th>
                  <th className="text-left py-1.5 px-2 font-semibold sticky left-8 bg-background z-10 border-b">Player</th>
                  <th className="text-center py-1.5 px-1 font-semibold border-b">G</th>
                  
                  {/* Offense header */}
                  <th colSpan={OFFENSIVE_POSITIONS.length} className="text-center py-1 px-1 border-b border-l bg-primary/5">
                    <span className="text-[10px] text-primary uppercase font-bold">Offense</span>
                  </th>
                  
                  {/* Defense header */}
                  <th colSpan={DEFENSIVE_POSITIONS.length} className="text-center py-1 px-1 border-b border-l bg-secondary/5">
                    <span className="text-[10px] text-secondary-foreground uppercase font-bold">Defense</span>
                  </th>
                </tr>
                <tr>
                  <th className="sticky left-0 bg-background z-10"></th>
                  <th className="sticky left-8 bg-background z-10"></th>
                  <th></th>
                  {OFFENSIVE_POSITIONS.map(pos => (
                    <th key={pos} className="text-center py-1 px-0.5 font-bold text-[10px] border-b text-primary">
                      {pos}
                    </th>
                  ))}
                  {DEFENSIVE_POSITIONS.map(pos => (
                    <th key={pos} className="text-center py-1 px-0.5 font-bold text-[10px] border-b text-muted-foreground">
                      {pos}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.players.map((player, idx) => (
                  <tr key={player.playerId} className={cn(idx % 2 === 0 ? 'bg-muted/20' : '')}>
                    <td className="py-1 px-2 font-mono font-bold sticky left-0 bg-inherit z-10">
                      {player.jerseyNumber}
                    </td>
                    <td className="py-1 px-2 font-medium truncate max-w-[100px] sticky left-8 bg-inherit z-10">
                      {player.playerName}
                    </td>
                    <td className="text-center py-1 px-1 font-bold text-primary">
                      {player.totalGames}
                    </td>
                    
                    {/* Offense cells */}
                    {OFFENSIVE_POSITIONS.map(pos => {
                      const count = player.positionCounts[pos] || 0;
                      return (
                        <td key={pos} className="text-center p-0.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className={cn(
                                "w-6 h-6 mx-auto rounded flex items-center justify-center font-bold text-[10px] cursor-default transition-transform hover:scale-110",
                                getHeatColor(count, data.maxCount)
                              )}>
                                {count > 0 ? count : ''}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-medium">{player.playerName} at {pos}</p>
                              <p className="text-xs text-muted-foreground">{count} time{count !== 1 ? 's' : ''}</p>
                            </TooltipContent>
                          </Tooltip>
                        </td>
                      );
                    })}
                    
                    {/* Defense cells */}
                    {DEFENSIVE_POSITIONS.map(pos => {
                      const count = player.positionCounts[pos] || 0;
                      return (
                        <td key={pos} className="text-center p-0.5">
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <div className={cn(
                                "w-6 h-6 mx-auto rounded flex items-center justify-center font-bold text-[10px] cursor-default transition-transform hover:scale-110",
                                getHeatColor(count, data.maxCount)
                              )}>
                                {count > 0 ? count : ''}
                              </div>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p className="font-medium">{player.playerName} at {pos}</p>
                              <p className="text-xs text-muted-foreground">{count} time{count !== 1 ? 's' : ''}</p>
                            </TooltipContent>
                          </Tooltip>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-center gap-3 mt-4 pt-3 border-t text-xs text-muted-foreground">
            <span>Intensity:</span>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-muted/30" />
              <span>0</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-primary/20" />
              <span>Low</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-primary/60" />
              <span>Med</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-4 h-4 rounded bg-primary" />
              <span>High</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </TooltipProvider>
  );
}

function generatePrintHTML(data: { players: any[]; maxCount: number }): string {
  const allPositions = [...OFFENSIVE_POSITIONS, ...DEFENSIVE_POSITIONS];
  
  const getHeatStyle = (count: number, max: number): string => {
    if (count === 0) return 'background: #f5f5f5; color: #ccc;';
    const intensity = count / max;
    if (intensity >= 0.8) return 'background: #2563eb; color: white;';
    if (intensity >= 0.6) return 'background: #3b82f6; color: white;';
    if (intensity >= 0.4) return 'background: #60a5fa; color: white;';
    if (intensity >= 0.2) return 'background: #93c5fd;';
    return 'background: #dbeafe;';
  };

  const rows = data.players.map(p => `
    <tr>
      <td class="jersey">${p.jerseyNumber}</td>
      <td class="name">${p.playerName}</td>
      <td class="games">${p.totalGames}</td>
      ${allPositions.map(pos => {
        const count = p.positionCounts[pos] || 0;
        return `<td class="heat" style="${getHeatStyle(count, data.maxCount)}">${count || ''}</td>`;
      }).join('')}
    </tr>
  `).join('');

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Position Rotation Heatmap</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { font-family: -apple-system, sans-serif; padding: 15px; font-size: 10px; }
        .header { text-align: center; margin-bottom: 15px; }
        .header h1 { font-size: 18px; }
        .header .date { color: #666; font-size: 11px; }
        table { width: 100%; border-collapse: collapse; }
        th, td { border: 1px solid #ddd; padding: 4px 3px; text-align: center; }
        th { background: #f5f5f5; font-size: 9px; }
        .jersey { font-weight: bold; width: 25px; }
        .name { text-align: left; white-space: nowrap; }
        .games { font-weight: bold; color: #2563eb; }
        .heat { width: 22px; font-weight: bold; font-size: 9px; }
        .section-header { background: #1a1a1a !important; color: white !important; font-size: 8px; }
        .print-btn { display: block; margin: 15px auto; padding: 10px 25px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; }
        @media print { .print-btn { display: none; } }
        @page { size: letter landscape; margin: 0.4in; }
      </style>
    </head>
    <body>
      <button class="print-btn" onclick="window.print()">🖨️ Print Heatmap</button>
      <div class="header">
        <h1>📊 Position Rotation Heatmap</h1>
        <div class="date">${new Date().toLocaleDateString()}</div>
      </div>
      <table>
        <tr>
          <th>#</th>
          <th>Player</th>
          <th>G</th>
          <th colspan="${OFFENSIVE_POSITIONS.length}" class="section-header">OFFENSE</th>
          <th colspan="${DEFENSIVE_POSITIONS.length}" class="section-header">DEFENSE</th>
        </tr>
        <tr>
          <th></th>
          <th></th>
          <th></th>
          ${OFFENSIVE_POSITIONS.map(p => `<th>${p}</th>`).join('')}
          ${DEFENSIVE_POSITIONS.map(p => `<th>${p}</th>`).join('')}
        </tr>
        ${rows}
      </table>
    </body>
    </html>
  `;
}
