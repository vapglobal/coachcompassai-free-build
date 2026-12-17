import { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { PlayerWithAttributes, SKILL_ATTRIBUTES } from '@/types';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { Edit, GripVertical, ChevronUp, ChevronDown } from 'lucide-react';
import { cn } from '@/lib/utils';

interface Column {
  id: string;
  label: string;
  shortLabel?: string;
  width?: string;
  sortable?: boolean;
}

const DEFAULT_COLUMNS: Column[] = [
  { id: 'name', label: 'First Name', sortable: true },
  { id: 'last_name', label: 'Last Name', sortable: true },
  { id: 'age', label: 'Age', sortable: true },
  { id: 'grade', label: 'Grade', sortable: true },
  { id: 'speed', label: 'SPD', sortable: true },
  { id: 'catching', label: 'CTH', sortable: true },
  { id: 'listening', label: 'LSN', sortable: true },
  { id: 'leadership', label: 'LDR', sortable: true },
  { id: 'defense', label: 'DEF', sortable: true },
  { id: 'athleticism', label: 'ATH', sortable: true },
  { id: 'attitude', label: 'ATT', sortable: true },
  { id: 'jersey_number', label: 'Jersey #', sortable: true },
  { id: 'school', label: 'School', sortable: true },
  { id: 'availability', label: 'Status', sortable: true },
  { id: 'id', label: 'ID', sortable: false },
];

interface RosterTableProps {
  players: PlayerWithAttributes[];
  onEdit: (player: PlayerWithAttributes) => void;
}

export function RosterTable({ players, onEdit }: RosterTableProps) {
  const navigate = useNavigate();
  const [columns, setColumns] = useState<Column[]>(DEFAULT_COLUMNS);
  const [sortKey, setSortKey] = useState<string>('name');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [draggedCol, setDraggedCol] = useState<string | null>(null);

  const sortedPlayers = useMemo(() => {
    return [...players].sort((a, b) => {
      let aVal: any;
      let bVal: any;

      // Handle skill attributes
      if (['speed', 'catching', 'listening', 'leadership', 'defense', 'athleticism', 'attitude'].includes(sortKey)) {
        aVal = a.attributes?.[sortKey as keyof typeof a.attributes] ?? 0;
        bVal = b.attributes?.[sortKey as keyof typeof b.attributes] ?? 0;
      } else if (sortKey === 'age') {
        aVal = a.calculated_age ?? 0;
        bVal = b.calculated_age ?? 0;
      } else {
        aVal = a[sortKey as keyof PlayerWithAttributes] ?? '';
        bVal = b[sortKey as keyof PlayerWithAttributes] ?? '';
      }

      if (typeof aVal === 'string') {
        aVal = aVal.toLowerCase();
        bVal = (bVal as string).toLowerCase();
      }

      if (aVal < bVal) return sortDir === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDir === 'asc' ? 1 : -1;
      return 0;
    });
  }, [players, sortKey, sortDir]);

  const handleSort = (colId: string) => {
    if (sortKey === colId) {
      setSortDir(sortDir === 'asc' ? 'desc' : 'asc');
    } else {
      setSortKey(colId);
      setSortDir('asc');
    }
  };

  const handleDragStart = (colId: string) => {
    setDraggedCol(colId);
  };

  const handleDragOver = (e: React.DragEvent, targetColId: string) => {
    e.preventDefault();
    if (!draggedCol || draggedCol === targetColId) return;

    const newColumns = [...columns];
    const draggedIndex = newColumns.findIndex(c => c.id === draggedCol);
    const targetIndex = newColumns.findIndex(c => c.id === targetColId);

    if (draggedIndex !== -1 && targetIndex !== -1) {
      const [removed] = newColumns.splice(draggedIndex, 1);
      newColumns.splice(targetIndex, 0, removed);
      setColumns(newColumns);
    }
  };

  const handleDragEnd = () => {
    setDraggedCol(null);
  };

  const getCellValue = (player: PlayerWithAttributes, colId: string): React.ReactNode => {
    switch (colId) {
      case 'name':
        return (
          <div
            className="flex items-center gap-2 cursor-pointer hover:opacity-80 transition-opacity"
            onClick={() => navigate(`/player/${player.id}`)}
          >
            <OptimizedAvatar
              src={player.headshot_url}
              fallback={`${player.name?.[0] || ''}${player.last_name?.[0] || ''}`}
              size="md"
              fallbackClassName="bg-primary/10 text-primary"
            />
            <span className="font-bold text-base text-primary underline-offset-2 hover:underline">{player.name}</span>
          </div>
        );
      case 'last_name':
        return <span className="font-semibold text-base">{player.last_name || '—'}</span>;
      case 'age':
        return player.calculated_age ?? '—';
      case 'grade':
        return player.grade || '—';
      case 'jersey_number':
        return <span className="font-bold text-primary">#{player.jersey_number}</span>;
      case 'school':
        return player.school || '—';
      case 'availability':
        return (
          <Badge variant={player.availability ? 'default' : 'secondary'}>
            {player.availability ? 'Active' : 'Out'}
          </Badge>
        );
      case 'id':
        return <span className="text-xs text-muted-foreground font-mono">{player.id.slice(0, 8)}</span>;
      case 'speed':
      case 'catching':
      case 'listening':
      case 'leadership':
      case 'defense':
      case 'athleticism':
      case 'attitude':
        const val = player.attributes?.[colId as keyof typeof player.attributes];
        return (
          <span className={cn(
            "font-semibold",
            typeof val === 'number' && val >= 8 && "text-success",
            typeof val === 'number' && val <= 3 && "text-destructive"
          )}>
            {val ?? '—'}
          </span>
        );
      default:
        return '—';
    }
  };

  return (
    <div className="rounded-lg border border-border overflow-hidden">
      <div className="overflow-x-auto">
        <Table>
          <TableHeader>
            <TableRow className="bg-muted/50">
              <TableHead className="w-12 sticky left-0 bg-muted/50">
                <span className="sr-only">Actions</span>
              </TableHead>
              {columns.map((col) => (
                <TableHead
                  key={col.id}
                  draggable
                  onDragStart={() => handleDragStart(col.id)}
                  onDragOver={(e) => handleDragOver(e, col.id)}
                  onDragEnd={handleDragEnd}
                  className={cn(
                    "cursor-grab select-none whitespace-nowrap transition-colors",
                    draggedCol === col.id && "opacity-50 bg-primary/20",
                    col.sortable && "hover:bg-muted"
                  )}
                  onClick={() => col.sortable && handleSort(col.id)}
                >
                  <div className="flex items-center gap-1">
                    <GripVertical className="w-3 h-3 text-muted-foreground" />
                    <span>{col.shortLabel || col.label}</span>
                    {col.sortable && sortKey === col.id && (
                      sortDir === 'asc' 
                        ? <ChevronUp className="w-3 h-3" /> 
                        : <ChevronDown className="w-3 h-3" />
                    )}
                  </div>
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sortedPlayers.map((player) => (
              <TableRow key={player.id} className="hover:bg-muted/30">
                <TableCell className="sticky left-0 bg-background">
                  <Button variant="ghost" size="icon" onClick={() => onEdit(player)}>
                    <Edit className="w-4 h-4" />
                  </Button>
                </TableCell>
                {columns.map((col) => (
                  <TableCell key={col.id} className="whitespace-nowrap">
                    {getCellValue(player, col.id)}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {players.length === 0 && (
        <div className="text-center py-8 text-muted-foreground">
          No players yet. Download the Template, fill in your roster, then tap Import CSV.
        </div>
      )}
    </div>
  );
}