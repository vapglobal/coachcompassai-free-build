import React, { useState, useCallback } from 'react';
import Cropper, { Area } from 'react-easy-crop';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { ScrollArea } from '@/components/ui/scroll-area';
import { OptimizedAvatar } from '@/components/ui/optimized-avatar';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { usePlayers } from '@/hooks/usePlayers';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { Crop, Search, Loader2, UserCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';

interface FaceCropDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  imageUrl: string;
  imageName: string;
  mediaId?: string;
}

type Step = 'crop' | 'assign';

/**
 * Crop a face region from any gallery image and assign it as a player's reference photo.
 */
export function FaceCropDialog({ open, onOpenChange, imageUrl, imageName, mediaId }: FaceCropDialogProps) {
  const { user } = useAuth();
  const { players } = usePlayers();
  const queryClient = useQueryClient();

  const [step, setStep] = useState<Step>('crop');
  const [crop, setCrop] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1);
  const [croppedAreaPixels, setCroppedAreaPixels] = useState<Area | null>(null);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);

  const onCropComplete = useCallback((_: Area, croppedPixels: Area) => {
    setCroppedAreaPixels(croppedPixels);
  }, []);

  const handleReset = () => {
    setStep('crop');
    setCrop({ x: 0, y: 0 });
    setZoom(1);
    setCroppedAreaPixels(null);
    setSearch('');
  };

  const handleClose = (val: boolean) => {
    if (!val) handleReset();
    onOpenChange(val);
  };

  /** Crop the image on a canvas and return a Blob */
  const getCroppedBlob = async (): Promise<Blob> => {
    if (!croppedAreaPixels) throw new Error('No crop area');

    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.src = imageUrl;
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = reject;
    });

    const canvas = document.createElement('canvas');
    canvas.width = croppedAreaPixels.width;
    canvas.height = croppedAreaPixels.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(
      image,
      croppedAreaPixels.x, croppedAreaPixels.y,
      croppedAreaPixels.width, croppedAreaPixels.height,
      0, 0,
      croppedAreaPixels.width, croppedAreaPixels.height,
    );

    return new Promise((resolve, reject) => {
      canvas.toBlob(blob => {
        if (blob) resolve(blob);
        else reject(new Error('Canvas toBlob failed'));
      }, 'image/jpeg', 0.9);
    });
  };

  const assignToPlayer = async (playerId: string, playerName: string) => {
    if (!user) return;
    setSaving(true);
    try {
      const blob = await getCroppedBlob();
      const uploaded = await uploadToCloudinary(blob, `reference-${playerId}.jpg`);
      const publicUrl = uploaded.url;

      // Update player record
      const { error: updateError } = await supabase
        .from('players')
        .update({ reference_photo_url: publicUrl })
        .eq('id', playerId);
      if (updateError) throw updateError;

      // Also tag this player on the source media item
      if (mediaId) {
        const { data: mediaRow } = await supabase
          .from('media_items')
          .select('player_ids')
          .eq('id', mediaId)
          .single();

        const existing: string[] = (mediaRow?.player_ids as string[]) || [];
        if (!existing.includes(playerId)) {
          await supabase
            .from('media_items')
            .update({ player_ids: [...existing, playerId] })
            .eq('id', mediaId);
        }
      }

      queryClient.invalidateQueries({ queryKey: ['players'] });
      queryClient.invalidateQueries({ queryKey: ['media_items'] });
      toast.success(`Reference photo set for ${playerName}`);
      handleClose(false);
    } catch (err: any) {
      toast.error('Failed to save: ' + (err.message || 'Unknown error'));
    } finally {
      setSaving(false);
    }
  };

  const filtered = players.filter(p => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      (p.name || '').toLowerCase().includes(q) ||
      (p.last_name || '').toLowerCase().includes(q) ||
      String(p.jersey_number).includes(q)
    );
  });

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-lg max-h-[90vh] flex flex-col p-0 overflow-hidden">
        <DialogHeader className="px-4 pt-4 pb-2">
          <DialogTitle className="flex items-center gap-2 text-base">
            <Crop className="w-5 h-5 text-primary" />
            {step === 'crop' ? 'Crop Face Region' : 'Assign to Player'}
          </DialogTitle>
        </DialogHeader>

        {step === 'crop' ? (
          <div className="flex flex-col flex-1 min-h-0">
            <div className="relative w-full h-[350px] bg-black">
              <Cropper
                image={imageUrl}
                crop={crop}
                zoom={zoom}
                aspect={1}
                cropShape="round"
                onCropChange={setCrop}
                onZoomChange={setZoom}
                onCropComplete={onCropComplete}
              />
            </div>
            <div className="px-4 py-2 flex items-center gap-3">
              <span className="text-xs text-muted-foreground whitespace-nowrap">Zoom</span>
              <input
                type="range"
                min={1} max={3} step={0.1}
                value={zoom}
                onChange={e => setZoom(Number(e.target.value))}
                className="flex-1 accent-primary"
              />
            </div>
            <div className="px-4 pb-4 flex justify-end gap-2">
              <Button variant="outline" onClick={() => handleClose(false)}>Cancel</Button>
              <Button onClick={() => setStep('assign')} disabled={!croppedAreaPixels}>
                Next: Assign Player
              </Button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col flex-1 min-h-0 px-4 pb-4 gap-3">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Search by name or jersey #..."
                value={search}
                onChange={e => setSearch(e.target.value)}
                className="pl-9 h-9"
              />
            </div>
            <ScrollArea className="flex-1 max-h-[400px]">
              <div className="space-y-1">
                {filtered.length === 0 && (
                  <p className="text-sm text-muted-foreground text-center py-6">No players found</p>
                )}
                {filtered.map(player => (
                  <button
                    key={player.id}
                    disabled={saving}
                    className={cn(
                      "w-full flex items-center gap-3 p-2 rounded-lg hover:bg-muted transition-colors text-left",
                      saving && "opacity-50 pointer-events-none"
                    )}
                    onClick={() => assignToPlayer(player.id, `${player.name} ${player.last_name || ''}`.trim())}
                  >
                    <OptimizedAvatar
                      src={player.headshot_url || player.reference_photo_url}
                      fallback={`${player.name?.[0] || ''}${player.last_name?.[0] || '?'}`}
                      size="md"
                      fallbackClassName="bg-muted text-muted-foreground"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium truncate">
                        #{player.jersey_number} {player.name} {player.last_name || ''}
                      </p>
                      {player.reference_photo_url && (
                        <Badge variant="outline" className="text-[9px] h-4 mt-0.5">Has reference</Badge>
                      )}
                    </div>
                    {saving && <Loader2 className="w-4 h-4 animate-spin text-primary" />}
                  </button>
                ))}
              </div>
            </ScrollArea>
            <div className="flex justify-between">
              <Button variant="outline" size="sm" onClick={() => setStep('crop')}>← Back</Button>
              <Button variant="outline" size="sm" onClick={() => handleClose(false)}>Cancel</Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
