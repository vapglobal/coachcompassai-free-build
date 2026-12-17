import { playableVideoUrl } from '@/lib/mediaPlayback';
import React, { useRef, useState } from 'react';
import {
  Heart, Star, Trash2, Play, Image as ImageIcon, Volume2,
  Sparkles, Download, Copy, Crop, Pencil
} from 'lucide-react';
import { OptimizedMediaThumbnail } from '@/components/media/OptimizedMediaThumbnail';
import { FaceCropDialog } from '@/components/media/FaceCropDialog';
import { getMediaThumbnailUrl, getFullResUrl } from '@/lib/mediaImageUtils';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { isPlayerLinkedMedia } from '@/lib/stopwatch';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Share } from '@capacitor/share';
import { supabase } from '@/integrations/supabase/client';
import { privateMediaUrl } from '@/lib/privateMedia';
import { cn } from '@/lib/utils';
import { MediaItem, useMediaItems } from '@/hooks/useMediaItems';
import { useMediaAI } from '@/hooks/useMediaAI';
import { useDeviceType } from '@/hooks/useDeviceType';
import { toast } from 'sonner';
import { AssignMediaTeam } from '@/components/media/AssignMediaTeam';
import { MediaHighlightComposer } from '@/components/media/MediaHighlightComposer';
import { BrandedMediaFileActions } from '@/components/media/BrandedMediaFileActions';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Ellipsis } from 'lucide-react';
import { ContentShareAction } from '@/components/share/ContentShareAction';
import { aiAllowed } from '@/lib/aiConsent';
import { ReportProblem } from '@/components/report/ReportProblem';
import { format } from 'date-fns';

/** Lightbox image with Cloudinary→raw fallback */
function LightboxImage({ fileUrl, alt }: { fileUrl: string; alt: string }) {
  const [useFallback, setUseFallback] = useState(false);
  const src = useFallback ? fileUrl : getFullResUrl(fileUrl);
  return (
    <img
      src={src}
      alt={alt}
      className="max-w-full max-h-[42dvh] object-contain sm:max-h-[55dvh]"
      loading="eager"
      onError={() => { if (!useFallback) setUseFallback(true); }}
    />
  );
}

interface MediaGalleryProps {
  items: MediaItem[];
  viewMode?: 'grid' | 'timeline' | 'list';
  selectable?: boolean;
  selectedIds?: string[];
  onSelectionChange?: (ids: string[]) => void;
  /** Reuse the same menu and dialogs on a standalone share page, without a second thumbnail. */
  actionsOnly?: boolean;
  canEdit?: boolean;
  onItemSaved?: (item: MediaItem) => void;
}

