import { PlayerWithAttributes, SKILL_ATTRIBUTES, GameStat, MetricType } from '@/types';
import { format } from 'date-fns';

// ============= CSV EXPORTS =============

export function exportRosterCSV(players: PlayerWithAttributes[]): void {
  const headers = [
    'Jersey #',
    'First Name',
    'Last Name',
    'Grade',
    'School',
    'Birthday',
    'Age',
    'String',
    'Available',
    ...SKILL_ATTRIBUTES.map(a => a.label),
    'Composite Score',
    'CCIndex Score',
  ];

  const rows = players.map(p => [
    p.jersey_number,
    p.name,
    p.last_name || '',
    p.grade || '',
    p.school || '',
    p.birthday || '',
    p.calculated_age ?? '',
    p.string_assignment,
    p.availability ? 'Yes' : 'No',
    p.attributes?.speed ?? '',
    p.attributes?.catching ?? '',
    p.attributes?.listening ?? '',
    p.attributes?.leadership ?? '',
    p.attributes?.defense ?? '',
    p.attributes?.athleticism ?? '',
    p.attributes?.attitude ?? '',
    p.composite_score ?? '',
    p.horse_score ?? '',
  ]);

  downloadCSV('roster_export', headers, rows);
}

export function exportStatsCSV(
  stats: { player_id: string; player_name: string; metric_type: string; value: number; game_date: string }[]
): void {
  const headers = ['Player', 'Metric', 'Value', 'Game Date'];
  const rows = stats.map(s => [s.player_name, s.metric_type, s.value, s.game_date]);
  downloadCSV('stats_export', headers, rows);
}

export function exportWeeklyReportCSV(
  weekStart: string,
  players: { name: string; jersey: number; speed: number; catching: number; listening: number; leadership: number; defense: number; athleticism: number; attitude: number; composite: number }[]
): void {
  const headers = ['Week', 'Jersey', 'Name', ...SKILL_ATTRIBUTES.map(a => a.label), 'Composite'];
  const rows = players.map(p => [
    weekStart,
    p.jersey,
    p.name,
    p.speed,
    p.catching,
    p.listening,
    p.leadership,
    p.defense,
    p.athleticism,
    p.attitude,
    p.composite,
  ]);
  downloadCSV(`weekly_report_${weekStart}`, headers, rows);
}

function downloadCSV(filename: string, headers: string[], rows: (string | number)[][]): void {
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(',')),
  ].join('\n');

  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = `${filename}_${format(new Date(), 'yyyy-MM-dd')}.csv`;
  link.click();
  URL.revokeObjectURL(link.href);
}

// ============= PDF EXPORTS =============

