import { useState, useEffect } from 'react';
import { usePlayers } from '@/hooks/usePlayers';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useMediaItems } from '@/hooks/useMediaItems';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogTitle, DialogHeader } from '@/components/ui/dialog';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { OptimizedMediaThumbnail } from '@/components/media/OptimizedMediaThumbnail';
import { toast } from 'sonner';
import { invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { ScanFace, Check, X, Loader2, ImageIcon, Users, UserCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useQueryClient } from '@tanstack/react-query';

interface FaceMatch {
  player_id: string;
  name: string;
  confidence: number;
}

interface TaggablePerson {
  id: string;
  name: string;
  lastName: string;
  photoUrl: string | null;
  referencePhotoUrl: string | null;
  type: 'player' | 'staff';
  role?: string;
}

export function FaceTaggingPanel() {
  const { user } = useAuth();
  const { players } = usePlayers();
  const { mediaItems } = useMediaItems({ fileType: 'image' });
  const queryClient = useQueryClient();
  const [isScanning, setIsScanning] = useState(false);
  const [pendingMatches, setPendingMatches] = useState<FaceMatch[]>([]);
  const [currentMediaUrl, setCurrentMediaUrl] = useState<string | null>(null);
  const [currentMediaId, setCurrentMediaId] = useState<string | null>(null);
  const [staffMembers, setStaffMembers] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'players' | 'staff'>('players');

  // Gallery picker state
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerMode, setPickerMode] = useState<'reference' | 'scan'>('scan');
  const [pickerPersonId, setPickerPersonId] = useState<string | null>(null);
  const [pickerPersonType, setPickerPersonType] = useState<'player' | 'staff'>('player');

  // Load staff/coaches/parents from user_roles
  useEffect(() => {
    const loadStaff = async () => {
      const { data } = await supabase
        .from('user_roles')
        .select('id, name, full_name, role, email, phone')
        .order('name');
      setStaffMembers(data || []);
    };
    loadStaff();
  }, []);

  // Build unified taggable people list
  const taggablePlayers: TaggablePerson[] = players.map(p => ({
    id: p.id,
    name: p.name || '',
    lastName: p.last_name || '',
    photoUrl: p.headshot_url || null,
    referencePhotoUrl: p.reference_photo_url || null,
    type: 'player',
  }));

  const taggableStaff: TaggablePerson[] = staffMembers.map(s => ({
    id: s.id,
    name: s.full_name || s.name || '',
    lastName: '',
    photoUrl: null, // staff don't have headshots in current schema
    referencePhotoUrl: null, // will be set via gallery picker
    type: 'staff',
    role: s.role,
  }));

  const currentList = activeTab === 'players' ? taggablePlayers : taggableStaff;
  const allTaggable = [...taggablePlayers, ...taggableStaff];
  const peopleWithRef = allTaggable.filter(p => p.referencePhotoUrl || p.photoUrl);

  const roleLabel = (role: string) => {
    const map: Record<string, string> = {
      head_coach: 'Head Coach',
      co_head_coach: 'Co-Head Coach',
      assistant_coach: 'Asst Coach',
      temp_coach: 'Temp Coach',
      stat_keeper: 'Stat Keeper',
      parent_helper: 'Parent Helper',
      parent: 'Parent',
    };
    return map[role] || role;
  };

  const openGalleryPicker = (mode: 'reference' | 'scan', personId?: string, personType?: 'player' | 'staff') => {
    setPickerMode(mode);
    setPickerPersonId(personId || null);
    setPickerPersonType(personType || 'player');
    setPickerOpen(true);
  };

  const handlePickGalleryImage = async (item: { file_url: string; id: string }) => {
    setPickerOpen(false);
    if (pickerMode === 'reference' && pickerPersonId) {
      if (pickerPersonType === 'player') {
        await supabase.from('players').update({ reference_photo_url: item.file_url }).eq('id', pickerPersonId);
        queryClient.invalidateQueries({ queryKey: ['players'] });
      }
      toast.success('Reference photo set from gallery');
    } else if (pickerMode === 'scan') {
      setCurrentMediaId(item.id);
      handleScanMedia(item.file_url);
    }
  };

  const handleScanMedia = async (mediaUrl: string) => {
    if (peopleWithRef.length === 0) {
      toast.error('Set at least one reference photo first');
      return;
    }
    setIsScanning(true);
    setCurrentMediaUrl(mediaUrl);
    setPendingMatches([]);
    try {
      const refs = peopleWithRef.map(p => ({
        player_id: p.id,
        name: `${p.name} ${p.lastName}`.trim(),
        url: p.referencePhotoUrl || p.photoUrl || '',
      }));
      const { data, error } = await invokeAi('face-match', 'Face matching', {
        body: { media_url: mediaUrl, player_reference_urls: refs },
      });
      if (error) throw error;
      setPendingMatches(data?.matches || []);
      if (data?.matches?.length === 0) toast.info('No matches found');
    } catch (err: any) {
      if (notifyAiBlocked(err)) return;
      toast.error('Face scan failed: ' + (err.message || 'Unknown error'));
    } finally {
      setIsScanning(false);
    }
  };

  const confirmMatch = async (match: FaceMatch) => {
    // Update player_ids on the scanned media item
    if (currentMediaId) {
      try {
        const { data: mediaRow } = await supabase
          .from('media_items')
          .select('player_ids')
          .eq('id', currentMediaId)
          .single();
        const existing: string[] = (mediaRow?.player_ids as string[]) || [];
        if (!existing.includes(match.player_id)) {
          await supabase
            .from('media_items')
            .update({ player_ids: [...existing, match.player_id] })
            .eq('id', currentMediaId);
        }
        queryClient.invalidateQueries({ queryKey: ['media_items'] });
      } catch (err) {
        console.error('Failed to update player_ids:', err);
      }
    }
    toast.success(`Tagged ${match.name} (${Math.round(match.confidence * 100)}%)`);
    setPendingMatches(prev => prev.filter(m => m.player_id !== match.player_id));
  };

  const rejectMatch = (match: FaceMatch) => {
    setPendingMatches(prev => prev.filter(m => m.player_id !== match.player_id));
  };

  return (
    <>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base flex items-center gap-2">
            <ScanFace className="w-5 h-5 text-primary" />
            Face Recognition Tagging
          </CardTitle>
          <CardDescription className="text-xs">
            Tap any person to set their reference photo from your gallery, then scan photos to auto-tag.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Tab Toggle */}
          <div className="flex gap-1 bg-muted rounded-lg p-1">
            <Button
              variant={activeTab === 'players' ? 'default' : 'ghost'}
              size="sm"
              className="flex-1 gap-1.5 h-8"
              onClick={() => setActiveTab('players')}
            >
              <Users className="w-3.5 h-3.5" /> Players ({taggablePlayers.length})
            </Button>
            <Button
              variant={activeTab === 'staff' ? 'default' : 'ghost'}
              size="sm"
              className="flex-1 gap-1.5 h-8"
              onClick={() => setActiveTab('staff')}
            >
              <UserCircle className="w-3.5 h-3.5" /> Staff & Parents ({taggableStaff.length})
            </Button>
          </div>

          {/* People Grid */}
          <div>
            <h4 className="text-sm font-semibold mb-2">
              {activeTab === 'players' ? 'Player' : 'Staff'} References
            </h4>
            <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
              {currentList.slice(0, 18).map(person => {
                const hasRef = !!person.referencePhotoUrl || !!person.photoUrl;
                return (
                  <button
                    key={person.id}
                    className="text-center space-y-1 cursor-pointer group"
                    onClick={() => openGalleryPicker('reference', person.id, person.type)}
                  >
                    <div className={cn("relative", !hasRef && "opacity-50")}>
                      <OptimizedAvatar
                        src={person.referencePhotoUrl || person.photoUrl}
                        fallback={`${person.name?.[0] || ''}${person.lastName?.[0] || '?'}`}
                        size="lg"
                        className={cn(
                          "mx-auto ring-2",
                          hasRef ? "ring-primary" : "ring-muted"
                        )}
                        fallbackClassName="bg-muted text-muted-foreground"
                      />
                      <div className="absolute inset-0 flex items-center justify-center bg-black/40 rounded-full opacity-0 group-hover:opacity-100 transition-opacity">
                        <ImageIcon className="w-4 h-4 text-white" />
                      </div>
                    </div>
                    <p className="text-[10px] font-medium truncate">{person.name}</p>
                    {person.role && (
                      <Badge variant="secondary" className="text-[7px] h-3.5 px-1">{roleLabel(person.role)}</Badge>
                    )}
                    {hasRef && <Badge variant="outline" className="text-[8px] h-4">✓</Badge>}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Scan from Gallery */}
          <Button
            variant="default"
            className="w-full gap-2"
            disabled={isScanning || peopleWithRef.length === 0}
            onClick={() => openGalleryPicker('scan')}
          >
            {isScanning ? <Loader2 className="w-4 h-4 animate-spin" /> : <ScanFace className="w-4 h-4" />}
            {isScanning ? 'Scanning...' : 'Choose Photo to Scan'}
          </Button>

          {/* Pending Matches */}
          {pendingMatches.length > 0 && (
            <div className="space-y-2">
              <h4 className="text-sm font-semibold">Matches Found</h4>
              {pendingMatches.map(match => (
                <div key={match.player_id} className="flex items-center justify-between p-2 rounded-lg border bg-primary/5">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-medium">{match.name}</span>
                    <Badge variant="outline" className="text-xs">
                      {Math.round(match.confidence * 100)}%
                    </Badge>
                  </div>
                  <div className="flex gap-1">
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-primary" onClick={() => confirmMatch(match)}>
                      <Check className="w-4 h-4" />
                    </Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => rejectMatch(match)}>
                      <X className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Gallery Picker Dialog */}
      <Dialog open={pickerOpen} onOpenChange={setPickerOpen}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
          <DialogHeader>
            <DialogTitle>
              {pickerMode === 'reference' ? 'Choose Reference Photo' : 'Choose Photo to Scan'}
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto">
            {mediaItems.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-8">
                No photos in gallery yet. Upload some first.
              </p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2 p-1">
                {mediaItems.map(item => (
                  <button
                    key={item.id}
                    className="aspect-square rounded-lg overflow-hidden border-2 border-transparent hover:border-primary transition-colors cursor-pointer"
                    onClick={() => handlePickGalleryImage({ file_url: item.file_url, id: item.id })}
                  >
                    <OptimizedMediaThumbnail
                      fileUrl={item.file_url}
                      thumbnailUrl={item.thumbnail_url}
                      fileType={item.file_type}
                      alt={item.file_name}
                      size="sm"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
