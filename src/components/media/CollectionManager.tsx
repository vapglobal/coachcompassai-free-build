import React, { useState } from 'react';
import { Plus, Play, Trash2, Eye, DollarSign, Film, Users, User, Trophy, Loader2, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { useMediaCollections, MediaCollection } from '@/hooks/useMediaCollections';
import { useAuth } from '@/contexts/AuthContext';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { MediaHighlightComposer } from '@/components/media/MediaHighlightComposer';
import type { MediaItem } from '@/hooks/useMediaItems';
import { toast } from 'sonner';
import { notifyAiBlocked } from '@/lib/aiConsent';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface CollectionManagerProps {
  selectedMediaIds?: string[];
  onClearSelection?: () => void;
}

export function CollectionManager({ selectedMediaIds = [], onClearSelection }: CollectionManagerProps) {
  const { user, isAdmin, isCoach } = useAuth();
  const { collections, isLoading, createCollection, deleteCollection, generateMontage, publishCollection, updatePricing } = useMediaCollections();
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [collectionType, setCollectionType] = useState('album');
  const [priceDialogId, setPriceDialogId] = useState<string | null>(null);
  const [price, setPrice] = useState('');

  const [highlightCollection, setHighlightCollection] = useState<MediaCollection | null>(null);
  const [highlightMediaId, setHighlightMediaId] = useState('');
  const { data: highlightItems = [], isPending: loadingHighlights, isError: highlightsError } = useQuery({
    queryKey: ['collection-highlight-items', user?.id, highlightCollection?.id],
    enabled: !!user && !!highlightCollection,
    queryFn: async () => {
      if (!user || !highlightCollection) return [];
      const { id, team_id, created_by } = highlightCollection;
      if (team_id) {
        const {data, error} = await supabase.rpc('is_team_member', {_team_id: team_id});
        if (error || data !== true) throw new Error('Team access is required.');
      } else if (created_by !== user.id) {
        return [];
      }
      const {data, error} = await supabase.from('media_collection_items').select('media_items(*)')
        .eq('collection_id', id).order('display_order').limit(100);
      if (error) throw error;
      return data.flatMap(row => {
        const item = row.media_items as MediaItem | null;
        if (!item || !['image', 'video'].includes(item.file_type)) return [];
        return (team_id ? item.team_id === team_id : item.uploaded_by === user.id) ? [item] : [];
      });
    },
  });
  const activeHighlight = highlightItems.find(item => item.id === highlightMediaId) || highlightItems[0];

  const handleCreate = async () => {
    if (!name.trim()) { toast.error('Name required'); return; }
    try {
      await createCollection.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        collectionType,
        mediaIds: selectedMediaIds,
      });
      toast.success(`Created "${name}" with ${selectedMediaIds.length} items`);
      setCreateOpen(false);
      setName('');
      setDescription('');
      onClearSelection?.();
    } catch (err: any) {
      toast.error(err.message);
    }
  };

  const handleGenerateMontage = async (id: string) => {
    try {
      await generateMontage.mutateAsync(id);
      toast.success('Montage generation started!');
    } catch (err: any) {
      if (notifyAiBlocked(err)) return;
      toast.error(err.message);
    }
  };

  const typeIcon = (type: string) => {
    switch (type) {
      case 'highlight_reel': return <Film className="w-4 h-4" />;
      case 'player_package': return <User className="w-4 h-4" />;
      case 'team_package': return <Users className="w-4 h-4" />;
      case 'season_package': return <Trophy className="w-4 h-4" />;
      default: return <Play className="w-4 h-4" />;
    }
  };

  const statusColor = (status: string) => {
    switch (status) {
      case 'ready': return 'bg-green-500/20 text-green-700';
      case 'processing': return 'bg-yellow-500/20 text-yellow-700';
      default: return 'bg-muted text-muted-foreground';
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold">Collections & Packages</h3>
        <Dialog open={createOpen} onOpenChange={setCreateOpen}>
          <DialogTrigger asChild>
            <Button size="sm" className="gap-1">
              <Plus className="w-3 h-3" />
              {selectedMediaIds.length > 0 ? `Create from ${selectedMediaIds.length} selected` : 'New Collection'}
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Create Collection</DialogTitle>
            </DialogHeader>
            <div className="space-y-3">
              <Input placeholder="Collection name" value={name} onChange={e => setName(e.target.value)} />
              <Textarea placeholder="Description (optional)" value={description} onChange={e => setDescription(e.target.value)} rows={2} />
              <Select value={collectionType} onValueChange={setCollectionType}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="album">📁 Album</SelectItem>
                  <SelectItem value="highlight_reel">🎬 Highlight Reel</SelectItem>
                  <SelectItem value="player_package">👤 Player Package</SelectItem>
                  <SelectItem value="team_package">👥 Team Package</SelectItem>
                  <SelectItem value="season_package">🏆 Season Package</SelectItem>
                  <SelectItem value="game_package">🏈 Game Package</SelectItem>
                </SelectContent>
              </Select>
              {selectedMediaIds.length > 0 && (
                <p className="text-xs text-muted-foreground">{selectedMediaIds.length} media items will be added</p>
              )}
              <Button onClick={handleCreate} className="w-full" disabled={createCollection.isPending}>
                {createCollection.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : null}
                Create Collection
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Loader2 className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
      ) : collections.length === 0 ? (
        <p className="text-center text-sm text-muted-foreground py-8">No collections yet. Select media and create your first!</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {collections.map(col => (
            <Card key={col.id} className="overflow-hidden">
              <CardHeader className="p-3 pb-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    {typeIcon(col.collection_type)}
                    <CardTitle className="text-sm truncate">{col.name}</CardTitle>
                  </div>
                  <Badge className={cn("text-[10px] shrink-0", statusColor(col.montage_status))}>
                    {col.montage_status}
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="p-3 pt-0 space-y-2">
                {col.description && <p className="text-xs text-muted-foreground line-clamp-2">{col.description}</p>}
                <p className="text-[10px] text-muted-foreground">
                  {format(new Date(col.created_at), 'MMM d, yyyy')}
                  {col.is_published && ' • Published'}
                  {col.is_purchasable && col.price_cents && ` • $${(col.price_cents / 100).toFixed(2)}`}
                </p>
                <div className="flex gap-1 flex-wrap">
                  {!!user && (col.team_id || col.created_by === user.id) && (
                    <Button size="sm" variant="outline" className="h-7 text-xs gap-1"
                      onClick={() => { setHighlightMediaId(''); setHighlightCollection(col); }}>
                      <Film className="w-3 h-3" /> Highlight effects
                    </Button>
                  )}
                  {col.collection_type !== 'album' && (
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-7 text-xs gap-1"
                      onClick={() => handleGenerateMontage(col.id)}
                      disabled={generateMontage.isPending}
                    >
                      <Sparkles className="w-3 h-3" />
                      {col.montage_status === 'ready' ? 'Regenerate' : 'Generate'}
                    </Button>
                  )}
                  {isAdmin && (
                    <>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => publishCollection.mutate({ id: col.id, isPublished: !col.is_published })}
                      >
                        <Eye className="w-3 h-3" />
                        {col.is_published ? 'Unpublish' : 'Publish'}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-7 text-xs gap-1"
                        onClick={() => { setPriceDialogId(col.id); setPrice(col.price_cents ? String(col.price_cents / 100) : ''); }}
                      >
                        <DollarSign className="w-3 h-3" />
                        Price
                      </Button>
                    </>
                  )}
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 text-xs text-destructive ml-auto"
                    onClick={() => { deleteCollection.mutate(col.id); toast.success('Deleted'); }}
                  >
                    <Trash2 className="w-3 h-3" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={!!highlightCollection} onOpenChange={open => { if (!open) setHighlightCollection(null); }}>
        <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
          <DialogHeader><DialogTitle>Highlight effects for {highlightCollection?.name}</DialogTitle></DialogHeader>
          {loadingHighlights ? <p role="status">Loading collection media…</p>
            : highlightsError ? <p role="alert">Could not open media in this collection.</p>
            : activeHighlight ? <>
              <label className="space-y-1 text-sm">Media item
                <select className="block w-full rounded border bg-background p-2" value={activeHighlight.id}
                  onChange={event => setHighlightMediaId(event.target.value)}>
                  {highlightItems.map(item => <option key={item.id} value={item.id}>{item.file_name}</option>)}
                </select>
              </label>
              <MediaHighlightComposer key={activeHighlight.id} item={activeHighlight} />
            </> : <p>No eligible photos or videos are available in this collection.</p>}
        </DialogContent>
      </Dialog>

      {/* Price Dialog */}
      <Dialog open={!!priceDialogId} onOpenChange={() => setPriceDialogId(null)}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle>Set Price</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold">$</span>
              <Input type="number" placeholder="0.00" value={price} onChange={e => setPrice(e.target.value)} step="0.01" min="0" />
            </div>
            <Button className="w-full" onClick={() => {
              if (priceDialogId) {
                const cents = Math.round(parseFloat(price || '0') * 100);
                updatePricing.mutate({ id: priceDialogId, priceCents: cents, isPurchasable: cents > 0 });
                setPriceDialogId(null);
                toast.success('Price updated');
              }
            }}>
              Save Price
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
