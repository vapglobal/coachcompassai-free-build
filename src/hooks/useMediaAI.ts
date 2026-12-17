import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { invokeAi } from '@/lib/aiConsent';

export function useMediaAI() {
  const { user } = useAuth();
  const queryClient = useQueryClient();

  // AI auto-tag a media item
  const autoTag = useMutation({
    mutationFn: async ({ mediaId, imageUrl, fileName, fileType }: {
      mediaId: string;
      imageUrl: string;
      fileName: string;
      fileType: string;
    }) => {
      const { data, error } = await invokeAi('ai-tag-media', 'Photo tagging', {
        body: { imageUrl, fileName, fileType },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      // Update the media item with AI tags
      const updates: any = {};
      if (data.tags) updates.ai_tags = data.tags;
      if (data.description) updates.ai_description = data.description;
      if (data.faces_detected != null) updates.ai_faces_detected = data.faces_detected;
      if (data.category) updates.media_category = data.category;
      if (data.is_highlight_worthy) updates.is_highlight = true;

      const { error: updateError } = await supabase
        .from('media_items')
        .update(updates)
        .eq('id', mediaId);
      if (updateError) throw updateError;

      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
    },
  });

  // Natural language search
  const nlSearch = useMutation({
    mutationFn: async (query: string) => {
      const { data, error } = await invokeAi('media-search', 'AI search', {
        body: { query },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);
      return data;
    },
  });

  return { autoTag, nlSearch };
}
