import { useQuery } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ExternalLink, Rss } from 'lucide-react';

interface SocialFeed {
  id: string;
  platform: string;
  feed_url: string;
  embed_type: string;
  is_active: boolean;
  display_name: string | null;
}

const PLATFORM_ICONS: Record<string, string> = {
  facebook: '📘',
  instagram: '📸',
  twitter: '🐦',
  website: '🌐',
};

export function LeagueNewsFeedWidget() {
  const { data: feeds = [] } = useQuery({
    queryKey: ['league_social_feeds', 'active'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('league_social_feeds')
        .select('*')
        .eq('is_active', true)
        .order('created_at');
      if (error) throw error;
      return data as SocialFeed[];
    },
  });

  if (feeds.length === 0) return null;

  return (
    <Card className="border-border/50">
      <CardHeader className="p-3 pb-2">
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <Rss className="w-4 h-4 text-primary" />
          League News
        </CardTitle>
      </CardHeader>
      <CardContent className="p-3 pt-0 space-y-2">
        {feeds.map(feed => (
          <a
            key={feed.id}
            href={feed.feed_url}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-2 p-2 rounded-lg border hover:bg-muted/50 transition-colors group"
          >
            <span className="text-lg">{PLATFORM_ICONS[feed.platform] || '🌐'}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium truncate">{feed.display_name || feed.platform}</p>
              <p className="text-[10px] text-muted-foreground truncate">{feed.feed_url}</p>
            </div>
            <ExternalLink className="w-3 h-3 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
          </a>
        ))}
      </CardContent>
    </Card>
  );
}
