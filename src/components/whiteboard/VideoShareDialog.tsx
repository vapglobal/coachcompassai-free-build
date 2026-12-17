import { useState, useRef, useCallback, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Progress } from '@/components/ui/progress';
import { Badge } from '@/components/ui/badge';
import { Video, Share2, Download, Copy, Check, Loader2, Smartphone, Monitor } from 'lucide-react';
import { toast } from 'sonner';

interface VideoShareDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  fieldRef: React.RefObject<SVGSVGElement>;
  playName?: string;
  onStartAnimation: () => void;
  onStopAnimation: () => void;
  animationDuration: number;
}

export function VideoShareDialog({
  open,
  onOpenChange,
  fieldRef,
  playName = 'play',
  onStartAnimation,
  onStopAnimation,
  animationDuration = 3000,
}: VideoShareDialogProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [recordingProgress, setRecordingProgress] = useState(0);
  const [videoBlob, setVideoBlob] = useState<Blob | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [fileName, setFileName] = useState(playName);
  const [quality, setQuality] = useState<'720p' | '1080p'>('720p');
  const [format, setFormat] = useState<'webm' | 'mp4'>('webm');
  const [copied, setCopied] = useState(false);
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Record animation as video
  const startRecording = useCallback(async () => {
    if (!fieldRef.current) {
      toast.error('No field to record');
      return;
    }

    setIsRecording(true);
    setRecordingProgress(0);
    setVideoBlob(null);
    if (videoUrl) URL.revokeObjectURL(videoUrl);
    setVideoUrl(null);
    chunksRef.current = [];

    try {
      // Create canvas for recording
      const dimensions = quality === '1080p' ? { w: 1080, h: 1512 } : { w: 720, h: 1008 };
      const canvas = document.createElement('canvas');
      canvas.width = dimensions.w;
      canvas.height = dimensions.h;
      canvasRef.current = canvas;
      const ctx = canvas.getContext('2d')!;

      // Get stream from canvas
      const stream = canvas.captureStream(30);
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: format === 'webm' ? 'video/webm;codecs=vp9' : 'video/webm',
        videoBitsPerSecond: quality === '1080p' ? 5000000 : 2500000,
      });
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      mediaRecorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: 'video/webm' });
        setVideoBlob(blob);
        const url = URL.createObjectURL(blob);
        setVideoUrl(url);
        setIsRecording(false);
        toast.success('Recording complete!');
      };

      // Start recording
      mediaRecorder.start(100);

      // Render SVG to canvas at intervals
      const startTime = Date.now();
      const totalDuration = animationDuration + 500; // Add buffer

      // Start the animation
      onStartAnimation();

      const renderFrame = () => {
        const elapsed = Date.now() - startTime;
        const progress = Math.min(elapsed / totalDuration, 1);
        setRecordingProgress(progress * 100);

        // Serialize SVG and draw to canvas
        const svgData = new XMLSerializer().serializeToString(fieldRef.current!);
        const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
        const svgUrl = URL.createObjectURL(svgBlob);
        
        const img = new Image();
        img.onload = () => {
          ctx.fillStyle = '#1a5f1a';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(svgUrl);
        };
        img.src = svgUrl;

        if (progress < 1) {
          requestAnimationFrame(renderFrame);
        } else {
          // Stop recording after animation completes
          setTimeout(() => {
            onStopAnimation();
            mediaRecorder.stop();
          }, 200);
        }
      };

      requestAnimationFrame(renderFrame);

    } catch (error) {
      console.error('Recording failed:', error);
      toast.error('Failed to start recording');
      setIsRecording(false);
    }
  }, [fieldRef, quality, format, animationDuration, onStartAnimation, onStopAnimation, videoUrl]);

  // Download video
  const downloadVideo = useCallback(() => {
    if (!videoBlob) return;
    
    const link = document.createElement('a');
    link.href = URL.createObjectURL(videoBlob);
    link.download = `${fileName || 'play'}-${new Date().toISOString().split('T')[0]}.webm`;
    link.click();
    toast.success('Video downloaded!');
  }, [videoBlob, fileName]);

  // Copy shareable link (for future - could upload to cloud)
  const copyLink = useCallback(() => {
    // For now, just copy the blob URL (works only in same session)
    if (videoUrl) {
      navigator.clipboard.writeText(videoUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
      toast.info('Link copied (valid for this session only)');
    }
  }, [videoUrl]);

  // Share via Web Share API
  const shareVideo = useCallback(async () => {
    if (!videoBlob) return;

    try {
      const file = new File([videoBlob], `${fileName}.webm`, { type: 'video/webm' });
      
      if (navigator.share && navigator.canShare({ files: [file] })) {
        await navigator.share({
          title: `${fileName} - Play Animation`,
          files: [file],
        });
        toast.success('Shared successfully!');
      } else {
        // Fallback to download
        downloadVideo();
      }
    } catch (error) {
      if ((error as Error).name !== 'AbortError') {
        toast.error('Share failed, downloading instead');
        downloadVideo();
      }
    }
  }, [videoBlob, fileName, downloadVideo]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Video className="w-5 h-5" />
            Share Play Animation
          </DialogTitle>
          <DialogDescription>
            Record and share your play animation as a video
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {/* Settings */}
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>File Name</Label>
              <Input
                value={fileName}
                onChange={(e) => setFileName(e.target.value)}
                placeholder="play-name"
              />
            </div>
            <div className="space-y-2">
              <Label>Quality</Label>
              <Select value={quality} onValueChange={(v) => setQuality(v as '720p' | '1080p')}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="720p">
                    <div className="flex items-center gap-2">
                      <Smartphone className="w-3 h-3" />
                      720p (Mobile)
                    </div>
                  </SelectItem>
                  <SelectItem value="1080p">
                    <div className="flex items-center gap-2">
                      <Monitor className="w-3 h-3" />
                      1080p (HD)
                    </div>
                  </SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Recording Progress */}
          {isRecording && (
            <div className="space-y-2">
              <div className="flex items-center justify-between text-sm">
                <span className="text-muted-foreground">Recording...</span>
                <Badge variant="destructive" className="animate-pulse">
                  ● REC
                </Badge>
              </div>
              <Progress value={recordingProgress} />
            </div>
          )}

          {/* Video Preview */}
          {videoUrl && !isRecording && (
            <div className="space-y-2">
              <Label>Preview</Label>
              <video
                src={videoUrl}
                controls
                className="w-full rounded-lg border bg-black"
                style={{ maxHeight: '200px' }}
              />
            </div>
          )}
        </div>

        <DialogFooter className="flex-col sm:flex-row gap-2">
          {!videoUrl ? (
            <Button
              onClick={startRecording}
              disabled={isRecording}
              className="w-full gap-2"
            >
              {isRecording ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Recording...
                </>
              ) : (
                <>
                  <Video className="w-4 h-4" />
                  Record Animation
                </>
              )}
            </Button>
          ) : (
            <>
              <Button variant="outline" onClick={() => setVideoUrl(null)} className="gap-2">
                <Video className="w-4 h-4" />
                Re-record
              </Button>
              <Button variant="outline" onClick={downloadVideo} className="gap-2">
                <Download className="w-4 h-4" />
                Download
              </Button>
              <Button onClick={shareVideo} className="gap-2">
                <Share2 className="w-4 h-4" />
                Share
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
