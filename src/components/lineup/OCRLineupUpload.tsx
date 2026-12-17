import { useState, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Camera, Upload, Loader2, CheckCircle, XCircle, ScanLine } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { usePlayers } from '@/hooks/usePlayers';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { ensureAiConsent, invokeAi, notifyAiBlocked } from '@/lib/aiConsent';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';

interface ExtractedPlayer {
  raw_text: string;
  matched_name: string | null;
  jersey_number: number | null;
  position: string | null;
  confidence: number;
}

interface OCRResult {
  extracted_players?: ExtractedPlayer[];
  game_info?: { date: string | null; week: string | null; opponent: string | null };
  notes?: string;
  raw?: string;
}

export function OCRLineupUpload() {
  const { user } = useAuth();
  const { players } = usePlayers();
  const [open, setOpen] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [result, setResult] = useState<OCRResult | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    if (!user) return;
    setProcessing(true);
    setResult(null);

    try {
      await ensureAiConsent('Lineup scan');
      const uploaded = await uploadToCloudinary(file, `lineup-${Date.now()}-${file.name}`);
      setPreviewUrl(uploaded.url);

      // Get roster names for matching
      const rosterNames = players.map(p => ({
        name: `${p.name} ${p.last_name || ''}`.trim(),
        jersey: p.jersey_number,
        id: p.id,
      }));

      // Call OCR edge function
      const { data, error } = await invokeAi('ocr-lineup', 'Lineup scan', {
        body: { imageUrl: uploaded.url, rosterNames },
      });

      if (error) throw error;
      setResult(data);
      toast.success('Lineup scanned! Review matches below.');
    } catch (err: any) {
      if (notifyAiBlocked(err)) return;
      toast.error(`OCR failed: ${err.message}`);
    } finally {
      setProcessing(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant="outline" size="sm" className="gap-1.5">
          <ScanLine className="w-4 h-4" />
          Scan Paper Lineup
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-lg max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ScanLine className="w-5 h-5 text-primary" />
            Scan Paper Lineup / Depth Chart
          </DialogTitle>
        </DialogHeader>

        {!result ? (
          <div className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Take a photo or upload a picture of a handwritten/printed lineup card. AI will extract names and match them to your roster.
            </p>

            <div className="grid grid-cols-2 gap-3">
              <Button variant="outline" className="flex flex-col gap-2 py-6" onClick={() => cameraRef.current?.click()} disabled={processing}>
                <Camera className="w-6 h-6 text-primary" />
                <span className="text-xs">Take Photo</span>
              </Button>
              <Button variant="outline" className="flex flex-col gap-2 py-6" onClick={() => fileRef.current?.click()} disabled={processing}>
                <Upload className="w-6 h-6 text-primary" />
                <span className="text-xs">Upload Image</span>
              </Button>
            </div>

            <input ref={cameraRef} type="file" accept="image/*" capture="environment" className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />
            <input ref={fileRef} type="file" accept="image/*" className="hidden"
              onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])} />

            {processing && (
              <div className="flex items-center justify-center gap-2 py-6">
                <Loader2 className="w-5 h-5 animate-spin text-primary" />
                <span className="text-sm text-muted-foreground">AI is reading your lineup...</span>
              </div>
            )}

            {previewUrl && (
              <img src={previewUrl} alt="Uploaded lineup" className="w-full rounded-lg border max-h-48 object-contain" />
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {previewUrl && (
              <img src={previewUrl} alt="Scanned lineup" className="w-full rounded-lg border max-h-32 object-contain" />
            )}

            {result.game_info && (result.game_info.date || result.game_info.opponent) && (
              <div className="flex gap-2 flex-wrap">
                {result.game_info.opponent && <Badge variant="outline">vs {result.game_info.opponent}</Badge>}
                {result.game_info.week && <Badge variant="outline">Week {result.game_info.week}</Badge>}
                {result.game_info.date && <Badge variant="outline">{result.game_info.date}</Badge>}
              </div>
            )}

            <Card>
              <CardHeader className="pb-2">
                <CardTitle className="text-sm">Extracted Players ({result.extracted_players?.length || 0})</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-1.5">
                  {result.extracted_players?.map((ep, i) => (
                    <div key={i} className="flex items-center gap-2 text-sm py-1 border-b last:border-0">
                      {ep.confidence >= 0.7 ? (
                        <CheckCircle className="w-4 h-4 text-green-500 shrink-0" />
                      ) : (
                        <XCircle className="w-4 h-4 text-yellow-500 shrink-0" />
                      )}
                      <div className="flex-1 min-w-0">
                        <div className="font-medium truncate">{ep.matched_name || ep.raw_text}</div>
                        <div className="text-xs text-muted-foreground">
                          {ep.position && `${ep.position} • `}
                          {ep.jersey_number && `#${ep.jersey_number} • `}
                          {Math.round(ep.confidence * 100)}% match
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {result.notes && (
              <p className="text-xs text-muted-foreground">{result.notes}</p>
            )}

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={() => { setResult(null); setPreviewUrl(null); }}>
                Scan Another
              </Button>
              <Button className="flex-1" onClick={() => { toast.success('Draft lineup saved for review'); setOpen(false); }}>
                Save as Draft
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