export function MediaGallery({
  items, viewMode = 'grid', selectable = false,
  selectedIds = [], onSelectionChange, actionsOnly = false, canEdit = true, onItemSaved
}: MediaGalleryProps) {
  const deviceType = useDeviceType();
  const { toggleFavorite, toggleHighlight, deleteMedia, updateMedia } = useMediaItems({}, { loadItems: false });
  const { autoTag } = useMediaAI();
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);
  const [shareUrl, setShareUrl] = useState('');
  const [highlightItem, setHighlightItem] = useState<MediaItem | null>(null);
  const [shareItem, setShareItem] = useState<MediaItem | null>(null);
  const shareRequest = useRef(0);
  const viewerBody = useRef<HTMLDivElement>(null);
  const [preparingLink, setPreparingLink] = useState(false);
  const [draft, setDraft] = useState<{ file_name: string; caption: string; description: string } | null>(null);
  const [faceCropItem, setFaceCropItem] = useState<MediaItem | null>(null);
  const isMobile = deviceType === 'phone';

  const formatSize = (bytes: number | null) => {
    if (!bytes) return '';
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  if (items.length === 0) {
    return (
      <div className="text-center py-16">
        <ImageIcon className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
        <h3 className="text-lg font-semibold text-muted-foreground">No media yet</h3>
        <p className="text-sm text-muted-foreground/60">Upload photos or videos to get started</p>
      </div>
    );
  }

  const groupedByDate = items.reduce<Record<string, MediaItem[]>>((acc, item) => {
    const date = item.captured_at
      ? format(new Date(item.captured_at), 'yyyy-MM-dd')
      : format(new Date(item.created_at), 'yyyy-MM-dd');
    if (!acc[date]) acc[date] = [];
    acc[date].push(item);
    return acc;
  }, {});

  const toggleSelect = (id: string) => {
    if (!selectable || !onSelectionChange) return;
    onSelectionChange(
      selectedIds.includes(id) ? selectedIds.filter(i => i !== id) : [...selectedIds, id]
    );
  };

  const canLink = (item: MediaItem) => !!item.team_id &&
    item.source !== 'stopwatch' && ['image', 'video'].includes(item.file_type) &&
    ['team', 'public'].includes(item.visibility);

  const handleShare = async (item: MediaItem) => {
    const request = ++shareRequest.current;
    setShareItem(item);
    setShareUrl('');
    setPreparingLink(false);
    if (!canLink(item) || !item.team_id) return;
    setPreparingLink(true);
    try {
      const { data: member, error: membershipError } = await supabase.rpc('is_team_member', { _team_id: item.team_id });
      if (membershipError || member !== true) throw new Error('Team access required');
      const { data: team, error } = await supabase.from('teams')
        .select('id,name,sport,league_name,season,config,join_code,join_enabled').eq('id', item.team_id).single();
      if (error || !team) throw error;
      if (request === shareRequest.current) setShareUrl(privateMediaUrl(team, item));
    } catch {
      if (request === shareRequest.current) toast.error('Could not create a private link. Check your team access and try again.');
    } finally {
      if (request === shareRequest.current) setPreparingLink(false);
    }
  };

  const saveDetails = async (item: MediaItem) => {
    if (!draft?.file_name.trim()) return;
    try {
      const saved = await updateMedia.mutateAsync({
        id: item.id,
        updates: {
          file_name: draft.file_name.trim(),
          caption: draft.caption.trim() || null,
          description: draft.description.trim() || null,
        },
      });
      setSelectedItem(current => current?.id === saved.id ? saved : current);
      setDraft(null);
      onItemSaved?.(saved);
      toast.success('Media details saved');
    } catch {
      toast.error('Could not save media details. Check your edit access and try again.');
    }
  };

  const handleReTag = async (item: MediaItem) => {
    if (!(await aiAllowed('Photo tagging'))) return;
    autoTag.mutate({
      mediaId: item.id,
      imageUrl: item.file_url,
      fileName: item.file_name,
      fileType: item.file_type,
    });
    toast.success('Re-analyzing with AI...');
  };

  const renderActionMenu = (item: MediaItem) => (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button type="button" size="icon" variant="secondary" className={actionsOnly ? "h-11 w-auto gap-2 px-3" : "h-9 w-9"} aria-label={`Actions for ${item.file_name}`}>
          <Ellipsis className="h-5 w-5" />{actionsOnly && <span>Media actions</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onSelect={() => void handleShare(item)}>Share / copy link</DropdownMenuItem>
        {['image', 'video'].includes(item.file_type) && <DropdownMenuItem onSelect={() => setHighlightItem(item)}>
          Create highlight copy
        </DropdownMenuItem>}
        {canEdit && <DropdownMenuItem onSelect={() => {
          setSelectedItem(item);
          setDraft({file_name: item.file_name, caption: item.caption || '', description: item.description || ''});
        }}>Edit name and metadata</DropdownMenuItem>}
        {!item.team_id && item.visibility === 'team' && item.source !== 'stopwatch' &&
          <DropdownMenuItem onSelect={() => void handleShare(item)}>Assign to team</DropdownMenuItem>}
      </DropdownMenuContent>
    </DropdownMenu>
  );

  const renderThumbnail = (item: MediaItem) => (
    <div
      key={item.id}
      className={cn(
        "relative aspect-square rounded-lg overflow-hidden cursor-pointer group bg-muted",
        selectable && selectedIds.includes(item.id) && "ring-2 ring-primary ring-offset-2"
      )}
      onClick={() => selectable ? toggleSelect(item.id) : setSelectedItem(item)}
    >
      {item.file_type === 'image' ? (
        <OptimizedMediaThumbnail
          fileUrl={item.file_url}
          thumbnailUrl={item.thumbnail_url}
          fileType={item.file_type}
          alt={item.caption || item.file_name}
          size="sm"
          className="transition-transform group-hover:scale-105"
        />
      ) : item.file_type === 'video' ? (
        <div className="w-full h-full flex items-center justify-center bg-muted-foreground/10">
          <Play className="w-8 h-8 text-primary" />
        </div>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted-foreground/10">
          <Volume2 className="w-8 h-8 text-primary" />
        </div>
      )}

      {selectable && (
        <div className={cn(
          "absolute top-1 left-1 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-all",
          selectedIds.includes(item.id) ? "bg-primary border-primary" : "border-white/80 bg-black/30"
        )}>
          {selectedIds.includes(item.id) && <span className="text-primary-foreground text-[10px]">✓</span>}
        </div>
      )}

      <div className="absolute top-1 right-1 flex gap-0.5">
        {item.is_favorite && (
          <div className="w-5 h-5 rounded-full bg-destructive flex items-center justify-center">
            <Heart className="w-3 h-3 text-destructive-foreground fill-current" />
          </div>
        )}
        {item.is_highlight && (
          <div className="w-5 h-5 rounded-full bg-accent flex items-center justify-center">
            <Star className="w-3 h-3 text-accent-foreground fill-current" />
          </div>
        )}
        {item.ai_tags && item.ai_tags.length > 0 && (
          <div className="w-5 h-5 rounded-full bg-primary/80 flex items-center justify-center">
            <Sparkles className="w-3 h-3 text-primary-foreground" />
          </div>
        )}
      </div>

      <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-1.5">
        <p className="text-white text-[10px] truncate w-full">
          {item.ai_description || item.caption || item.file_name}
        </p>
      </div>
      {!selectable && (
        <div className="absolute bottom-1 right-1" onClick={event => event.stopPropagation()}>
          {renderActionMenu(item)}
        </div>
      )}
    </div>
  );

  return (
    <>
      {actionsOnly ? renderActionMenu(items[0]) : viewMode === 'timeline' ? (
        <div className="space-y-6">
          {Object.entries(groupedByDate)
            .sort(([a], [b]) => b.localeCompare(a))
            .map(([date, dateItems]) => (
              <div key={date}>
                <h3 className="text-sm font-semibold text-muted-foreground mb-3 sticky top-0 bg-background/90 backdrop-blur-sm py-1 z-10">
                  {format(new Date(date), 'EEEE, MMMM d, yyyy')}
                  <Badge variant="secondary" className="ml-2">{dateItems.length}</Badge>
                </h3>
                <div className={cn("grid gap-2", isMobile ? "grid-cols-3" : "grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8")}>
                  {dateItems.map(renderThumbnail)}
                </div>
              </div>
            ))}
        </div>
      ) : (
        <div className={cn("grid gap-2", isMobile ? "grid-cols-3" : "grid-cols-4 sm:grid-cols-5 md:grid-cols-6 lg:grid-cols-8")}>
          {items.map(renderThumbnail)}
        </div>
      )}

      {/* Lightbox */}
      <Dialog open={!!selectedItem} onOpenChange={(open) => { if (!open) { setSelectedItem(null); setDraft(null); } }}>
        <DialogContent className="flex max-h-[90dvh] max-w-4xl flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="sr-only">
            <DialogTitle>{selectedItem?.caption || selectedItem?.file_name || 'Media'}</DialogTitle>
          </DialogHeader>
          {selectedItem && (
            <>
              <div className="flex shrink-0 flex-wrap gap-2 border-b px-3 py-2 pr-12">
                <ContentShareAction size="sm" data-testid={selectedItem.source !== 'stopwatch' && ['image', 'video'].includes(selectedItem.file_type) ? 'media-share' : undefined}
                  disabled={preparingLink} onClick={() => void handleShare(selectedItem)} />
                <Button size="sm" variant="outline" onClick={() => {
                  setDraft({
                    file_name: selectedItem.file_name,
                    caption: selectedItem.caption || '',
                    description: selectedItem.description || '',
                  });
                  if (viewerBody.current) viewerBody.current.scrollTop = 0;
                }}><Pencil className="mr-2 w-4 h-4" /> Edit details</Button>
              </div>
              <div ref={viewerBody} className="min-h-0 overflow-y-auto overscroll-contain">
                {draft && (
                  <form className="space-y-2 p-3" onSubmit={event => { event.preventDefault(); void saveDetails(selectedItem); }}>
                    <label className="block text-sm">Name<Input value={draft.file_name} required maxLength={250} onChange={e => setDraft({ ...draft, file_name: e.target.value })} /></label>
                    <label className="block text-sm">Caption<Input value={draft.caption} maxLength={500} onChange={e => setDraft({ ...draft, caption: e.target.value })} /></label>
                    <label className="block text-sm">Description<Textarea value={draft.description} maxLength={4000} onChange={e => setDraft({ ...draft, description: e.target.value })} /></label>
                    <div className="flex gap-2">
                      <Button size="sm" type="submit" disabled={updateMedia.isPending || !draft.file_name.trim()}>Save details</Button>
                      <Button size="sm" type="button" variant="ghost" onClick={() => setDraft(null)}>Cancel</Button>
                    </div>
                  </form>
                )}
                <div className="relative flex items-center justify-center overflow-hidden bg-black">
                  {selectedItem.file_type === 'image' ? (
                    <LightboxImage
                      fileUrl={selectedItem.file_url}
                      alt={selectedItem.caption || selectedItem.file_name}
                    />
                  ) : selectedItem.file_type === 'video' ? (
                    <video src={playableVideoUrl(selectedItem.file_url)} controls playsInline className="max-h-[42dvh] max-w-full object-contain sm:max-h-[55dvh]" />
                  ) : (
                    <audio src={selectedItem.file_url} controls className="w-full max-w-md" />
                  )}
                  <div className="absolute top-3 left-3 flex gap-1">
                    {selectedItem.is_highlight && <Badge className="bg-accent text-accent-foreground text-xs">⭐ Highlight</Badge>}
                    {selectedItem.is_favorite && <Badge className="bg-destructive text-destructive-foreground text-xs">♥ Favorite</Badge>}
                    {selectedItem.media_category !== 'general' && (
                      <Badge variant="secondary" className="text-xs capitalize">{selectedItem.media_category}</Badge>
                    )}
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <h3 className="font-semibold break-words">{selectedItem.file_name}</h3>
                      {selectedItem.caption && <p className="break-words whitespace-pre-wrap">{selectedItem.caption}</p>}
                      {selectedItem.description && <p className="break-words whitespace-pre-wrap text-sm text-muted-foreground">{selectedItem.description}</p>}
                      {selectedItem.ai_description && (
                        <p className="text-xs text-muted-foreground mt-1">{selectedItem.ai_description}</p>
                      )}
                      <p className="text-xs text-muted-foreground mt-1">
                        {selectedItem.captured_at
                          ? format(new Date(selectedItem.captured_at), 'MMM d, yyyy h:mm a')
                          : format(new Date(selectedItem.created_at), 'MMM d, yyyy')}
                        {selectedItem.file_size_bytes && ` • ${formatSize(selectedItem.file_size_bytes)}`}
                        {selectedItem.source !== 'upload' && ` • ${selectedItem.source}`}
                      </p>
                      {selectedItem.ai_tags && selectedItem.ai_tags.length > 0 && (
                        <div className="flex flex-wrap gap-1 mt-2">
                          {selectedItem.ai_tags.map(tag => (
                            <Badge key={tag} variant="outline" className="text-xs">{tag}</Badge>
                          ))}
                        </div>
                      )}
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-1">
                      <Button size="icon" variant={selectedItem.is_favorite ? 'default' : 'ghost'} onClick={() => toggleFavorite.mutate({ id: selectedItem.id, isFavorite: selectedItem.is_favorite })}>
                        <Heart className={cn("w-4 h-4", selectedItem.is_favorite && "fill-current")} />
                      </Button>
                      <Button size="icon" variant={selectedItem.is_highlight ? 'default' : 'ghost'} onClick={() => toggleHighlight.mutate({ id: selectedItem.id, isHighlight: selectedItem.is_highlight })}>
                        <Star className={cn("w-4 h-4", selectedItem.is_highlight && "fill-current")} />
                      </Button>
                      <Button size="icon" variant="ghost" onClick={() => handleReTag(selectedItem)} title="Re-analyze with AI">
                        <Sparkles className="w-4 h-4" />
                      </Button>
                      {selectedItem.file_type === 'image' && (
                        <Button size="icon" variant="ghost" onClick={() => { setFaceCropItem(selectedItem); setSelectedItem(null); }} title="Tag face from this photo">
                          <Crop className="w-4 h-4" />
                        </Button>
                      )}
                      {isPlayerLinkedMedia(selectedItem) && (
                        <Button size="icon" variant="ghost" onClick={() => void handleShare(selectedItem)} aria-label="Save a copy to this device" data-testid="media-download-only">
                          <Download className="w-4 h-4" />
                        </Button>
                      )}
                      {!actionsOnly && (
                        <Button size="icon" variant="ghost" className="text-destructive" onClick={() => { deleteMedia.mutate(selectedItem.id); setSelectedItem(null); toast.success('Deleted'); }}>
                          <Trash2 className="w-4 h-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <ReportProblem target={{ contentType: 'media', contentId: selectedItem.id, teamId: selectedItem.team_id }} />
                </div>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!shareItem} onOpenChange={(open) => {
        if (!open) { ++shareRequest.current; setShareUrl(''); setShareItem(null); setPreparingLink(false); }
      }}>
        <DialogContent className="max-h-[90dvh] max-w-sm overflow-y-auto">
          <DialogHeader><DialogTitle>Share media</DialogTitle></DialogHeader>
          {preparingLink && <p role="status" className="text-sm text-muted-foreground">Preparing team link…</p>}
          {shareUrl && (
            <>
              <p className="text-sm text-muted-foreground">Only signed-in members of this team can open this link.</p>
              <Input aria-label="Private CoachCompass link" readOnly value={shareUrl} onFocus={event => event.currentTarget.select()} />
              <div className="flex flex-wrap gap-2">
                <Button onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(shareUrl);
                    toast.success('CoachCompass link copied');
                  } catch { toast.error('Select and copy the link above'); }
                }}><Copy className="mr-2 w-4 h-4" /> Copy link</Button>
                <ContentShareAction label="Share link" variant="outline" onClick={async () => {
                  try { await Share.share({ title: 'Powered by Coach Compass', url: shareUrl }); }
                  catch { /* The copy field stays available. */ }
                }} />
              </div>
            </>
          )}
          {shareItem && ['image', 'video'].includes(shareItem.file_type) && (
            <BrandedMediaFileActions key={shareItem.id} item={shareItem}
              downloadOnly={isPlayerLinkedMedia(shareItem) || !['team', 'public'].includes(shareItem.visibility)} />
          )}
          {shareItem && !shareItem.team_id && shareItem.visibility === 'team' &&
            shareItem.source !== 'stopwatch' && ['image', 'video'].includes(shareItem.file_type) && (
              <AssignMediaTeam key={shareItem.id} item={shareItem} onSaved={saved => {
                setSelectedItem(current => current?.id === saved.id ? saved : current);
                void handleShare(saved);
              }} />
            )}
          {shareItem && !['image', 'video'].includes(shareItem.file_type) && (
            <p className="text-sm text-muted-foreground">Sharing is currently available for photos and videos.</p>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!highlightItem} onOpenChange={open => { if (!open) setHighlightItem(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
          <DialogHeader><DialogTitle>Create highlight copy</DialogTitle></DialogHeader>
          {highlightItem && <MediaHighlightComposer key={highlightItem.id} item={highlightItem} />}
        </DialogContent>
      </Dialog>

      {/* Face Crop Dialog */}
      {faceCropItem && (
        <FaceCropDialog
          open={!!faceCropItem}
          onOpenChange={(open) => { if (!open) setFaceCropItem(null); }}
          imageUrl={faceCropItem.file_url}
          imageName={faceCropItem.file_name}
          mediaId={faceCropItem.id}
        />
      )}
    </>
  );
}