export function exportRosterPDF(players: PlayerWithAttributes[], teamName = 'Team Roster'): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const sortedPlayers = [...players].sort((a, b) => a.jersey_number - b.jersey_number);

  const skillHeaders = SKILL_ATTRIBUTES.map(a => `<th style="padding:4px 8px;border:1px solid #ddd;font-size:10px;">${a.shortLabel}</th>`).join('');

  const playerRows = sortedPlayers.map(p => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;text-align:center;">${p.jersey_number}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;">${p.name} ${p.last_name || ''}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.grade || '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.calculated_age ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.string_assignment}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.speed ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.catching ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.listening ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.leadership ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.defense ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.athleticism ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attributes?.attitude ?? '-'}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;font-weight:bold;">${p.composite_score ?? '-'}</td>
    </tr>
  `).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${teamName} - Roster</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { margin-bottom: 5px; }
        .subtitle { color: #666; margin-bottom: 20px; }
        table { border-collapse: collapse; width: 100%; font-size: 11px; }
        th { background: #f5f5f5; font-weight: bold; text-align: center; }
        @media print {
          body { padding: 0; }
          button { display: none; }
        }
      </style>
    </head>
    <body>
      <h1>${teamName}</h1>
      <div class="subtitle">Generated: ${format(new Date(), 'MMMM d, yyyy h:mm a')}</div>
      <button onclick="window.print()" style="padding:10px 20px;margin-bottom:20px;cursor:pointer;">Print / Save as PDF</button>
      <table>
        <thead>
          <tr>
            <th style="padding:8px;border:1px solid #ddd;">#</th>
            <th style="padding:8px;border:1px solid #ddd;text-align:left;">Name</th>
            <th style="padding:8px;border:1px solid #ddd;">Grade</th>
            <th style="padding:8px;border:1px solid #ddd;">Age</th>
            <th style="padding:8px;border:1px solid #ddd;">String</th>
            ${skillHeaders}
            <th style="padding:8px;border:1px solid #ddd;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${playerRows}
        </tbody>
      </table>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

export function exportWeeklyReportPDF(
  weekStart: string,
  players: { name: string; jersey: number; speed: number; catching: number; listening: number; leadership: number; defense: number; athleticism: number; attitude: number; composite: number }[],
  teamAverage: number
): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const sortedPlayers = [...players].sort((a, b) => b.composite - a.composite);

  const playerRows = sortedPlayers.map((p, i) => `
    <tr>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${i + 1}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;font-weight:bold;text-align:center;">${p.jersey}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;">${p.name}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.speed}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.catching}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.listening}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.leadership}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.defense}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.athleticism}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;">${p.attitude}</td>
      <td style="padding:6px 8px;border:1px solid #ddd;text-align:center;font-weight:bold;">${p.composite}</td>
    </tr>
  `).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>Weekly Check-In Report - ${weekStart}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { margin-bottom: 5px; }
        .subtitle { color: #666; margin-bottom: 10px; }
        .summary { background: #f0f7ff; padding: 15px; border-radius: 8px; margin-bottom: 20px; }
        .summary-value { font-size: 24px; font-weight: bold; color: #2563eb; }
        table { border-collapse: collapse; width: 100%; font-size: 11px; }
        th { background: #f5f5f5; font-weight: bold; }
        @media print {
          body { padding: 0; }
          button { display: none; }
        }
      </style>
    </head>
    <body>
      <h1>Weekly Check-In Report</h1>
      <div class="subtitle">Week of ${weekStart} • Generated: ${format(new Date(), 'MMMM d, yyyy')}</div>
      <button onclick="window.print()" style="padding:10px 20px;margin-bottom:20px;cursor:pointer;">Print / Save as PDF</button>
      
      <div class="summary">
        <div>Team Average Score</div>
        <div class="summary-value">${teamAverage.toFixed(1)} / 70</div>
        <div style="color:#666;font-size:12px;">${players.length} players rated</div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="padding:8px;border:1px solid #ddd;">Rank</th>
            <th style="padding:8px;border:1px solid #ddd;">#</th>
            <th style="padding:8px;border:1px solid #ddd;text-align:left;">Name</th>
            <th style="padding:8px;border:1px solid #ddd;">SPD</th>
            <th style="padding:8px;border:1px solid #ddd;">CTH</th>
            <th style="padding:8px;border:1px solid #ddd;">LSN</th>
            <th style="padding:8px;border:1px solid #ddd;">LDR</th>
            <th style="padding:8px;border:1px solid #ddd;">DEF</th>
            <th style="padding:8px;border:1px solid #ddd;">ATH</th>
            <th style="padding:8px;border:1px solid #ddd;">ATT</th>
            <th style="padding:8px;border:1px solid #ddd;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${playerRows}
        </tbody>
      </table>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

// ============= LINEUP EXPORTS =============

// Use the actual type from useMultiGameLineup hook
export interface ExportHalfSlot {
  position: string;
  starter: { id: string; jersey_number: number; name: string; last_name?: string | null } | null;
  backup: { id: string; jersey_number: number; name: string; last_name?: string | null } | null;
}

export interface ExportHalfLineup {
  offense: ExportHalfSlot[];
  defense: ExportHalfSlot[];
  captain: { id: string; jersey_number: number; name: string; last_name?: string | null } | null;
}

export interface ExportFullWeekendLineup {
  game1Half1: ExportHalfLineup;
  game1Half2: ExportHalfLineup;
  game2Half1: ExportHalfLineup;
  game2Half2: ExportHalfLineup;
}

export function formatLineupAsText(lineup: ExportFullWeekendLineup, gameDate?: Date): string {
  const date = gameDate ? format(gameDate, 'EEE, MMM d') : 'Game Day';
  let text = `🏈 LINEUPS - ${date}\n`;
  text += '═'.repeat(30) + '\n\n';

  const formatHalf = (half: ExportHalfLineup, label: string) => {
    let section = `📋 ${label}\n`;
    section += '-'.repeat(20) + '\n';
    
    section += 'OFFENSE:\n';
    half.offense.forEach(slot => {
      const player = slot.starter;
      section += `  ${slot.position}: ${player ? `#${player.jersey_number} ${player.name}` : '---'}\n`;
    });
    
    section += '\nDEFENSE:\n';
    half.defense.forEach(slot => {
      const player = slot.starter;
      section += `  ${slot.position}: ${player ? `#${player.jersey_number} ${player.name}` : '---'}\n`;
    });
    
    if (half.captain) {
      section += `\nCAPTAIN: #${half.captain.jersey_number} ${half.captain.name}\n`;
    }
    
    return section + '\n';
  };

  text += '🔵 GAME 1\n\n';
  text += formatHalf(lineup.game1Half1, '1st Half');
  text += formatHalf(lineup.game1Half2, '2nd Half');
  
  text += '🟢 GAME 2\n\n';
  text += formatHalf(lineup.game2Half1, '1st Half');
  text += formatHalf(lineup.game2Half2, '2nd Half');

  return text;
}

