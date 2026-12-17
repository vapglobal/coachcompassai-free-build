import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { Globe, Plus, Trash2, ExternalLink, Rss } from 'lucide-react';

interface SocialFeed {
  id: string;
  platform: string;
  feed_url: string;
  embed_type: string;
  is_active: boolean;
  display_name: string | null;
}

export function LeagueSocialFeedPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const [newPlatform, setNewPlatform] = useState('facebook');
  const [newUrl, setNewUrl] = useState('');
  const [newName, setNewName] = useState('');

  const { data: feeds = [] } = useQuery({
    queryKey: ['league_social_feeds'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('league_social_feeds')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as SocialFeed[];
    },
    enabled: !!user,
  });

  const addFeed = useMutation({
    mutationFn: async () => {
      if (!newUrl.trim()) throw new Error('URL required');
      const { error } = await supabase.from('league_social_feeds').insert({
        platform: newPlatform,
        feed_url: newUrl.trim(),
        display_name: newName.trim() || null,
        embed_type: newPlatform === 'facebook' ? 'iframe' : 'iframe',
        created_by: user?.id,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['league_social_feeds'] });
      setNewUrl('');
      setNewName('');
      toast.success('Feed added');
    },
    onError: (e: any) => toast.error(e.message),
  });

  const deleteFeed = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('league_social_feeds').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['league_social_feeds'] });
      toast.success('Feed removed');
    },
  });

  const toggleFeed = useMutation({
    mutationFn: async ({ id, is_active }: { id: string; is_active: boolean }) => {
      const { error } = await supabase.from('league_social_feeds').update({ is_active: !is_active }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['league_social_feeds'] }),
  });

  const PLATFORMS = [
    { value: 'facebook', label: 'Facebook', icon: '📘' },
    { value: 'instagram', label: 'Instagram', icon: '📸' },
    { value: 'twitter', label: 'X / Twitter', icon: '🐦' },
    { value: 'website', label: 'League Website', icon: '🌐' },
  ];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Rss className="w-5 h-5 text-primary" />
          League Social Feeds
        </CardTitle>
        <CardDescription className="text-xs">
          Connect league social media pages to pull news into the dashboard
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {/* Add New Feed */}
        <div className="space-y-3 p-3 rounded-lg border bg-muted/30">
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Platform</Label>
              <Select value={newPlatform} onValueChange={setNewPlatform}>
                <SelectTrigger className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PLATFORMS.map(p => (
                    <SelectItem key={p.value} value={p.value}>
                      {p.icon} {p.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label className="text-xs">Display Name</Label>
              <Input
                value={newName}
                onChange={e => setNewName(e.target.value)}
                placeholder="e.g., Your league"
                className="h-8 text-xs"
              />
            </div>
          </div>
          <div>
            <Label className="text-xs">Page/Profile URL</Label>
            <Input
              value={newUrl}
              onChange={e => setNewUrl(e.target.value)}
              placeholder="https://facebook.com/YourLeague"
              className="h-8 text-xs"
            />
          </div>
          <Button size="sm" className="w-full h-8 gap-1 text-xs" onClick={() => addFeed.mutate()}>
            <Plus className="w-3 h-3" /> Add Feed
          </Button>
        </div>

        <Separator />

        {/* Existing Feeds */}
        {feeds.length === 0 ? (
          <p className="text-xs text-muted-foreground text-center py-4">
            No feeds configured yet. Add a league social media page above.
          </p>
        ) : (
          <div className="space-y-2">
            {feeds.map(feed => {
              const platform = PLATFORMS.find(p => p.value === feed.platform);
              return (
                <div key={feed.id} className="flex items-center justify-between p-2 rounded-lg border">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-lg">{platform?.icon || '🌐'}</span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {feed.display_name || platform?.label}
                      </p>
                      <p className="text-[10px] text-muted-foreground truncate">{feed.feed_url}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Switch
                      checked={feed.is_active}
                      onCheckedChange={() => toggleFeed.mutate({ id: feed.id, is_active: feed.is_active })}
                    />
                    <Button
                      size="icon"
                      variant="ghost"
                      className="h-7 w-7 text-destructive"
                      onClick={() => deleteFeed.mutate(feed.id)}
                    >
                      <Trash2 className="w-3 h-3" />
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
