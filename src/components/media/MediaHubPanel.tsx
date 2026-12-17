import React, { useState } from 'react';
import { MediaUploadZone } from '@/components/media/MediaUploadZone';
import { MediaGallery } from '@/components/media/MediaGallery';
import { NLMediaSearch } from '@/components/media/NLMediaSearch';
import { CollectionManager } from '@/components/media/CollectionManager';
import { FaceTaggingPanel } from '@/components/media/FaceTaggingPanel';
import { useMediaItems, MediaFilters, MediaItem } from '@/hooks/useMediaItems';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import {
  Camera, Image, Video, Music, Search, LayoutGrid, Clock, Heart, Star,
  Upload, Package, Sparkles, FolderOpen, CheckSquare, X, Film
} from 'lucide-react';
import { useDeviceType } from '@/hooks/useDeviceType';
import { cn } from '@/lib/utils';

export function MediaHubPanel() {
  const deviceType = useDeviceType();
  const isMobile = deviceType === 'phone';

  const [activeTab, setActiveTab] = useState('all');
  const [viewMode, setViewMode] = useState<'grid' | 'timeline'>('timeline');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [showUpload, setShowUpload] = useState(false);
  const [selectMode, setSelectMode] = useState(false);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [nlResults, setNlResults] = useState<MediaItem[] | null>(null);
  const [activeSection, setActiveSection] = useState<'gallery' | 'collections' | 'faces'>('gallery');

  const filters: MediaFilters = {
    fileType: activeTab === 'all' || activeTab === 'highlights' || activeTab === 'favorites' ? undefined : activeTab,
    category: categoryFilter,
    searchQuery: searchQuery || undefined,
    isHighlight: activeTab === 'highlights' ? true : undefined,
    isFavorite: activeTab === 'favorites' ? true : undefined,
  };

  const { mediaItems, isLoading } = useMediaItems(filters);
  const displayItems = nlResults || mediaItems;
  const stats = {
    total: mediaItems.length,
    photos: mediaItems.filter(m => m.file_type === 'image').length,
    videos: mediaItems.filter(m => m.file_type === 'video').length,
    highlights: mediaItems.filter(m => m.is_highlight).length,
    aiTagged: mediaItems.filter(m => m.ai_tags && m.ai_tags.length > 0).length,
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Camera className="w-6 h-6 text-primary" />
          <div>
            <h2 className="text-lg font-bold">Media Hub</h2>
            <p className="text-xs text-muted-foreground">
              {stats.total} items • {stats.photos} photos • {stats.videos} videos
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button
            variant={selectMode ? 'default' : 'outline'}
            size="icon"
            onClick={() => { setSelectMode(!selectMode); setSelectedIds([]); }}
          >
            <CheckSquare className="w-4 h-4" />
          </Button>
          <Button
            variant={showUpload ? 'default' : 'outline'}
            size="icon"
            onClick={() => setShowUpload(!showUpload)}
          >
            <Upload className="w-4 h-4" />
          </Button>
          <Button variant="outline" size="icon" onClick={() => setViewMode(viewMode === 'grid' ? 'timeline' : 'grid')}>
            {viewMode === 'grid' ? <Clock className="w-4 h-4" /> : <LayoutGrid className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Selection Actions */}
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
      {showUpload && <MediaUploadZone onUploadComplete={() => setShowUpload(false)} />}

      {/* AI Search */}
      <NLMediaSearch onResults={(items) => setNlResults(items)} onClear={() => setNlResults(null)} />

      {/* Filters */}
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

      {/* Section Toggle */}
      <div className="flex gap-2 border-b">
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
          <Tabs value={activeTab} onValueChange={setActiveTab}>
            <TabsList className={cn("w-full justify-start overflow-x-auto", isMobile ? "h-9" : "")}>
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
    </div>
  );
}