export function exportLineupCSV(lineup: ExportFullWeekendLineup, gameDate?: Date): void {
  const date = gameDate ? format(gameDate, 'yyyy-MM-dd') : format(new Date(), 'yyyy-MM-dd');
  const headers = ['Game', 'Half', 'Side', 'Position', 'Role', 'Jersey', 'Name'];
  const rows: (string | number)[][] = [];

  const addHalfRows = (half: ExportHalfLineup, game: string, halfLabel: string) => {
    half.offense.forEach(slot => {
      if (slot.starter) {
        rows.push([game, halfLabel, 'Offense', slot.position, 'Starter', slot.starter.jersey_number, `${slot.starter.name} ${slot.starter.last_name || ''}`]);
      }
      if (slot.backup) {
        rows.push([game, halfLabel, 'Offense', slot.position, 'Backup', slot.backup.jersey_number, `${slot.backup.name} ${slot.backup.last_name || ''}`]);
      }
    });
    half.defense.forEach(slot => {
      if (slot.starter) {
        rows.push([game, halfLabel, 'Defense', slot.position, 'Starter', slot.starter.jersey_number, `${slot.starter.name} ${slot.starter.last_name || ''}`]);
      }
      if (slot.backup) {
        rows.push([game, halfLabel, 'Defense', slot.position, 'Backup', slot.backup.jersey_number, `${slot.backup.name} ${slot.backup.last_name || ''}`]);
      }
    });
    if (half.captain) {
      rows.push([game, halfLabel, '-', 'Captain', '-', half.captain.jersey_number, `${half.captain.name} ${half.captain.last_name || ''}`]);
    }
  };

  addHalfRows(lineup.game1Half1, 'Game 1', '1st Half');
  addHalfRows(lineup.game1Half2, 'Game 1', '2nd Half');
  addHalfRows(lineup.game2Half1, 'Game 2', '1st Half');
  addHalfRows(lineup.game2Half2, 'Game 2', '2nd Half');

  downloadCSV(`lineups_${date}`, headers, rows);
}

