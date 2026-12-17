import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';
import { isVideoUpload, mp4FileName, type VideoUploadPreset } from '@/lib/mediaPlayback';

export interface MediaItem {
  id: string;
  team_id: string | null;
  uploaded_by: string;
  file_url: string;
  thumbnail_url: string | null;
  file_name: string;
  file_type: string;
  mime_type: string | null;
  file_size_bytes: number | null;
  width: number | null;
  height: number | null;
  duration_seconds: number | null;
  games?: { opponent_name: string } | null;
  season_calendar?: { home_team: string | null; away_team: string | null; status: string } | null;
  game_id: string | null;
  season_calendar_id: string | null;
  player_ids: string[];
  caption: string | null;
  description: string | null;
  source: string;
  source_url: string | null;
  external_id: string | null;
  ai_tags: string[];
  ai_description: string | null;
  ai_faces_detected: number | null;
  ai_player_matches: any;
  is_highlight: boolean;
  is_favorite: boolean;
  media_category: string;
  visibility: string;
  captured_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface MediaFilters {
  fileType?: string;
  includeContext?: boolean;
  gameId?: string;
  category?: string;
  isHighlight?: boolean;
  isFavorite?: boolean;
  searchQuery?: string;
  playerIds?: string[];
  dateRange?: { from: string; to: string };
}

export function useMediaItems(filters: MediaFilters = {}, { loadItems = true } = {}) {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  const { data: mediaItems = [], isLoading } = useQuery({
    queryKey: ['media_items', user?.id, filters],
    queryFn: async () => {
      let query = supabase
        .from('media_items')
        .select(filters.includeContext
          ? '*,games(opponent_name),season_calendar(home_team,away_team,status)'
          : '*')
        // Huddle voice clips have no picture; they are listed on Game Day, with the game they belong to.
        .or('media_category.is.null,media_category.neq.huddle_voice')
        // Defense in depth; the matching restrictive database policy is authoritative.
        .or(`team_id.not.is.null,uploaded_by.eq.${user!.id}`)
        .order('captured_at', { ascending: false, nullsFirst: false });

      if (filters.fileType && filters.fileType !== 'all') {
        query = query.eq('file_type', filters.fileType);
      }
      if (filters.gameId) {
        query = query.eq('game_id', filters.gameId);
      }
      if (filters.category && filters.category !== 'all') {
        query = query.eq('media_category', filters.category);
      }
      if (filters.isHighlight) {
        query = query.eq('is_highlight', true);
      }
      if (filters.isFavorite) {
        query = query.eq('is_favorite', true);
      }
      if (filters.searchQuery) {
        query = query.or(`caption.ilike.%${filters.searchQuery}%,file_name.ilike.%${filters.searchQuery}%,description.ilike.%${filters.searchQuery}%,ai_description.ilike.%${filters.searchQuery}%`);
      }
      if (filters.dateRange) {
        query = query.gte('captured_at', filters.dateRange.from).lte('captured_at', filters.dateRange.to);
      }

      const { data, error } = await query.limit(200);
      if (error) throw error;
      return data as unknown as MediaItem[];
    },
    enabled: !!user && loadItems,
  });

  const uploadMedia = useMutation({
    mutationFn: async ({ file, metadata, videoPreset }: { file: File; metadata: Partial<MediaItem>; videoPreset?: VideoUploadPreset }) => {
      if (!user) throw new Error('Not authenticated');
      if (!metadata.team_id || metadata.team_id.startsWith('demo-')) throw new Error('Choose a team before uploading media.');
      
      const uploaded = await uploadToCloudinary(file, file.name, undefined, undefined, videoPreset);

      // Determine file type
      let fileType = 'image';
      if (uploaded.mimeType === 'video/mp4' || isVideoUpload(file.type, file.name)) fileType = 'video';
      else if (file.type.startsWith('audio/')) fileType = 'audio';

      if (fileType === 'video' && uploaded.mimeType !== 'video/mp4') throw new Error('Video conversion did not return a verified MP4.');

      // Insert record
      const { data, error } = await supabase
        .from('media_items')
        .insert({
          uploaded_by: user.id,
          file_url: uploaded.url,
          file_name: fileType === 'video' ? mp4FileName(file.name) : file.name,
          file_type: fileType,
          mime_type: uploaded.mimeType ?? file.type,
          file_size_bytes: uploaded.bytes || (fileType === 'video' ? null : file.size),
          width: uploaded.width,
          height: uploaded.height,
          duration_seconds: uploaded.duration,
          source: metadata.source || 'upload',
          source_url: metadata.source_url || null,
          caption: metadata.caption || null,
          media_category: metadata.media_category || 'general',
          game_id: metadata.game_id || null,
          season_calendar_id: metadata.season_calendar_id || null,
          player_ids: metadata.player_ids || [],
          captured_at: metadata.captured_at || new Date().toISOString(),
          visibility: metadata.visibility || 'team',
          ...( metadata.team_id ? { team_id: metadata.team_id } : {}),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  const updateMedia = useMutation({
    mutationFn: async ({ id, updates }: { id: string; updates: Partial<Omit<MediaItem, 'games' | 'season_calendar'>> }) => {
      const { data, error } = await supabase
        .from('media_items')
        .update(updates)
        .eq('id', id)
        .select()
        .single();
      if (error) throw error;
      return data as MediaItem;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  const deleteMedia = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('media_items')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  const toggleFavorite = useMutation({
    mutationFn: async ({ id, isFavorite }: { id: string; isFavorite: boolean }) => {
      const { error } = await supabase
        .from('media_items')
        .update({ is_favorite: !isFavorite })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  const toggleHighlight = useMutation({
    mutationFn: async ({ id, isHighlight }: { id: string; isHighlight: boolean }) => {
      const { error } = await supabase
        .from('media_items')
        .update({ is_highlight: !isHighlight })
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  return {
    mediaItems,
    isLoading,
    uploadMedia,
    updateMedia,
    deleteMedia,
    toggleFavorite,
    toggleHighlight,
  };
}
