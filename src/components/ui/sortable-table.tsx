import { useState, useMemo, ReactNode } from 'react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { ChevronUp, ChevronDown, Filter, X } from 'lucide-react';
import { cn } from '@/lib/utils';

export interface SortableColumn<T> {
  id: string;
  label: string;
  shortLabel?: string;
  sortable?: boolean;
  filterable?: boolean;
  getValue: (item: T) => string | number | boolean | null | undefined;
  render?: (item: T) => ReactNode;
  width?: string;
  className?: string;
}

interface SortableTableProps<T> {
  data: T[];
  columns: SortableColumn<T>[];
  getRowKey: (item: T) => string;
  defaultSortColumn?: string;
  defaultSortDirection?: 'asc' | 'desc';
  onRowClick?: (item: T) => void;
  emptyMessage?: string;
  stickyFirstColumn?: boolean;
  compact?: boolean;
}

export function SortableTable<T>({
  data,
  columns,
  getRowKey,
  defaultSortColumn,
  defaultSortDirection = 'asc',
  onRowClick,
  emptyMessage = 'No data',
  stickyFirstColumn = false,
  compact = false,
}: SortableTableProps<T>) {
  const [sortColumn, setSortColumn] = useState<string>(defaultSortColumn || columns[0]?.id || '');
  const [sortDirection, setSortDirection] = useState<'asc' | 'desc'>(defaultSortDirection);
  const [filters, setFilters] = useState<Record<string, string>>({});
  const [showFilters, setShowFilters] = useState(false);

  const hasFilters = columns.some(c => c.filterable);
  const activeFilters = Object.entries(filters).filter(([_, v]) => v.trim() !== '');

  // Apply filters
  const filteredData = useMemo(() => {
    if (activeFilters.length === 0) return data;
    
    return data.filter(item => {
      return activeFilters.every(([colId, filterValue]) => {
        const column = columns.find(c => c.id === colId);
        if (!column) return true;
        const value = column.getValue(item);
        if (value === null || value === undefined) return false;
        return String(value).toLowerCase().includes(filterValue.toLowerCase());
      });
    });
  }, [data, activeFilters, columns]);

  // Apply sorting
  const sortedData = useMemo(() => {
    const column = columns.find(c => c.id === sortColumn);
    if (!column) return filteredData;

    return [...filteredData].sort((a, b) => {
      const aVal = column.getValue(a);
      const bVal = column.getValue(b);

      // Handle nulls
      if (aVal === null || aVal === undefined) return sortDirection === 'asc' ? 1 : -1;
      if (bVal === null || bVal === undefined) return sortDirection === 'asc' ? -1 : 1;

      // Compare values
      let comparison = 0;
      if (typeof aVal === 'string' && typeof bVal === 'string') {
        comparison = aVal.toLowerCase().localeCompare(bVal.toLowerCase());
      } else if (typeof aVal === 'number' && typeof bVal === 'number') {
        comparison = aVal - bVal;
      } else if (typeof aVal === 'boolean' && typeof bVal === 'boolean') {
        comparison = (aVal ? 1 : 0) - (bVal ? 1 : 0);
      } else {
        comparison = String(aVal).localeCompare(String(bVal));
      }

      return sortDirection === 'asc' ? comparison : -comparison;
    });
  }, [filteredData, sortColumn, sortDirection, columns]);

  const handleSort = (columnId: string) => {
    const column = columns.find(c => c.id === columnId);
    if (!column?.sortable) return;

    if (sortColumn === columnId) {
      setSortDirection(prev => prev === 'asc' ? 'desc' : 'asc');
    } else {
      setSortColumn(columnId);
      setSortDirection('asc');
    }
  };

  const clearFilters = () => {
    setFilters({});
  };

  const cellPadding = compact ? 'p-1.5' : 'p-3';

  return (
    <div className="space-y-2">
      {/* Filter toggle */}
      {hasFilters && (
        <div className="flex items-center justify-between gap-2">
          <Button
            variant={showFilters ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowFilters(!showFilters)}
            className="gap-1.5"
          >
            <Filter className="w-3.5 h-3.5" />
            Filters
            {activeFilters.length > 0 && (
              <span className="ml-1 text-xs bg-primary-foreground text-primary rounded-full px-1.5">
                {activeFilters.length}
              </span>
            )}
          </Button>
          {activeFilters.length > 0 && (
            <Button variant="ghost" size="sm" onClick={clearFilters} className="gap-1 text-xs">
              <X className="w-3 h-3" />
              Clear
            </Button>
          )}
        </div>
      )}

      {/* Filter inputs */}
      {showFilters && hasFilters && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 p-3 bg-muted/50 rounded-lg">
          {columns.filter(c => c.filterable).map(column => (
            <div key={column.id} className="space-y-1">
              <label className="text-xs font-medium text-muted-foreground">
                {column.shortLabel || column.label}
              </label>
              <Input
                value={filters[column.id] || ''}
                onChange={(e) => setFilters(prev => ({ ...prev, [column.id]: e.target.value }))}
                placeholder={`Filter...`}
                className="h-8 text-sm"
              />
            </div>
          ))}
        </div>
      )}

      {/* Table */}
      <div className="rounded-lg border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50">
                {columns.map((column, idx) => (
                  <TableHead
                    key={column.id}
                    className={cn(
                      cellPadding,
                      column.sortable && 'cursor-pointer hover:bg-muted select-none',
                      stickyFirstColumn && idx === 0 && 'sticky left-0 bg-muted/50 z-10',
                      column.className
                    )}
                    style={{ width: column.width }}
                    onClick={() => handleSort(column.id)}
                  >
                    <div className="flex items-center gap-1">
                      <span className="whitespace-nowrap">{column.shortLabel || column.label}</span>
                      {column.sortable && sortColumn === column.id && (
                        sortDirection === 'asc' 
                          ? <ChevronUp className="w-3 h-3" /> 
                          : <ChevronDown className="w-3 h-3" />
                      )}
                    </div>
                  </TableHead>
                ))}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedData.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={columns.length} className="text-center py-8 text-muted-foreground">
                    {emptyMessage}
                  </TableCell>
                </TableRow>
              ) : (
                sortedData.map((item) => (
                  <TableRow
                    key={getRowKey(item)}
                    className={cn(
                      'hover:bg-muted/30',
                      onRowClick && 'cursor-pointer'
                    )}
                    onClick={() => onRowClick?.(item)}
                  >
                    {columns.map((column, idx) => (
                      <TableCell
                        key={column.id}
                        className={cn(
                          cellPadding,
                          'whitespace-nowrap',
                          stickyFirstColumn && idx === 0 && 'sticky left-0 bg-background z-10',
                          column.className
                        )}
                      >
                        {column.render ? column.render(item) : String(column.getValue(item) ?? '—')}
                      </TableCell>
                    ))}
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>

      <div className="text-xs text-muted-foreground">
        {filteredData.length} of {data.length} items
      </div>
    </div>
  );
}