export function exportLineupPDF(lineup: ExportFullWeekendLineup, gameDate?: Date, teamName = 'Weekend Lineups'): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const date = gameDate ? format(gameDate, 'EEEE, MMMM d, yyyy') : format(new Date(), 'EEEE, MMMM d, yyyy');

  const renderHalf = (half: ExportHalfLineup, title: string) => {
    const offenseRows = half.offense.map(slot => {
      const player = slot.starter;
      return `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:bold;">${slot.position}</td><td style="padding:4px 8px;border:1px solid #ddd;">${player ? `#${player.jersey_number} ${player.name}` : '-'}</td></tr>`;
    }).join('');

    const defenseRows = half.defense.map(slot => {
      const player = slot.starter;
      return `<tr><td style="padding:4px 8px;border:1px solid #ddd;font-weight:bold;">${slot.position}</td><td style="padding:4px 8px;border:1px solid #ddd;">${player ? `#${player.jersey_number} ${player.name}` : '-'}</td></tr>`;
    }).join('');

    const captainInfo = half.captain ? `<div style="margin-top:10px;font-size:11px;"><strong>Captain:</strong> #${half.captain.jersey_number} ${half.captain.name}</div>` : '';

    return `
      <div style="break-inside:avoid;margin-bottom:20px;border:2px solid #333;padding:12px;border-radius:8px;">
        <h3 style="margin:0 0 10px;color:#2563eb;">${title}</h3>
        <div style="display:flex;gap:20px;flex-wrap:wrap;">
          <div style="flex:1;min-width:200px;">
            <h4 style="margin:0 0 8px;font-size:12px;color:#666;">OFFENSE</h4>
            <table style="border-collapse:collapse;width:100%;font-size:11px;">
              ${offenseRows}
            </table>
          </div>
          <div style="flex:1;min-width:200px;">
            <h4 style="margin:0 0 8px;font-size:12px;color:#666;">DEFENSE</h4>
            <table style="border-collapse:collapse;width:100%;font-size:11px;">
              ${defenseRows}
            </table>
          </div>
        </div>
        ${captainInfo}
      </div>
    `;
  };

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${teamName}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { margin-bottom: 5px; }
        .subtitle { color: #666; margin-bottom: 20px; }
        .game-section { margin-bottom: 30px; }
        .game-title { font-size: 18px; font-weight: bold; margin-bottom: 15px; padding: 8px 12px; background: #f0f7ff; border-radius: 6px; }
        .game-title.game2 { background: #f0fdf4; }
        @media print {
          body { padding: 10px; }
          button { display: none !important; }
          .game-section { page-break-inside: avoid; }
        }
      </style>
    </head>
    <body>
      <h1>🏈 ${teamName}</h1>
      <div class="subtitle">${date}</div>
      <button onclick="window.print()" style="padding:12px 24px;margin-bottom:20px;cursor:pointer;font-size:14px;background:#2563eb;color:white;border:none;border-radius:6px;">
        Print / Save as PDF
      </button>
      
      <div class="game-section">
        <div class="game-title">🔵 GAME 1</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;">
          ${renderHalf(lineup.game1Half1, '1st Half')}
          ${renderHalf(lineup.game1Half2, '2nd Half')}
        </div>
      </div>

      <div class="game-section">
        <div class="game-title game2">🟢 GAME 2</div>
        <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:16px;">
          ${renderHalf(lineup.game2Half1, '1st Half')}
          ${renderHalf(lineup.game2Half2, '2nd Half')}
        </div>
      </div>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

// ============= SKILLS GRID EXPORT =============

export function exportSkillsCSV(players: PlayerWithAttributes[]): void {
  const headers = [
    'Jersey #', 'First Name', 'Last Name', 
    ...SKILL_ATTRIBUTES.map(a => a.label), 
    'Total Score', 'Available'
  ];

  const rows = players.map(p => [
    p.jersey_number,
    p.name,
    p.last_name || '',
    p.attributes?.speed ?? '',
    p.attributes?.catching ?? '',
    p.attributes?.listening ?? '',
    p.attributes?.leadership ?? '',
    p.attributes?.defense ?? '',
    p.attributes?.athleticism ?? '',
    p.attributes?.attitude ?? '',
    p.composite_score ?? '',
    p.availability ? 'Yes' : 'No',
  ]);

  downloadCSV('skills_export', headers, rows);
}

export function exportSkillsPDF(players: PlayerWithAttributes[], teamName = 'Player Skills'): void {
  const printWindow = window.open('', '_blank');
  if (!printWindow) return;

  const sortedPlayers = [...players].sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0));

  const skillHeaders = SKILL_ATTRIBUTES.map(a => 
    `<th style="padding:6px;border:1px solid #ddd;font-size:10px;text-align:center;">${a.shortLabel}</th>`
  ).join('');

  const playerRows = sortedPlayers.map((p, i) => {
    const getColor = (val: number) => {
      if (val >= 9) return 'color:#2563eb;font-weight:bold;';
      if (val >= 7) return 'color:#16a34a;';
      if (val <= 4) return 'color:#dc2626;';
      return '';
    };
    
    return `
      <tr style="${!p.availability ? 'opacity:0.5;' : ''}">
        <td style="padding:6px;border:1px solid #ddd;text-align:center;">${i + 1}</td>
        <td style="padding:6px;border:1px solid #ddd;font-weight:bold;text-align:center;">${p.jersey_number}</td>
        <td style="padding:6px;border:1px solid #ddd;">${p.name} ${p.last_name || ''}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.speed || 0)}">${p.attributes?.speed ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.catching || 0)}">${p.attributes?.catching ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.listening || 0)}">${p.attributes?.listening ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.leadership || 0)}">${p.attributes?.leadership ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.defense || 0)}">${p.attributes?.defense ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.athleticism || 0)}">${p.attributes?.athleticism ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;${getColor(p.attributes?.attitude || 0)}">${p.attributes?.attitude ?? '-'}</td>
        <td style="padding:6px;border:1px solid #ddd;text-align:center;font-weight:bold;background:#f5f5f5;">${p.composite_score ?? '-'}</td>
      </tr>
    `;
  }).join('');

  const html = `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${teamName}</title>
      <style>
        body { font-family: Arial, sans-serif; padding: 20px; }
        h1 { margin-bottom: 5px; }
        .subtitle { color: #666; margin-bottom: 20px; }
        table { border-collapse: collapse; width: 100%; font-size: 11px; }
        th { background: #f5f5f5; font-weight: bold; }
        @media print {
          body { padding: 0; }
          button { display: none; }
        }
      </style>
    </head>
    <body>
      <h1>📊 ${teamName}</h1>
      <div class="subtitle">Generated: ${format(new Date(), 'MMMM d, yyyy h:mm a')} • Scale: 1-10</div>
      <button onclick="window.print()" style="padding:10px 20px;margin-bottom:20px;cursor:pointer;">Print / Save as PDF</button>
      <table>
        <thead>
          <tr>
            <th style="padding:8px;border:1px solid #ddd;">Rank</th>
            <th style="padding:8px;border:1px solid #ddd;">#</th>
            <th style="padding:8px;border:1px solid #ddd;text-align:left;">Name</th>
            ${skillHeaders}
            <th style="padding:8px;border:1px solid #ddd;">Total</th>
          </tr>
        </thead>
        <tbody>
          ${playerRows}
        </tbody>
      </table>
    </body>
    </html>
  `;

  printWindow.document.write(html);
  printWindow.document.close();
}

export function formatSkillsAsText(players: PlayerWithAttributes[]): string {
  const sorted = [...players].sort((a, b) => (b.composite_score ?? 0) - (a.composite_score ?? 0));
  
  let text = `📊 PLAYER SKILLS\n`;
  text += '═'.repeat(30) + '\n\n';
  
  sorted.forEach((p, i) => {
    text += `${i + 1}. #${p.jersey_number} ${p.name} ${p.last_name || ''}\n`;
    text += `   Total: ${p.composite_score ?? '-'}/70\n`;
    text += `   SPD:${p.attributes?.speed ?? '-'} CTH:${p.attributes?.catching ?? '-'} LSN:${p.attributes?.listening ?? '-'} LDR:${p.attributes?.leadership ?? '-'} DEF:${p.attributes?.defense ?? '-'} ATH:${p.attributes?.athleticism ?? '-'} ATT:${p.attributes?.attitude ?? '-'}\n\n`;
  });
  
  return text;
}
