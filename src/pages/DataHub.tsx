import { useState, useEffect, useCallback, useMemo } from 'react';
import { Header } from '@/components/Header';
import { Card, CardContent } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Calendar } from '@/components/ui/calendar';
import { 
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow 
} from '@/components/ui/table';
import { 
  Database, Users, Trophy, BarChart3, Calendar as CalendarIcon, 
  RefreshCw, Search, ArrowUpDown, Edit2, Check, X,
  Zap, Download, FileText, Plus, Filter
} from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { usePlayers } from '@/hooks/usePlayers';
import { useOpponentTeams } from '@/hooks/useOpponentTeams';
import { Navigate, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { format, subDays, startOfWeek, endOfWeek } from 'date-fns';
import { exportRosterCSV, exportRosterPDF, exportStatsCSV } from '@/lib/exports';
import { MetricType, METRIC_LABELS } from '@/types';
import { QUICK_STATS, QuickStatKey, STAT_TO_METRIC } from '@/types/quickStats';
import { PackageBuilder } from '@/components/packages/PackageBuilder';

interface TableConfig {
  name: string;
  displayName: string;
  icon: React.ReactNode;
  columns: { key: string; label: string; editable?: boolean; type?: 'text' | 'number' | 'boolean' | 'date'; lookup?: 'player' | 'opponent' | 'metric' }[];
}

const TABLES: TableConfig[] = [
  {
    name: 'players',
    displayName: 'Players',
    icon: <Users className="w-4 h-4" />,
    columns: [
      { key: 'jersey_number', label: '#', editable: true, type: 'number' },
      { key: 'name', label: 'First', editable: true },
      { key: 'last_name', label: 'Last', editable: true },
      { key: 'grade', label: 'Grade', editable: true },
      { key: 'school', label: 'School', editable: true },
      { key: 'birthday', label: 'Birthday', editable: true, type: 'date' },
      { key: 'string_assignment', label: 'String', editable: true, type: 'number' },
      { key: 'availability', label: 'Active', editable: true, type: 'boolean' },
    ],
  },
  {
    name: 'player_attributes',
    displayName: 'Skills',
    icon: <Zap className="w-4 h-4" />,
    columns: [
      { key: 'player_id', label: 'Player', lookup: 'player' },
      { key: 'first_name', label: 'First', editable: true },
      { key: 'last_name', label: 'Last', editable: true },
      { key: 'speed', label: 'SPD', editable: true, type: 'number' },
      { key: 'catching', label: 'CTH', editable: true, type: 'number' },
      { key: 'throwing', label: 'THR', editable: true, type: 'number' },
      { key: 'listening', label: 'LSN', editable: true, type: 'number' },
      { key: 'leadership', label: 'LDR', editable: true, type: 'number' },
      { key: 'defense', label: 'DEF', editable: true, type: 'number' },
      { key: 'athleticism', label: 'ATH', editable: true, type: 'number' },
      { key: 'attitude', label: 'ATT', editable: true, type: 'number' },
      { key: 'coach_notes', label: 'Notes', editable: true },
      { key: 'updated_at', label: 'Updated', type: 'date' },
    ],
  },
  {
    name: 'game_stats',
    displayName: 'Stats',
    icon: <BarChart3 className="w-4 h-4" />,
    columns: [
      { key: 'game_date', label: 'Date', type: 'date' },
      { key: 'player_id', label: 'Player', lookup: 'player' },
      { key: 'metric_type', label: 'Stat', lookup: 'metric' },
      { key: 'value', label: 'Count', editable: true, type: 'number' },
      { key: 'created_at', label: 'Recorded', type: 'date' },
    ],
  },
  {
    name: 'player_awards',
    displayName: 'Awards',
    icon: <Trophy className="w-4 h-4" />,
    columns: [
      { key: 'awarded_at', label: 'Date', type: 'date' },
      { key: 'player_id', label: 'Player', lookup: 'player' },
      { key: 'award_type', label: 'Type' },
      { key: 'award_name', label: 'Name', editable: true },
      { key: 'season', label: 'Season', editable: true },
      { key: 'notes', label: 'Notes', editable: true },
    ],
  },
  {
    name: 'games',
    displayName: 'Games',
    icon: <CalendarIcon className="w-4 h-4" />,
    columns: [
      { key: 'game_date', label: 'Date', type: 'date' },
      { key: 'opponent_name', label: 'Opponent', editable: true },
      { key: 'our_score', label: 'Us', editable: true, type: 'number' },
      { key: 'opponent_score', label: 'Them', editable: true, type: 'number' },
      { key: 'half', label: 'Half', editable: true, type: 'number' },
      { key: 'location', label: 'Location', editable: true },
      { key: 'notes', label: 'Notes', editable: true },
      { key: 'is_active', label: 'Active', editable: true, type: 'boolean' },
    ],
  },
];

export default function DataHub() {
  const { isCoach, isLoading: authLoading } = useAuth();
  const { players } = usePlayers();
  const { data: opponents = [] } = useOpponentTeams();
  const navigate = useNavigate();
  const [activeTable, setActiveTable] = useState('players');
  const [data, setData] = useState<Record<string, unknown>[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: string; dir: 'asc' | 'desc' } | null>(null);
  const [editingCell, setEditingCell] = useState<{ id: string; key: string } | null>(null);
  const [editValue, setEditValue] = useState('');
  const [lastUpdate, setLastUpdate] = useState<Date>(new Date());
  
  // Date filter for stats
  const [dateFilter, setDateFilter] = useState<'all' | 'today' | 'week' | 'custom'>('all');
  const [customDate, setCustomDate] = useState<Date | undefined>(new Date());

  const tableConfig = TABLES.find(t => t.name === activeTable)!;

  // Player lookup map
  const playerMap = useMemo(() => {
    const map: Record<string, { name: string; jersey: number }> = {};
    players.forEach(p => {
      map[p.id] = { name: `${p.name} ${p.last_name || ''}`.trim(), jersey: p.jersey_number };
    });
    return map;
  }, [players]);

  // Fetch data for active table
  const fetchData = useCallback(async () => {
    setIsLoading(true);
    try {
      // Build base query - avoid chaining issues with TypeScript
      let queryResult;
      
      if (activeTable === 'game_stats' && dateFilter !== 'all') {
        const today = format(new Date(), 'yyyy-MM-dd');
        if (dateFilter === 'today') {
          queryResult = await supabase
            .from('game_stats')
            .select('*')
            .eq('game_date', today)
            .order('created_at', { ascending: false })
            .limit(500);
        } else if (dateFilter === 'week') {
          const weekStart = format(startOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
          const weekEnd = format(endOfWeek(new Date(), { weekStartsOn: 1 }), 'yyyy-MM-dd');
          queryResult = await supabase
            .from('game_stats')
            .select('*')
            .gte('game_date', weekStart)
            .lte('game_date', weekEnd)
            .order('created_at', { ascending: false })
            .limit(500);
        } else if (dateFilter === 'custom' && customDate) {
          queryResult = await supabase
            .from('game_stats')
            .select('*')
            .eq('game_date', format(customDate, 'yyyy-MM-dd'))
            .order('created_at', { ascending: false })
            .limit(500);
        } else {
          queryResult = await supabase
            .from(activeTable as 'players')
            .select('*')
            .order('created_at', { ascending: false })
            .limit(500);
        }
      } else {
        queryResult = await supabase
          .from(activeTable as 'players')
          .select('*')
          .order('created_at', { ascending: false })
          .limit(500);
      }

      const { data: result, error } = queryResult;

      if (error) throw error;
      setData(result || []);
      setLastUpdate(new Date());
    } catch (err) {
      console.error('Fetch error:', err);
      toast.error('Failed to load data');
    } finally {
      setIsLoading(false);
    }
  }, [activeTable, dateFilter, customDate]);

  // Initial fetch + realtime subscription
  useEffect(() => {
    fetchData();

    const channel = supabase
      .channel(`datahub-${activeTable}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: activeTable },
        () => {
          fetchData();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [activeTable, fetchData]);

  // Handle cell edit
  const startEdit = (id: string, key: string, currentValue: unknown) => {
    setEditingCell({ id, key });
    setEditValue(String(currentValue ?? ''));
  };

  const cancelEdit = () => {
    setEditingCell(null);
    setEditValue('');
  };

  const saveEdit = async () => {
    if (!editingCell) return;

    const column = tableConfig.columns.find(c => c.key === editingCell.key);
    let value: unknown = editValue;

    if (column?.type === 'number') {
      value = parseFloat(editValue) || 0;
    } else if (column?.type === 'boolean') {
      value = editValue === 'true' || editValue === '1';
    }

    try {
      const { error } = await supabase
        .from(activeTable as 'players')
        .update({ [editingCell.key]: value } as never)
        .eq('id' as 'name', editingCell.id);

      if (error) throw error;

      setData(prev => 
        prev.map(row => 
          (row as { id: string }).id === editingCell.id 
            ? { ...row, [editingCell.key]: value } 
            : row
        )
      );
      toast.success('Saved');
    } catch (err) {
      console.error('Save error:', err);
      toast.error('Failed to save');
    } finally {
      cancelEdit();
    }
  };

  const handleSort = (key: string) => {
    setSortConfig(prev => ({
      key,
      dir: prev?.key === key && prev.dir === 'asc' ? 'desc' : 'asc',
    }));
  };

  // Filter + sort data
  const displayData = data
    .filter(row => {
      if (!searchQuery) return true;
      // Search in player names too
      const playerId = row['player_id'] as string;
      const playerInfo = playerId ? playerMap[playerId] : null;
      const playerName = playerInfo ? `${playerInfo.jersey} ${playerInfo.name}` : '';
      
      return Object.values(row).some(v => 
        String(v).toLowerCase().includes(searchQuery.toLowerCase())
      ) || playerName.toLowerCase().includes(searchQuery.toLowerCase());
    })
    .sort((a, b) => {
      if (!sortConfig) return 0;
      const aVal = a[sortConfig.key];
      const bVal = b[sortConfig.key];
      const dir = sortConfig.dir === 'asc' ? 1 : -1;
      if (aVal == null) return 1;
      if (bVal == null) return -1;
      if (typeof aVal === 'number' && typeof bVal === 'number') {
        return (aVal - bVal) * dir;
      }
      return String(aVal).localeCompare(String(bVal)) * dir;
    });

  // Format cell value for display
  const formatValue = (value: unknown, type?: string, lookup?: string): React.ReactNode => {
    if (lookup === 'player' && typeof value === 'string') {
      const info = playerMap[value];
      if (info) {
        return (
          <span className="flex items-center gap-1">
            <span className="font-bold text-primary">#{info.jersey}</span>
            <span>{info.name}</span>
          </span>
        );
      }
      return value.slice(0, 8) + '...';
    }
    if (lookup === 'metric' && typeof value === 'string') {
      const metric = METRIC_LABELS[value as MetricType];
      if (metric) {
        return (
          <span className="flex items-center gap-1">
            <span>{metric.icon}</span>
            <span>{metric.label}</span>
          </span>
        );
      }
      return value;
    }
    if (value == null) return '—';
    if (type === 'boolean') return value ? '✓' : '✗';
    if (type === 'date' && typeof value === 'string') {
      try {
        return format(new Date(value), 'MMM d, yyyy');
      } catch {
        return value;
      }
    }
    return String(value);
  };

  const handleExportRosterCSV = () => {
    exportRosterCSV(players);
    toast.success('Roster CSV downloaded');
  };

  const handleExportRosterPDF = () => {
    exportRosterPDF(players, 'Team Roster');
    toast.success('PDF opened - use Print to save');
  };

  const handleExportStatsCSV = () => {
    if (activeTable !== 'game_stats' || data.length === 0) {
      toast.error('Switch to Stats tab first');
      return;
    }
    const statsData = data.map(row => ({
      player_id: row['player_id'] as string,
      player_name: playerMap[row['player_id'] as string]?.name || 'Unknown',
      metric_type: row['metric_type'] as string,
      value: row['value'] as number,
      game_date: row['game_date'] as string,
    }));
    exportStatsCSV(statsData);
    toast.success('Stats CSV downloaded');
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isCoach) {
    return <Navigate to="/" replace />;
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />

      <main className="container py-4 space-y-4">
        {/* Header */}
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Database className="w-5 h-5 text-primary" />
            </div>
            <div>
              <h1 className="text-xl font-bold">Data Hub</h1>
              <p className="text-xs text-muted-foreground">
                Last sync: {format(lastUpdate, 'h:mm:ss a')}
              </p>
            </div>
          </div>
          <div className="flex gap-2 flex-wrap">
            <PackageBuilder 
              players={players.map(p => ({
                id: p.id,
                name: p.name,
                lastName: p.last_name,
                jerseyNumber: p.jersey_number,
                position: undefined,
              }))}
              teamName="Team"
            />
            <Button variant="outline" size="sm" onClick={handleExportRosterCSV} className="gap-1.5">
              <Download className="w-3.5 h-3.5" />
              Roster CSV
            </Button>
            <Button variant="outline" size="sm" onClick={handleExportRosterPDF} className="gap-1.5">
              <FileText className="w-3.5 h-3.5" />
              Roster PDF
            </Button>
            {activeTable === 'game_stats' && (
              <Button variant="outline" size="sm" onClick={handleExportStatsCSV} className="gap-1.5">
                <Download className="w-3.5 h-3.5" />
                Stats CSV
              </Button>
            )}
            <Button variant="outline" size="sm" onClick={fetchData} disabled={isLoading}>
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>

        {/* Quick Links */}
        <div className="flex gap-2 flex-wrap">
          <Button 
            variant="default" 
            size="sm" 
            onClick={() => navigate('/skills')}
            className="gap-1.5"
          >
            <Zap className="w-3.5 h-3.5" />
            Edit Player Skills
          </Button>
          <Button 
            variant="secondary" 
            size="sm" 
            onClick={() => navigate('/roster')}
            className="gap-1.5"
          >
            <Users className="w-3.5 h-3.5" />
            Roster Management
          </Button>
          <Button 
            variant="secondary" 
            size="sm" 
            onClick={() => navigate('/analytics')}
            className="gap-1.5"
          >
            <BarChart3 className="w-3.5 h-3.5" />
            Analytics
          </Button>
        </div>

        {/* Table Tabs */}
        <Tabs value={activeTable} onValueChange={setActiveTable}>
          <TabsList className="w-full justify-start overflow-x-auto">
            {TABLES.map(table => (
              <TabsTrigger key={table.name} value={table.name} className="gap-1.5">
                {table.icon}
                {table.displayName}
              </TabsTrigger>
            ))}
          </TabsList>

          {/* Search + Date Filters + Stats Bar */}
          <div className="flex flex-wrap items-center gap-3 mt-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name, #, or value..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="pl-9"
              />
            </div>
            
            {/* Date filter for stats */}
            {activeTable === 'game_stats' && (
              <div className="flex items-center gap-2">
                <Filter className="w-4 h-4 text-muted-foreground" />
                <Select value={dateFilter} onValueChange={(v) => setDateFilter(v as typeof dateFilter)}>
                  <SelectTrigger className="h-9 w-28">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All Time</SelectItem>
                    <SelectItem value="today">Today</SelectItem>
                    <SelectItem value="week">This Week</SelectItem>
                    <SelectItem value="custom">Pick Date</SelectItem>
                  </SelectContent>
                </Select>
                
                {dateFilter === 'custom' && (
                  <Popover>
                    <PopoverTrigger asChild>
                      <Button variant="outline" size="sm" className="gap-1.5 h-9">
                        <CalendarIcon className="w-3.5 h-3.5" />
                        {customDate ? format(customDate, 'MMM d') : 'Pick'}
                      </Button>
                    </PopoverTrigger>
                    <PopoverContent className="w-auto p-0" align="start">
                      <Calendar
                        mode="single"
                        selected={customDate}
                        onSelect={setCustomDate}
                      />
                    </PopoverContent>
                  </Popover>
                )}
              </div>
            )}
            
            <Badge variant="secondary">
              {displayData.length} rows
            </Badge>
            <div className="flex items-center gap-1 text-xs text-muted-foreground">
              <Zap className="w-3 h-3 text-success" />
              Live sync
            </div>
          </div>

          {/* Data Table */}
          <Card className="mt-4">
            <CardContent className="p-0">
              <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
                <Table>
                  <TableHeader className="sticky top-0 bg-card z-10">
                    <TableRow>
                      {tableConfig.columns.map(col => (
                        <TableHead 
                          key={col.key}
                          className="cursor-pointer hover:bg-muted/50 whitespace-nowrap"
                          onClick={() => handleSort(col.key)}
                        >
                          <div className="flex items-center gap-1">
                            {col.label}
                            {sortConfig?.key === col.key && (
                              <ArrowUpDown className="w-3 h-3" />
                            )}
                            {col.editable && (
                              <Edit2 className="w-3 h-3 text-primary/50" />
                            )}
                          </div>
                        </TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {displayData.map((row, i) => {
                      const rowId = (row as { id: string }).id;
                      return (
                        <TableRow key={rowId || i} className="hover:bg-muted/30">
                          {tableConfig.columns.map(col => {
                            const isEditing = editingCell?.id === rowId && editingCell?.key === col.key;
                            const value = row[col.key];

                            return (
                              <TableCell 
                                key={col.key}
                                className="py-2 whitespace-nowrap"
                              >
                                {isEditing ? (
                                  <div className="flex items-center gap-1">
                                    <Input
                                      value={editValue}
                                      onChange={e => setEditValue(e.target.value)}
                                      className="h-7 w-24"
                                      autoFocus
                                      onKeyDown={e => {
                                        if (e.key === 'Enter') saveEdit();
                                        if (e.key === 'Escape') cancelEdit();
                                      }}
                                    />
                                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={saveEdit}>
                                      <Check className="w-3 h-3 text-success" />
                                    </Button>
                                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={cancelEdit}>
                                      <X className="w-3 h-3 text-destructive" />
                                    </Button>
                                  </div>
                                ) : (
                                  <span
                                    className={col.editable ? 'cursor-pointer hover:text-primary hover:underline' : ''}
                                    onClick={() => col.editable && rowId && startEdit(rowId, col.key, value)}
                                  >
                                    {formatValue(value, col.type, col.lookup)}
                                  </span>
                                )}
                              </TableCell>
                            );
                          })}
                        </TableRow>
                      );
                    })}
                    {displayData.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={tableConfig.columns.length} className="text-center py-8 text-muted-foreground">
                          {isLoading ? 'Loading...' : 'No data found'}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </Tabs>

        {/* Help */}
        <div className="text-xs text-muted-foreground bg-muted/30 rounded-lg p-3 flex items-start gap-2">
          <Edit2 className="w-4 h-4 mt-0.5 flex-shrink-0" />
          <div>
            <strong>Quick Edit:</strong> Click any cell with the edit icon. Press Enter to save. 
            For player skills ratings, use the <strong>Edit Player Skills</strong> button above.
          </div>
        </div>
      </main>
    </div>
  );
}
