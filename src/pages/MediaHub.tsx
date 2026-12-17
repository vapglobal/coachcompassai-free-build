import React, { useState } from 'react';
import { Header } from '@/components/Header';
import { AdminSidebar } from '@/components/AdminSidebar';
import { MediaUploadZone } from '@/components/media/MediaUploadZone';
import { MediaGallery } from '@/components/media/MediaGallery';
import { NLMediaSearch } from '@/components/media/NLMediaSearch';
import { CollectionManager } from '@/components/media/CollectionManager';
import { useMediaItems, MediaFilters, MediaItem } from '@/hooks/useMediaItems';
import { useAuth } from '@/contexts/AuthContext';
import { useTeams } from '@/hooks/useTeams';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Navigate, useSearchParams } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Camera, Image, Video, Music, Search, LayoutGrid, Clock, Heart, Star,
  Upload, Package, Sparkles, FolderOpen, CheckSquare, X, Film
} from 'lucide-react';
import { FaceTaggingPanel } from '@/components/media/FaceTaggingPanel';
import { useDeviceType } from '@/hooks/useDeviceType';
import { cn } from '@/lib/utils';
import { mediaDivision } from '@/lib/privateMedia';

export default function MediaHub() {
  const { user, isLoading: authLoading } = useAuth();
  const deviceType = useDeviceType();
  const isMobile = deviceType === 'phone';
  const [searchParams, setSearchParams] = useSearchParams();
  const { teams } = useTeams();
  const teamFilter = searchParams.get('team') || '';
  const divisionFilter = searchParams.get('division') || '';
  const subdivisionFilter = searchParams.get('subdivision') || '';
  const byTeam = new Map(teams.map(team => [team.id, mediaDivision(team.config)]));
  const divisions = [...new Set([...byTeam.values()].map(value => value.division).filter(Boolean))].sort();
  const subdivisions = [...new Set([...byTeam.values()]
    .filter(value => !divisionFilter || value.division === divisionFilter)
    .map(value => value.subdivision).filter(Boolean))].sort();
  const playerFilter = searchParams.getAll('player');
  const dateFilter = searchParams.get('date') || '';
  const monthFilter = searchParams.get('month') || '';
  const yearFilter = searchParams.get('year') || '';
  const weekendFilter = searchParams.get('weekend') === '1';
  const opponentFilter = searchParams.get('opponent') || '';
  const sourceFilter = searchParams.get('source') || '';
  const scheduledFilter = searchParams.get('scheduled') || '';
  const setFilter = (key: string, values: string[]) => {
    const params = new URLSearchParams(searchParams);
    params.delete(key);
    for (const value of values.filter(Boolean)) params.append(key, value);
    if (key === 'team') params.delete('player');
    if (key === 'division') params.delete('subdivision');
    setSearchParams(params, {replace: true});
  };
  const { data: playerOptions = [] } = useQuery({
    queryKey: ['media-filter-players', user?.id, teamFilter],
    enabled: !!user && !!teamFilter && teamFilter !== 'unassigned',
    queryFn: async () => {
      const {data, error} = await supabase.from('players').select('id,name,last_name').eq('team_id', teamFilter).order('name');
      if (error) throw error;
      return data;
    },
  });
  const calendarEvent = searchParams.get('calendarEvent') ?? undefined;
  const calendarTeam = searchParams.get('calendarTeam') ?? undefined;

  const [activeTab, setActiveTab] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showUpload, setShowUpload] = useState(!!calendarEvent);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nlResults, setNlResults] = useState<MediaItem[] | null>(null);
  const [activeSection, setActiveSection] = useState<'gallery' | 'collections' | 'faces'>('gallery');

  const filters: MediaFilters = {
    includeContext: true,
    fileType: activeTab === 'all' || activeTab === 'highlights' || activeTab === 'favorites' ? undefined : activeTab,
    category: categoryFilter,
    searchQuery: searchQuery || undefined,
    isHighlight: activeTab === 'highlights' ? true : undefined,
    isFavorite: activeTab === 'favorites' ? true : undefined,
  };

  const { mediaItems, isLoading } = useMediaItems(filters);

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) return <Navigate to="/auth" replace />;

  const displayItems = (nlResults
    ? mediaItems.filter(item => nlResults.some(result => result.id === item.id))
    : mediaItems).filter(item => {
      if (teamFilter && (item.team_id || 'unassigned') !== teamFilter) return false;
      const scope = item.team_id ? byTeam.get(item.team_id) : undefined;
      if (divisionFilter && scope?.division !== divisionFilter) return false;
      if (subdivisionFilter && scope?.subdivision !== subdivisionFilter) return false;
      if (playerFilter.length && !playerFilter.some(id => item.player_ids?.includes(id))) return false;
      const date = new Date(item.captured_at || item.created_at);
      const localDate = Number.isFinite(date.getTime())
        ? [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-')
        : '';
      if (dateFilter && localDate !== dateFilter) return false;
      if (monthFilter && !localDate.startsWith(monthFilter + '-')) return false;
      if (yearFilter.length === 4 && !localDate.startsWith(yearFilter + '-')) return false;
      if (weekendFilter && ![0, 6].includes(date.getDay())) return false;
      if (sourceFilter && (item.source || 'unknown') !== sourceFilter) return false;
      if (scheduledFilter === 'yes' && !item.season_calendar_id) return false;
      if (scheduledFilter === 'no' && item.season_calendar_id) return false;
      const opponents = [item.games?.opponent_name, item.season_calendar?.home_team, item.season_calendar?.away_team];
      if (opponentFilter.trim() && !opponents.some(name => name?.toLowerCase().includes(opponentFilter.trim().toLowerCase()))) return false;
      return true;
    });
  const sources = [...new Set(mediaItems.map(item => item.source || 'unknown'))].sort();
  const stats = {
    total: mediaItems.length,
    photos: mediaItems.filter(m => m.file_type === 'image').length,
    videos: mediaItems.filter(m => m.file_type === 'video').length,
    highlights: mediaItems.filter(m => m.is_highlight).length,
    aiTagged: mediaItems.filter(m => m.ai_tags && m.ai_tags.length > 0).length,
  };

  return (
    <div className="min-h-screen bg-background overflow-x-clip">
      <Header />
      <div className="flex">
        <AdminSidebar />
        <main className="flex-1 min-w-0 container py-4 space-y-4">
          {/* Header */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Camera className="w-7 h-7 text-primary" />
              <div>
                <h1 className="text-xl font-bold">Media Hub</h1>
                <p className="text-xs text-muted-foreground">
                  {stats.total} items • {stats.photos} photos • {stats.videos} videos • {stats.aiTagged} AI-tagged
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <Button
                variant={selectMode ? 'default' : 'outline'}
                size={isMobile ? 'icon' : 'default'}
                onClick={() => { setSelectMode(!selectMode); setSelectedIds([]); }}
              >
                <CheckSquare className="w-4 h-4" />
                {!isMobile && <span className="ml-1">{selectMode ? `${selectedIds.length} selected` : 'Select'}</span>}
              </Button>
              <Button
                variant={showUpload ? 'default' : 'outline'}
                size={isMobile ? 'icon' : 'default'}
                onClick={() => setShowUpload(!showUpload)}
              >
                <Upload className="w-4 h-4" />
                {!isMobile && <span className="ml-1">Upload</span>}
              </Button>
              <Button variant="outline" size="icon" onClick={() => setViewMode(viewMode === 'grid' ? 'timeline' : 'grid')}>
                {viewMode === 'grid' ? <Clock className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
              </Button>
            </div>
          </div>

          {/* Selection Actions Bar */}
          {selectMode && selectedIds.length > 0 && (
            <div className="flex items-center gap-2 p-2 rounded-lg bg-primary/10 border border-primary/20">
              <Badge variant="default">{selectedIds.length} selected</Badge>
              <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => setSelectedIds([])}>
                <X className="w-3 h-3 mr-1" /> Clear
              </Button>
              <div className="ml-auto">
                <Button size="sm" className="h-7 text-xs gap-1" onClick={() => setActiveSection('collections')}>
                  <Package className="w-3 h-3" /> Create Package
                </Button>
              </div>
            </div>
          )}

          {/* Upload Zone */}
          {showUpload && (
            <MediaUploadZone initialCalendarEvent={calendarEvent} initialCalendarTeam={calendarTeam} onUploadComplete={() => setShowUpload(false)} />
          )}

          {/* AI Natural Language Search */}
          <NLMediaSearch
            onResults={(items) => setNlResults(items)}
            onClear={() => setNlResults(null)}
          />

          {/* Standard Filters */}
          <div className="flex gap-2 items-center flex-wrap">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Filter by name, caption, tags..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <Select value={categoryFilter} onValueChange={setCategoryFilter}>
              <SelectTrigger className="w-[140px] h-9">
                <SelectValue placeholder="Category" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Categories</SelectItem>
                <SelectItem value="action">Action</SelectItem>
                <SelectItem value="celebration">Celebration</SelectItem>
                <SelectItem value="team">Team</SelectItem>
                <SelectItem value="portrait">Portrait</SelectItem>
                <SelectItem value="practice">Practice</SelectItem>
                <SelectItem value="game">Game</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <details className="rounded-lg border p-3">
            <summary className="cursor-pointer text-sm font-semibold">More filters</summary>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3 [&_select]:h-9 [&_select]:w-full [&_select]:rounded-md [&_select]:border [&_select]:bg-background [&_select]:px-2">
              <label>Team<select value={teamFilter} onChange={event => setFilter('team', [event.target.value])}>
                <option value="">All teams</option><option value="unassigned">Unassigned</option>
                {teams.map(team => <option value={team.id} key={team.id}>{team.name}</option>)}
              </select></label>
              {(divisions.length > 0 || divisionFilter) && <label>Division
                <select value={divisionFilter} onChange={event => setFilter('division', [event.target.value])}>
                  <option value="">All divisions</option>
                  {[...new Set([...divisions, divisionFilter].filter(Boolean))].map(division =>
                    <option key={division} value={division}>{division.replace(/-/g, ' ')}</option>)}
                </select>
              </label>}
              {(subdivisions.length > 0 || subdivisionFilter) && <label>Subdivision
                <select value={subdivisionFilter} onChange={event => setFilter('subdivision', [event.target.value])}>
                  <option value="">All subdivisions</option>
                  {[...new Set([...subdivisions, subdivisionFilter].filter(Boolean))].map(subdivision =>
                    <option key={subdivision} value={subdivision}>{subdivision.replace(/-/g, ' ')}</option>)}
                </select>
              </label>}
              {playerOptions.length > 0 && <details className="rounded border p-2"><summary>Players ({playerFilter.length})</summary>
                <div className="max-h-36 space-y-1 overflow-y-auto pt-1">
                  {playerOptions.map(player => <label key={player.id} className="flex items-center gap-2">
                    <input type="checkbox" checked={playerFilter.includes(player.id)} onChange={event =>
                      setFilter('player', event.target.checked ? [...playerFilter, player.id] : playerFilter.filter(id => id !== player.id))} />
                    {[player.name, player.last_name].filter(Boolean).join(' ')}
                  </label>)}
                </div>
              </details>}
              <label>Day<Input type="date" value={dateFilter} onChange={event => setFilter('date', [event.target.value])} className="h-9" /></label>
              <label>Month<Input type="month" value={monthFilter} onChange={event => setFilter('month', [event.target.value])} className="h-9" /></label>
              <label>Year<Input inputMode="numeric" maxLength={4} value={yearFilter} onChange={event => setFilter('year', [event.target.value.replace(/[^0-9]/g, '')])} className="h-9" /></label>
              <label>Opponent<Input value={opponentFilter} onChange={event => setFilter('opponent', [event.target.value])} className="h-9" /></label>
              <label>Source<select value={sourceFilter} onChange={event => setFilter('source', [event.target.value])}>
                <option value="">All sources</option>{sources.map(source => <option key={source} value={source}>{source.replace(/_/g, ' ')}</option>)}
              </select></label>
              <label>Calendar<select value={scheduledFilter} onChange={event => setFilter('scheduled', [event.target.value])}>
                <option value="">Any item</option><option value="yes">Linked to an event</option><option value="no">No linked event</option>
              </select></label>
              <label className="flex items-center gap-2"><input type="checkbox" checked={weekendFilter} onChange={event => setFilter('weekend', event.target.checked ? ['1'] : [])} /> Weekends only</label>
            </div>
          </details>
          <div className="flex flex-wrap gap-2 border-b">
            <Button
              variant="ghost"
              className={cn("rounded-none border-b-2 px-4", activeSection === 'gallery' ? 'border-primary' : 'border-transparent')}
              onClick={() => setActiveSection('gallery')}
            >
              <Image className="w-4 h-4 mr-2" /> Gallery
            </Button>
            <Button
              variant="ghost"
              className={cn("rounded-none border-b-2 px-4", activeSection === 'collections' ? 'border-primary' : 'border-transparent')}
              onClick={() => setActiveSection('collections')}
            >
              <Film className="w-4 h-4 mr-2" /> Collections
            </Button>
            <Button
              variant="ghost"
              className={cn("rounded-none border-b-2 px-4", activeSection === 'faces' ? 'border-primary' : 'border-transparent')}
              onClick={() => setActiveSection('faces')}
            >
              <Sparkles className="w-4 h-4 mr-2" /> Face Tags
            </Button>
          </div>

          {activeSection === 'gallery' ? (
            <>
              {/* Tab Navigation */}
              <Tabs value={activeTab} onValueChange={setActiveTab}>
                <TabsList className="h-auto w-full flex-wrap justify-start gap-1">
                  <TabsTrigger value="all" className="gap-1"><LayoutGrid className="w-3.5 h-3.5" /> All</TabsTrigger>
                  <TabsTrigger value="image" className="gap-1"><Image className="w-3.5 h-3.5" /> Photos</TabsTrigger>
                  <TabsTrigger value="video" className="gap-1"><Video className="w-3.5 h-3.5" /> Videos</TabsTrigger>
                  <TabsTrigger value="audio" className="gap-1"><Music className="w-3.5 h-3.5" /> Audio</TabsTrigger>
                  <TabsTrigger value="highlights" className="gap-1"><Star className="w-3.5 h-3.5" /> Highlights</TabsTrigger>
                  <TabsTrigger value="favorites" className="gap-1"><Heart className="w-3.5 h-3.5" /> Favorites</TabsTrigger>
                </TabsList>
                <TabsContent value={activeTab} className="mt-4">
                  {isLoading ? (
                    <div className="flex items-center justify-center py-20">
                      <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                    </div>
                  ) : (
                    <MediaGallery
                      items={displayItems}
                      viewMode={viewMode}
                      selectable={selectMode}
                      selectedIds={selectedIds}
                      onSelectionChange={setSelectedIds}
                    />
                  )}
                </TabsContent>
              </Tabs>

              {nlResults && (
                <p className="text-xs text-muted-foreground text-center">
                  Showing {nlResults.length} AI search results •{' '}
                  <button className="text-primary underline" onClick={() => setNlResults(null)}>
                    Clear search
                  </button>
                </p>
              )}
            </>
          ) : activeSection === 'collections' ? (
            <CollectionManager
              selectedMediaIds={selectedIds}
              onClearSelection={() => { setSelectedIds([]); setSelectMode(false); }}
            />
          ) : (
            <FaceTaggingPanel />
          )}
        </main>
      </div>
    </div>
  );
}
