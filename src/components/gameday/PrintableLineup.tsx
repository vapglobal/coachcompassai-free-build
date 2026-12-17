import { FullWeekendLineup, HalfLineup as HalfLineupType } from '@/hooks/useMultiGameLineup';
import { format } from 'date-fns';
import { Printer } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface PrintableLineupProps {
  lineup: FullWeekendLineup;
  gameDate: Date;
  teamName?: string;
}

export function PrintableLineup({ lineup, gameDate, teamName = "🏈 Game Day Lineups" }: PrintableLineupProps) {
  const handlePrint = () => {
    const printWindow = window.open('', '_blank');
    if (!printWindow) return;

    const html = generatePrintHTML(lineup, gameDate, teamName);
    printWindow.document.write(html);
    printWindow.document.close();
  };

  return (
    <Button onClick={handlePrint} variant="outline" size="sm" className="gap-2">
      <Printer className="w-4 h-4" />
      Print Lineup Cards
    </Button>
  );
}

function generatePrintHTML(lineup: FullWeekendLineup, gameDate: Date, teamName: string): string {
  const dateStr = format(gameDate, 'EEEE, MMMM d, yyyy');
  const timeStr = format(new Date(), 'h:mm a');

  const renderHalf = (half: HalfLineupType, label: string, gameNum: number) => {
    const offenseRows = half.offense.map(slot => {
      const skills = slot.starter?.attributes;
      const skillStr = skills ? `SPD:${skills.speed} CTH:${skills.catching}` : '';
      return `
        <tr>
          <td class="pos">${slot.position}</td>
          <td class="jersey">#${slot.starter?.jersey_number || '-'}</td>
          <td class="name">${slot.starter?.name || '-'}</td>
          <td class="skills">${skillStr}</td>
          <td class="backup">${slot.backup ? `#${slot.backup.jersey_number}` : ''}</td>
        </tr>
      `;
    }).join('');

    const defenseRows = half.defense.map(slot => {
      const skills = slot.starter?.attributes;
      const skillStr = skills ? `DEF:${skills.defense} SPD:${skills.speed}` : '';
      return `
        <tr>
          <td class="pos">${slot.position}</td>
          <td class="jersey">#${slot.starter?.jersey_number || '-'}</td>
          <td class="name">${slot.starter?.name || '-'}</td>
          <td class="skills">${skillStr}</td>
          <td class="backup">${slot.backup ? `#${slot.backup.jersey_number}` : ''}</td>
        </tr>
      `;
    }).join('');

    return `
      <div class="half-card">
        <div class="half-header">
          <span class="game-badge game-${gameNum}">GAME ${gameNum}</span>
          <span class="half-label">${label}</span>
          ${half.captain ? `<span class="captain">⭐ CPT: #${half.captain.jersey_number} ${half.captain.name}</span>` : ''}
        </div>
        <div class="half-content">
          <div class="side">
            <div class="side-header">⚔️ OFFENSE</div>
            <table>
              <tr class="header-row">
                <th>POS</th>
                <th>#</th>
                <th>NAME</th>
                <th>SKILLS</th>
                <th>BU</th>
              </tr>
              ${offenseRows}
            </table>
          </div>
          <div class="side">
            <div class="side-header">🛡️ DEFENSE</div>
            <table>
              <tr class="header-row">
                <th>POS</th>
                <th>#</th>
                <th>NAME</th>
                <th>SKILLS</th>
                <th>BU</th>
              </tr>
              ${defenseRows}
            </table>
          </div>
        </div>
        <div class="notes-area">
          <strong>NOTES:</strong> _______________________________________________
        </div>
      </div>
    `;
  };

  return `
    <!DOCTYPE html>
    <html>
    <head>
      <title>${teamName} - ${dateStr}</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { 
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          padding: 10px;
          font-size: 10px;
          background: white;
        }
        .header {
          text-align: center;
          margin-bottom: 12px;
          padding-bottom: 8px;
          border-bottom: 3px solid #333;
        }
        .header h1 { font-size: 20px; margin-bottom: 2px; }
        .header .date { color: #666; font-size: 12px; }
        .header .updated { color: #999; font-size: 9px; }
        
        .grid {
          display: grid;
          grid-template-columns: 1fr 1fr;
          gap: 8px;
        }
        
        .half-card {
          border: 2px solid #333;
          border-radius: 6px;
          overflow: hidden;
          break-inside: avoid;
          background: white;
        }
        .half-header {
          background: #1a1a1a;
          color: white;
          padding: 6px 10px;
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .game-badge {
          padding: 3px 10px;
          border-radius: 4px;
          font-weight: bold;
          font-size: 10px;
        }
        .game-1 { background: #2563eb; }
        .game-2 { background: #16a34a; }
        .half-label { font-weight: bold; font-size: 11px; }
        .captain { margin-left: auto; font-size: 9px; color: #fbbf24; }
        
        .half-content {
          display: grid;
          grid-template-columns: 1fr 1fr;
        }
        .side { padding: 6px; border-right: 1px solid #ddd; }
        .side:last-child { border-right: none; }
        .side-header {
          font-size: 9px;
          font-weight: bold;
          color: #333;
          margin-bottom: 4px;
          text-transform: uppercase;
          padding-bottom: 3px;
          border-bottom: 1px solid #ddd;
        }
        
        table { width: 100%; border-collapse: collapse; }
        .header-row { background: #f5f5f5; }
        .header-row th { 
          font-size: 7px; 
          text-align: left; 
          padding: 2px 3px;
          font-weight: bold;
          color: #666;
        }
        tr { border-bottom: 1px solid #eee; }
        tr:last-child { border-bottom: none; }
        td { padding: 3px; vertical-align: middle; }
        .pos { font-weight: bold; width: 30px; font-size: 9px; }
        .jersey { font-weight: bold; width: 25px; font-size: 10px; }
        .name { font-size: 10px; }
        .skills { font-size: 7px; color: #666; font-family: monospace; }
        .backup { color: #666; font-size: 8px; text-align: center; width: 25px; }
        
        .notes-area {
          padding: 5px 8px;
          background: #f9f9f9;
          border-top: 1px solid #ddd;
          font-size: 9px;
          color: #666;
        }
        
        .print-btn {
          display: block;
          margin: 15px auto;
          padding: 12px 30px;
          background: #2563eb;
          color: white;
          border: none;
          border-radius: 6px;
          font-size: 14px;
          cursor: pointer;
        }
        .print-btn:hover { background: #1d4ed8; }
        
        .footer {
          text-align: center;
          margin-top: 10px;
          font-size: 8px;
          color: #999;
          font-style: italic;
        }
        
        @media print {
          body { padding: 5px; }
          .print-btn { display: none !important; }
          .header { margin-bottom: 8px; padding-bottom: 6px; }
          .grid { gap: 6px; }
          .half-card { border-width: 1.5px; }
        }
        
        @page {
          size: letter landscape;
          margin: 0.4in;
        }
      </style>
    </head>
    <body>
      <button class="print-btn" onclick="window.print()">🖨️ Print Lineup Cards</button>
      
      <div class="header">
        <h1>${teamName}</h1>
        <div class="date">${dateStr}</div>
        <div class="updated">Generated: ${timeStr}</div>
      </div>
      
      <div class="grid">
        ${renderHalf(lineup.game1Half1, '1st Half', 1)}
        ${renderHalf(lineup.game1Half2, '2nd Half', 1)}
        ${renderHalf(lineup.game2Half1, '1st Half', 2)}
        ${renderHalf(lineup.game2Half2, '2nd Half', 2)}
      </div>
      
      <div class="footer">powered by engineware.ai</div>
    </body>
    </html>
  `;
}
