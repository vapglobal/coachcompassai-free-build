import React, { useState } from 'react';
import { Search, Sparkles, X, Loader2 } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useMediaAI } from '@/hooks/useMediaAI';
import { MediaItem } from '@/hooks/useMediaItems';
import { toast } from 'sonner';
import { notifyAiBlocked } from '@/lib/aiConsent';

interface NLMediaSearchProps {
  onResults: (items: MediaItem[]) => void;
  onClear: () => void;
}

export function NLMediaSearch({ onResults, onClear }: NLMediaSearchProps) {
  const { nlSearch } = useMediaAI();
  const [query, setQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [activeFilters, setActiveFilters] = useState<Record<string, any> | null>(null);

  const handleSearch = async () => {
    if (!query.trim()) return;
    setIsSearching(true);
    try {
      const result = await nlSearch.mutateAsync(query.trim());
      setActiveFilters(result.filters);
      onResults(result.results);
      if (result.results.length === 0) {
        toast.info('No media matched your search');
      }
    } catch (err: any) {
      if (notifyAiBlocked(err)) return;
      toast.error(err.message);
    } finally {
      setIsSearching(false);
    }
  };

  const handleClear = () => {
    setQuery('');
    setActiveFilters(null);
    onClear();
  };

  const examples = [
    "highlight photos from the last game",
    "all videos with celebrations",
    "team photos from practice",
    "defense action shots",
  ];

  return (
    <div className="space-y-2">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Sparkles className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary" />
          <Input
            placeholder="Search with natural language... e.g. 'highlight photos from last game'"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSearch()}
            className="pl-9 h-9 pr-20"
          />
          {query && (
            <Button
              size="sm"
              variant="ghost"
              className="absolute right-12 top-1/2 -translate-y-1/2 h-6 w-6 p-0"
              onClick={handleClear}
            >
              <X className="w-3 h-3" />
            </Button>
          )}
          <Button
            size="sm"
            className="absolute right-1 top-1/2 -translate-y-1/2 h-7"
            onClick={handleSearch}
            disabled={isSearching || !query.trim()}
          >
            {isSearching ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
          </Button>
        </div>
      </div>

      {/* Quick examples */}
      {!activeFilters && !query && (
        <div className="flex flex-wrap gap-1">
          {examples.map(ex => (
            <Badge
              key={ex}
              variant="outline"
              className="text-[10px] cursor-pointer hover:bg-primary/10 transition-colors"
              onClick={() => { setQuery(ex); }}
            >
              {ex}
            </Badge>
          ))}
        </div>
      )}

      {/* Active AI filters */}
      {activeFilters && (
        <div className="flex items-center gap-2 flex-wrap">
          <span className="text-xs text-muted-foreground">AI filters:</span>
          {Object.entries(activeFilters).map(([key, value]) => {
            if (!value || (Array.isArray(value) && value.length === 0)) return null;
            return (
              <Badge key={key} variant="secondary" className="text-xs">
                {key}: {Array.isArray(value) ? value.join(', ') : String(value)}
              </Badge>
            );
          })}
          <Button variant="ghost" size="sm" className="h-5 text-xs" onClick={handleClear}>
            Clear
          </Button>
        </div>
      )}
    </div>
  );
}
