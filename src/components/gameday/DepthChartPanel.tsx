import { PlayerWithAttributes, Position, OFFENSIVE_POSITIONS, DEFENSIVE_POSITIONS, POSITION_LABELS, POSITION_LABELS_SIMPLE } from '@/types';
import { calculatePlayerPositionFit, SkillKey } from '@/types/lineupConfig';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Swords, Shield, Users, Printer, Download, FileText, Zap, Trophy, LayoutGrid, Map } from 'lucide-react';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';
import { useState } from 'react';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { useSimplePositionLabels } from '@/hooks/useSimplePositionLabels';

interface DepthChartPanelProps {
  players: PlayerWithAttributes[];
  title?: string;
}

interface DepthSlot {
  position: Position;
  first: PlayerWithAttributes | null;
  second: PlayerWithAttributes | null;
  third: PlayerWithAttributes | null;
  fourth?: PlayerWithAttributes | null;
  fifth?: PlayerWithAttributes | null;
  fitScores?: number[];
}

export function DepthChartPanel({ players, title = "Depth Chart" }: DepthChartPanelProps) {
  const [depthLevels, setDepthLevels] = useState<number>(3);
  const [displayMode, setDisplayMode] = useState<'filled' | 'blank'>('filled');
  const [gameCount, setGameCount] = useState<number>(1);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'formation'>('grid');
  const [printOrientation, setPrintOrientation] = useState<'portrait' | 'landscape'>('portrait');
  const { useSimple, toggleSimple } = useSimplePositionLabels();
  const labels = useSimple ? POSITION_LABELS_SIMPLE : POSITION_LABELS;

  const offenseDepth = buildDepthChart(players, OFFENSIVE_POSITIONS, 'offense');
  const defenseDepth = buildDepthChart(players, DEFENSIVE_POSITIONS, 'defense');
  const isBlank = displayMode === 'blank';

  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;
    const html = generateDepthChartHTML(offenseDepth, defenseDepth, title, depthLevels, displayMode, players, gameCount, printOrientation);
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const handleExportCSV = () => {
    const headers = ['Game', 'Side', 'Position'];
    for (let i = 1; i <= depthLevels; i++) headers.push(`${i} String`);
    const rows = [headers];
    
    const addRows = (slots: DepthSlot[], side: string, game: number) => {
      slots.forEach(slot => {
        const row = [`Game ${game}`, side, slot.position];
        const depths = [slot.first, slot.second, slot.third, slot.fourth, slot.fifth];
        for (let i = 0; i < depthLevels; i++) {
          const p = depths[i];
          row.push(p ? `#${p.jersey_number} ${p.name} ${p.last_name || ''}`.trim() : '');
        }
        rows.push(row);
      });
    };
    
    for (let g = 1; g <= gameCount; g++) {
      addRows(offenseDepth, 'Offense', g);
      addRows(defenseDepth, 'Defense', g);
    }

    const csv = rows.map(r => r.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `depth-chart-${gameCount}games-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('CSV downloaded');
  };

  const gameLabels = gameCount === 1 
    ? [''] 
    : gameCount === 2 
      ? ['Game 1', 'Game 2'] 
      : ['Game 1', 'Game 2', 'Game 3'];

  return (
    <Card className="print:shadow-none print:border-2">
      <CardHeader className="pb-2 print:pb-1">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <CardTitle className="text-base flex items-center gap-2">
            <Users className="w-4 h-4 text-primary" />
            {title}
            <Badge variant="outline" className="text-xs ml-2">
              {players.length} players
            </Badge>
            {gameCount > 1 && (
              <Badge className="text-xs gap-1">
                <Trophy className="w-3 h-3" />
                Tournament ({gameCount} Games)
              </Badge>
            )}
          </CardTitle>
          
          <div className="flex items-center gap-1.5 print:hidden flex-wrap">
            {/* Game count selector */}
            <Select value={String(gameCount)} onValueChange={v => setGameCount(Number(v))}>
              <SelectTrigger className="h-7 w-[100px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="1">1 Game</SelectItem>
                <SelectItem value="2">2 Games</SelectItem>
                <SelectItem value="3">3 Games</SelectItem>
              </SelectContent>
            </Select>
            <Select value={String(depthLevels)} onValueChange={v => setDepthLevels(Number(v))}>
              <SelectTrigger className="h-7 w-[80px] text-xs">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {[1,2,3,4,5].map(n => (
                  <SelectItem key={n} value={String(n)}>{n} Deep</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              variant={isBlank ? "default" : "outline"}
              size="sm"
              onClick={() => setDisplayMode(isBlank ? 'filled' : 'blank')}
              className="h-7 text-xs gap-1"
            >
              {isBlank ? 'Blank' : 'Filled'}
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDisplayMode('filled')}
              className="h-7 text-xs gap-1"
            >
              <Zap className="w-3 h-3" />
              Auto
            </Button>
            <Button variant="outline" size="sm" onClick={handlePrint} className="gap-1.5 h-7 text-xs">
              <Printer className="w-3.5 h-3.5" />
              Print
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportCSV} className="gap-1.5 h-7 text-xs">
              <Download className="w-3.5 h-3.5" />
              CSV
            </Button>
            <Button
              variant={useSimple ? "default" : "outline"}
              size="sm"
              onClick={toggleSimple}
              className="gap-1.5 h-7 text-xs"
            >
              {useSimple ? 'Simple Labels' : 'Coach Labels'}
            </Button>
            <Button
              variant={layoutMode === 'formation' ? "default" : "outline"}
              size="sm"
              onClick={() => setLayoutMode(layoutMode === 'grid' ? 'formation' : 'grid')}
              className="gap-1.5 h-7 text-xs"
            >
              {layoutMode === 'formation' ? <Map className="w-3 h-3" /> : <LayoutGrid className="w-3 h-3" />}
              {layoutMode === 'formation' ? 'Formation' : 'Grid'}
            </Button>
            <Button
              variant={printOrientation === 'portrait' ? "default" : "outline"}
              size="sm"
              onClick={() => setPrintOrientation(printOrientation === 'portrait' ? 'landscape' : 'portrait')}
              className="gap-1.5 h-7 text-xs"
            >
              <FileText className="w-3 h-3" />
              {printOrientation === 'portrait' ? 'Portrait' : 'Landscape'}
            </Button>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6 print:space-y-3">
        {gameLabels.map((gameLabel, gameIndex) => (
          <div key={gameIndex} className={cn(
            gameCount > 1 && "border-2 border-primary/20 rounded-xl p-3 print:p-2 print:border-black"
          )}>
            {gameLabel && (
              <div className="flex items-center gap-2 mb-3 pb-2 border-b border-border print:mb-2 print:pb-1">
                <Badge variant={gameIndex === 0 ? "default" : gameIndex === 1 ? "secondary" : "outline"} className="text-sm font-black px-3 py-1">
                  {gameLabel}
                </Badge>
                <span className="text-xs text-muted-foreground">
                  {isBlank ? 'Write in assignments' : `Auto-generated • ${depthLevels} deep`}
                </span>
              </div>
            )}

            {/* Offense */}
            <div className="mb-3">
              <div className="flex items-center gap-1.5 mb-2 print:mb-1">
                <Swords className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-bold text-primary uppercase tracking-wider">Offense</span>
              </div>
              {layoutMode === 'formation' ? (
                <FormationLayout 
                  slots={offenseDepth} 
                  side="offense" 
                  depthLevels={depthLevels} 
                  labels={labels} 
                  isBlank={isBlank} 
                  compact={gameCount > 1} 
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 print:gap-[3px] print:grid-cols-5">
                  {offenseDepth.map(slot => (
                    <PositionDepthCard key={slot.position} slot={slot} depthLevels={depthLevels} positionLabel={labels[slot.position]} isBlank={isBlank} compact={gameCount > 1} />
                  ))}
                </div>
              )}
            </div>

            {/* Defense */}
            <div>
              <div className="flex items-center gap-1.5 mb-2 print:mb-1">
                <Shield className="w-3.5 h-3.5 text-primary" />
                <span className="text-xs font-bold text-primary uppercase tracking-wider">Defense</span>
              </div>
              {layoutMode === 'formation' ? (
                <FormationLayout 
                  slots={defenseDepth} 
                  side="defense" 
                  depthLevels={depthLevels} 
                  labels={labels} 
                  isBlank={isBlank} 
                  compact={gameCount > 1} 
                />
              ) : (
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-1.5 print:gap-[3px] print:grid-cols-5">
                  {defenseDepth.map(slot => (
                    <PositionDepthCard key={slot.position} slot={slot} depthLevels={depthLevels} positionLabel={labels[slot.position]} isBlank={isBlank} compact={gameCount > 1} />
                  ))}
                </div>
              )}
            </div>
          </div>
        ))}

        {/* Legend */}
        <div className="flex items-center gap-4 text-xs text-muted-foreground pt-2 border-t print:hidden">
          {[1,2,3].map(d => (
            <div key={d} className="flex items-center gap-1.5">
              <span className={cn(
                "w-5 h-5 rounded flex items-center justify-center text-[9px] font-black",
                d === 1 ? "bg-foreground text-background" :
                d === 2 ? "bg-muted-foreground/30 text-foreground" :
                "bg-muted text-muted-foreground"
              )}>{d}</span>
              {d === 1 ? 'Starter' : d === 2 ? 'Backup' : 'Reserve'}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

function PositionDepthCard({ slot, depthLevels, positionLabel, isBlank = false, compact = false }: { slot: DepthSlot; depthLevels: number; positionLabel?: string; isBlank?: boolean; compact?: boolean }) {
  const depths = [slot.first, slot.second, slot.third, slot.fourth, slot.fifth];
  const fitScores = slot.fitScores || [];
  
  return (
    <div className="border-2 border-foreground/20 rounded-lg overflow-hidden print:border-black print:border-[1.5px] print:rounded-none print:break-inside-avoid">
      {/* Position Header */}
      <div className="bg-foreground text-background text-center py-1.5 px-1 print:py-1">
        <div className={cn(
          "font-black uppercase tracking-wide",
          compact ? "text-[10px]" : "text-xs"
        )}>{positionLabel || slot.position}</div>
      </div>
      {/* Depth Rows - names on top */}
      <div className="divide-y divide-border print:divide-gray-300">
        {Array.from({ length: depthLevels }).map((_, i) => {
          const player = depths[i] || null;
          const fitScore = fitScores[i];
          const depth = i + 1;
          return (
            <div key={i} className={cn(
              "px-1.5 print:px-1",
              compact ? "py-1" : "py-1.5",
              depth === 1 && "bg-primary/5",
              depth % 2 === 0 && "bg-muted/30 print:bg-gray-50"
            )}>
              {player && !isBlank ? (
                <div className="flex flex-col">
                  {/* Name on top, big and bold */}
                  <div className={cn(
                    "truncate leading-tight print:text-black",
                    depth === 1 
                      ? "text-sm font-black print:text-[11px]" 
                      : depth === 2
                        ? "text-xs font-extrabold text-muted-foreground print:text-gray-600 print:text-[10px]"
                        : "text-xs font-bold text-muted-foreground print:text-gray-400 print:text-[9px]"
                  )}>
                    {player.name}
                  </div>
                  {/* Jersey + depth badge below */}
                  <div className="flex items-center gap-1 mt-0.5">
                    <span className={cn(
                      "w-4 h-4 rounded flex items-center justify-center text-[8px] font-black shrink-0",
                      "print:w-3 print:h-3 print:text-[7px]",
                      depth === 1 ? "bg-foreground text-background print:bg-black print:text-white" :
                      depth === 2 ? "bg-muted-foreground/20 text-foreground" :
                      "bg-muted text-muted-foreground print:bg-gray-200"
                    )}>
                      {depth}
                    </span>
                    <span className="font-mono font-black text-primary print:text-black text-[10px] print:text-[9px]">#{player.jersey_number}</span>
                    {depth <= 2 && fitScore !== undefined && (
                      <span className={cn(
                        "text-[8px] font-bold px-1 rounded shrink-0 ml-auto",
                        fitScore >= 80 ? "bg-green-500/20 text-green-700 dark:text-green-400" :
                        fitScore >= 60 ? "bg-yellow-500/20 text-yellow-700 dark:text-yellow-400" :
                        "bg-red-500/20 text-red-700 dark:text-red-400"
                      )}>
                        {fitScore}%
                      </span>
                    )}
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-1">
                  <span className={cn(
                    "w-4 h-4 rounded flex items-center justify-center text-[8px] font-black shrink-0",
                    depth === 1 ? "bg-foreground text-background" : "bg-muted text-muted-foreground"
                  )}>{depth}</span>
                  <div className="flex-1 border-b border-dashed border-muted-foreground/40 h-4 print:h-3" />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

// Formation-shaped layout for offense and defense
function FormationLayout({ slots, side, depthLevels, labels, isBlank, compact }: {
  slots: DepthSlot[];
  side: 'offense' | 'defense';
  depthLevels: number;
  labels: Record<Position, string>;
  isBlank: boolean;
  compact: boolean;
}) {
  // Map positions to grid areas for formation shape
  // Offense: X (wide left), Center (center line), QB (behind center), RB (behind QB), Y (wide right)
  // Defense: CB1 (wide left), Mike (center), Will (near center), CB2 (wide right), FS (deep center)
  
  const getSlot = (pos: Position) => slots.find(s => s.position === pos);

  if (side === 'offense') {
    return (
      <div className="relative bg-primary/5 rounded-xl p-3 border border-primary/10">
        {/* Line of scrimmage hint */}
        <div className="absolute top-0 left-0 right-0 h-0.5 bg-primary/20 rounded-t-xl" />
        
        {/* Row 1: Line - X, Center, Y */}
        <div className="grid grid-cols-5 gap-1.5 mb-2">
          <div className="col-start-1">
            <PositionDepthCard slot={getSlot('X')!} depthLevels={depthLevels} positionLabel={labels['X']} isBlank={isBlank} compact={compact} />
          </div>
          <div className="col-start-3">
            <PositionDepthCard slot={getSlot('Center')!} depthLevels={depthLevels} positionLabel={labels['Center']} isBlank={isBlank} compact={compact} />
          </div>
          <div className="col-start-5">
            <PositionDepthCard slot={getSlot('Y')!} depthLevels={depthLevels} positionLabel={labels['Y']} isBlank={isBlank} compact={compact} />
          </div>
        </div>
        {/* Row 2: QB behind center */}
        <div className="grid grid-cols-5 gap-1.5 mb-2">
          <div className="col-start-3">
            <PositionDepthCard slot={getSlot('QB')!} depthLevels={depthLevels} positionLabel={labels['QB']} isBlank={isBlank} compact={compact} />
          </div>
        </div>
        {/* Row 3: RB deep */}
        <div className="grid grid-cols-5 gap-1.5">
          <div className="col-start-3">
            <PositionDepthCard slot={getSlot('RB')!} depthLevels={depthLevels} positionLabel={labels['RB']} isBlank={isBlank} compact={compact} />
          </div>
        </div>
      </div>
    );
  }

  // Defense
  return (
    <div className="relative bg-primary/5 rounded-xl p-3 border border-primary/10">
      {/* Row 1: Corners wide, linebackers inside */}
      <div className="grid grid-cols-5 gap-1.5 mb-2">
        <div className="col-start-1">
          <PositionDepthCard slot={getSlot('CB1')!} depthLevels={depthLevels} positionLabel={labels['CB1']} isBlank={isBlank} compact={compact} />
        </div>
        <div className="col-start-2">
          <PositionDepthCard slot={getSlot('Will')!} depthLevels={depthLevels} positionLabel={labels['Will']} isBlank={isBlank} compact={compact} />
        </div>
        <div className="col-start-4">
          <PositionDepthCard slot={getSlot('Mike')!} depthLevels={depthLevels} positionLabel={labels['Mike']} isBlank={isBlank} compact={compact} />
        </div>
        <div className="col-start-5">
          <PositionDepthCard slot={getSlot('CB2')!} depthLevels={depthLevels} positionLabel={labels['CB2']} isBlank={isBlank} compact={compact} />
        </div>
      </div>
      {/* Row 2: Safety deep center */}
      <div className="grid grid-cols-5 gap-1.5">
        <div className="col-start-3">
          <PositionDepthCard slot={getSlot('FS')!} depthLevels={depthLevels} positionLabel={labels['FS']} isBlank={isBlank} compact={compact} />
        </div>
      </div>
    </div>
  );
}

function generateDepthChartHTML(
  offense: DepthSlot[], 
  defense: DepthSlot[], 
  title: string, 
  depthLevels: number,
  mode: 'filled' | 'blank',
  allPlayers: PlayerWithAttributes[],
  gameCount: number = 1,
  orientation: 'portrait' | 'landscape' = 'portrait'
): string {
  const date = new Date().toLocaleDateString();
  const isBlank = mode === 'blank';

  const renderSlot = (slot: DepthSlot) => {
    const depths = [slot.first, slot.second, slot.third, slot.fourth, slot.fifth];
    return `
      <div class="position-card">
        <div class="position-header">${slot.position}</div>
        <div class="depth-rows">
          ${Array.from({ length: depthLevels }).map((_, i) => {
            const player = isBlank ? null : depths[i];
            const d = i + 1;
            const fontWeight = d === 1 ? '900' : d === 2 ? '800' : '700';
            const color = d === 1 ? '#000' : d === 2 ? '#444' : '#777';
            return `
              <div class="depth-row depth-${d} ${d % 2 === 0 ? 'even-row' : ''}">
                ${player 
                  ? `<div class="player-cell">
                      <div class="player-name" style="font-weight:${fontWeight};color:${color}">${player.name}</div>
                      <div class="player-meta"><span class="depth-num dn-${d}">${d}</span><span class="jersey">#${player.jersey_number}</span></div>
                    </div>`
                  : `<div class="player-cell"><span class="depth-num dn-${d}">${d}</span><span class="blank-line"></span></div>`
                }
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  };

  const rosterSidebar = isBlank ? `
    <div class="roster-sidebar">
      <div class="roster-title">ROSTER</div>
      <table class="roster-table">
        <tr><th>#</th><th>Name</th><th>Gr</th><th>Age</th></tr>
        ${allPlayers.sort((a,b) => a.jersey_number - b.jersey_number).map(p => `
          <tr>
            <td class="roster-jersey">${p.jersey_number}</td>
            <td class="roster-name">${p.name} ${p.last_name || ''}</td>
            <td>${p.grade || ''}</td>
            <td>${p.calculated_age || ''}</td>
          </tr>
        `).join('')}
      </table>
    </div>
  ` : '';

  return `
<!DOCTYPE html>
<html>
<head>
  <title>${title} - ${date}</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; padding: 10px; font-size: 10px; }
    .page { display: flex; gap: 10px; }
    .main { flex: 1; }
    .header { text-align: center; margin-bottom: 10px; padding-bottom: 6px; border-bottom: 3px solid #000; }
    .header h1 { font-size: 18px; font-weight: 900; letter-spacing: 1px; text-transform: uppercase; }
    .header .date { color: #666; font-size: 10px; }
    .section { margin-bottom: 10px; }
    .section-title { font-size: 12px; font-weight: 900; text-transform: uppercase; letter-spacing: 2px; margin-bottom: 6px; padding: 3px 8px; background: #000; color: #fff; }
    .grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 3px; }
    .position-card { border: 1.5px solid #000; overflow: hidden; break-inside: avoid; }
    .position-header { background: #000; color: #fff; text-align: center; font-weight: 900; font-size: 10px; padding: 3px; letter-spacing: 1px; text-transform: uppercase; }
    .depth-rows { }
    .depth-row { padding: 2px 4px; border-bottom: 1px solid #ddd; }
    .depth-row:last-child { border-bottom: none; }
    .even-row { background: #f5f5f5; }
    .player-cell { }
    .player-name { font-size: 11px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .player-meta { display: flex; align-items: center; gap: 3px; margin-top: 1px; }
    .depth-num { width: 13px; height: 13px; border-radius: 2px; display: inline-flex; align-items: center; justify-content: center; font-size: 8px; font-weight: 900; flex-shrink: 0; }
    .dn-1 { background: #000; color: #fff; }
    .dn-2 { background: #888; color: #fff; }
    .dn-3 { background: #ccc; }
    .dn-4 { background: #ddd; }
    .dn-5 { background: #eee; }
    .jersey { font-weight: 900; font-size: 9px; }
    .blank-line { flex: 1; border-bottom: 1px solid #999; min-width: 50px; height: 12px; display: inline-block; width: calc(100% - 20px); }
    .roster-sidebar { width: 160px; border: 1.5px solid #000; overflow: hidden; font-size: 8px; }
    .roster-title { background: #000; color: #fff; text-align: center; font-weight: 900; padding: 3px; font-size: 10px; letter-spacing: 1px; }
    .roster-table { width: 100%; border-collapse: collapse; }
    .roster-table th { background: #eee; font-size: 7px; text-align: left; padding: 1px 3px; border-bottom: 1px solid #ccc; }
    .roster-table td { padding: 1px 3px; border-bottom: 1px solid #eee; }
    .roster-jersey { font-weight: 900; }
    .roster-name { white-space: nowrap; }
    .print-btn { display: block; margin: 12px auto; padding: 10px 24px; background: #2563eb; color: white; border: none; border-radius: 6px; cursor: pointer; font-size: 13px; }
    .footer { text-align: center; margin-top: 8px; font-size: 7px; color: #999; }
    @media print { .print-btn { display: none !important; } body { padding: 6px; } }
    @page { size: letter ${orientation}; margin: 0.3in; }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">🖨️ Print Depth Chart</button>
  <div class="page">
    <div class="main">
      <div class="header">
        <h1>📋 ${title}${gameCount > 1 ? ` • ${gameCount}-Game Tournament` : ''}</h1>
        <div class="date">${date} ${isBlank ? '• BLANK TEMPLATE' : ''}</div>
      </div>
      ${Array.from({ length: gameCount }).map((_, gi) => `
        ${gameCount > 1 ? `<div style="border:2px solid #000; padding:8px; margin-bottom:12px; border-radius:4px;">
          <div style="font-size:16px; font-weight:900; margin-bottom:8px; padding:4px 8px; background:#333; color:#fff; text-transform:uppercase; letter-spacing:2px;">Game ${gi + 1}</div>` : ''}
        <div class="section">
          <div class="section-title">⚔️ Offense</div>
          <div class="grid">${offense.map(renderSlot).join('')}</div>
        </div>
        <div class="section">
          <div class="section-title">🛡️ Defense</div>
          <div class="grid">${defense.map(renderSlot).join('')}</div>
        </div>
        ${gameCount > 1 ? '</div>' : ''}
      `).join('')}
      <div class="footer">powered by engineware.ai • CoachCompass</div>
    </div>
    ${rosterSidebar}
  </div>
</body>
</html>
  `;
}

// Build depth chart based on player attributes and string assignment
function buildDepthChart(
  players: PlayerWithAttributes[],
  positions: Position[],
  side: 'offense' | 'defense'
): DepthSlot[] {
  const sorted = [...players].sort((a, b) => {
    const stringDiff = (a.string_assignment || 2) - (b.string_assignment || 2);
    if (stringDiff !== 0) return stringDiff;
    if (side === 'offense') {
      const aScore = (a.attributes?.catching || 0) + (a.attributes?.speed || 0) + (a.attributes?.athleticism || 0);
      const bScore = (b.attributes?.catching || 0) + (b.attributes?.speed || 0) + (b.attributes?.athleticism || 0);
      return bScore - aScore;
    } else {
      const aScore = (a.attributes?.defense || 0) + (a.attributes?.speed || 0) + (a.attributes?.athleticism || 0);
      const bScore = (b.attributes?.defense || 0) + (b.attributes?.speed || 0) + (b.attributes?.athleticism || 0);
      return bScore - aScore;
    }
  });

  const assigned = new Set<string>();

  return positions.map(position => {
    const available = sorted.filter(p => !assigned.has(p.id));
    let positionPlayers = [...available];
    
    // Sort by position-specific fit score using lineupConfig
    positionPlayers.sort((a, b) => {
      const aFit = getPlayerFitScore(a, position);
      const bFit = getPlayerFitScore(b, position);
      return bFit - aFit;
    });

    const depths = positionPlayers.slice(0, 5);
    const fitScores = depths.map(p => getPlayerFitScore(p, position));

    if (depths[0]) assigned.add(depths[0].id);

    return {
      position,
      first: depths[0] || null,
      second: depths[1] || null,
      third: depths[2] || null,
      fourth: depths[3] || null,
      fifth: depths[4] || null,
      fitScores,
    };
  });
}

function getPlayerFitScore(player: PlayerWithAttributes, position: Position): number {
  const attrs = player.attributes;
  if (!attrs) return 0;
  // Map app positions to lineupConfig positions for fit calculation
  const posMap: Record<string, string> = {
    'Center': 'C', 'QB': 'QB', 'RB': 'RB', 'X': 'WR1', 'Y': 'WR2',
    'Mike': 'LB', 'Will': 'LB', 'CB1': 'CB1', 'CB2': 'CB2', 'FS': 'Safety',
  };
  const configPos = posMap[position] || position;
  const skills: Record<SkillKey, number> = {
    speed: attrs.speed || 5, catching: attrs.catching || 5, throwing: attrs.throwing || 5,
    athleticism: attrs.athleticism || 5, leadership: attrs.leadership || 5,
    defense: attrs.defense || 5, listening: attrs.listening || 5, attitude: attrs.attitude || 5,
  };
  return calculatePlayerPositionFit(skills, configPos as any);
}
