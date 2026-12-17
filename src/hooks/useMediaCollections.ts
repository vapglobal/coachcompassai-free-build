import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { invokeAi } from '@/lib/aiConsent';
import { useAuth } from '@/contexts/AuthContext';

export interface MediaCollection {
  id: string;
  name: string;
  description: string | null;
  collection_type: string;
  created_by: string;
  team_id: string | null;
  player_id: string | null;
  game_id: string | null;
  cover_image_url: string | null;
  visibility: string;
  is_published: boolean;
  is_purchasable: boolean;
  price_cents: number | null;
  montage_status: string;
  montage_config: any;
  montage_output_url: string | null;
  music_track_url: string | null;
  published_at: string | null;
  created_at: string;
  updated_at: string;
}

export function useMediaCollections() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: collections = [], isLoading } = useQuery({
    queryKey: ['media_collections'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('media_collections')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as MediaCollection[];
    },
    enabled: !!user,
  });

  const createCollection = useMutation({
    mutationFn: async (input: {
      name: string;
      description?: string;
      collectionType: string;
      mediaIds: string[];
      gameId?: string;
      playerId?: string;
      teamId?: string;
      coverImageUrl?: string;
    }) => {
      if (!user) throw new Error('Not authenticated');
      const { data, error } = await supabase
        .from('media_collections')
        .insert({
          name: input.name,
          description: input.description || null,
          collection_type: input.collectionType,
          created_by: user.id,
          game_id: input.gameId || null,
          player_id: input.playerId || null,
          team_id: input.teamId || null,
          cover_image_url: input.coverImageUrl || null,
        })
        .select()
        .single();
      if (error) throw error;

      // Add media items to collection
      if (input.mediaIds.length > 0) {
        const items = input.mediaIds.map((id, i) => ({
          collection_id: data.id,
          media_id: id,
          display_order: i,
        }));
        const { error: itemError } = await supabase
          .from('media_collection_items')
          .insert(items);
        if (itemError) throw itemError;
      }

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_collections'] });
    },
  });

  const deleteCollection = useMutation({
    mutationFn: async (id: string) => {
      // Delete items first
      await supabase.from('media_collection_items').delete().eq('collection_id', id);
      const { error } = await supabase.from('media_collections').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_collections'] });
    },
  });

  const generateMontage = useMutation({
    mutationFn: async (collectionId: string) => {
      const { data, error } = await invokeAi('generate-montage', 'Montage', {
        body: { collectionId, action: 'generate_highlight_reel' },
      });
      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_collections'] });
    },
  });

  const publishCollection = useMutation({
    mutationFn: async ({ id, isPublished }: { id: string; isPublished: boolean }) => {
      const { error } = await supabase
        .from('media_collections')
        .update({
          is_published: isPublished,
          published_at: isPublished ? new Date().toISOString() : null,
        })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_collections'] });
    },
  });

  const updatePricing = useMutation({
    mutationFn: async ({ id, priceCents, isPurchasable }: { id: string; priceCents: number; isPurchasable: boolean }) => {
      const { error } = await supabase
        .from('media_collections')
        .update({ price_cents: priceCents, is_purchasable: isPurchasable })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_collections'] });
    },
  });

  return {
    collections,
    isLoading,
    createCollection,
    deleteCollection,
    generateMontage,
    publishCollection,
    updatePricing,
  };
}
