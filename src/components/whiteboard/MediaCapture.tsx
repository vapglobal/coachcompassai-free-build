import { useState, useCallback, useRef } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Checkbox } from '@/components/ui/checkbox';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Camera, Video, Download, Share2, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { Play, Formation } from '@/types/playbook';

interface MediaCaptureProps {
  plays: Play[];
  formations: Formation[];
  onCapture: (elementId: string) => Promise<string | null>;
  onStartRecording?: () => void;
  onStopRecording?: () => Promise<Blob | null>;
}

export function MediaCapture({
  plays,
  formations,
  onCapture,
  onStartRecording,
  onStopRecording,
}: MediaCaptureProps) {
  const [showExportDialog, setShowExportDialog] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isCapturing, setIsCapturing] = useState(false);
  const [exportType, setExportType] = useState<'photo' | 'video'>('photo');
  const [exportFormat, setExportFormat] = useState('png');
  const [selectedPlays, setSelectedPlays] = useState<string[]>([]);
  const [selectedFormations, setSelectedFormations] = useState<string[]>([]);
  const [exportName, setExportName] = useState('');

  const capturePhoto = useCallback(async () => {
    setIsCapturing(true);
    try {
      const dataUrl = await onCapture('football-field');
      if (dataUrl) {
        // Create download link
        const link = document.createElement('a');
        link.download = `${exportName || 'play'}-${new Date().toISOString().split('T')[0]}.${exportFormat}`;
        link.href = dataUrl;
        link.click();
        toast.success('Image captured and downloaded!');
      }
    } catch (error) {
      toast.error('Failed to capture image');
    } finally {
      setIsCapturing(false);
    }
  }, [onCapture, exportName, exportFormat]);

  const startVideoRecording = useCallback(() => {
    if (onStartRecording) {
      onStartRecording();
      setIsRecording(true);
      toast.info('Recording started...');
    }
  }, [onStartRecording]);

  const stopVideoRecording = useCallback(async () => {
    if (onStopRecording) {
      const blob = await onStopRecording();
      setIsRecording(false);
      if (blob) {
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.download = `${exportName || 'play-animation'}-${new Date().toISOString().split('T')[0]}.webm`;
        link.href = url;
        link.click();
        URL.revokeObjectURL(url);
        toast.success('Video recorded and downloaded!');
      }
    }
  }, [onStopRecording, exportName]);

  const togglePlaySelection = (playId: string) => {
    setSelectedPlays(prev => 
      prev.includes(playId) 
        ? prev.filter(id => id !== playId)
        : [...prev, playId]
    );
  };

  const toggleFormationSelection = (formationId: string) => {
    setSelectedFormations(prev => 
      prev.includes(formationId) 
        ? prev.filter(id => id !== formationId)
        : [...prev, formationId]
    );
  };

  const selectAll = (type: 'plays' | 'formations') => {
    if (type === 'plays') {
      setSelectedPlays(plays.map(p => p.id));
    } else {
      setSelectedFormations(formations.map(f => f.id));
    }
  };

  const clearAll = (type: 'plays' | 'formations') => {
    if (type === 'plays') {
      setSelectedPlays([]);
    } else {
      setSelectedFormations([]);
    }
  };

  return (
    <>
      {/* Quick Capture Buttons */}
      <div className="flex items-center gap-1">
        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => capturePhoto()}
          disabled={isCapturing}
        >
          {isCapturing ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : (
            <Camera className="w-4 h-4" />
          )}
        </Button>

        {onStartRecording && onStopRecording && (
          <Button
            variant={isRecording ? "destructive" : "outline"}
            size="icon"
            className="h-8 w-8"
            onClick={isRecording ? stopVideoRecording : startVideoRecording}
          >
            <Video className={`w-4 h-4 ${isRecording ? 'animate-pulse' : ''}`} />
          </Button>
        )}

        <Button
          variant="outline"
          size="icon"
          className="h-8 w-8"
          onClick={() => setShowExportDialog(true)}
        >
          <Download className="w-4 h-4" />
        </Button>
      </div>

      {/* Export Dialog */}
      <Dialog open={showExportDialog} onOpenChange={setShowExportDialog}>
        <DialogContent className="max-w-lg max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Export Plays & Formations</DialogTitle>
            <DialogDescription>
              Select plays and formations to export as images or videos
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4">
            {/* Export Settings */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>Export Type</Label>
                <Select value={exportType} onValueChange={(v) => setExportType(v as 'photo' | 'video')}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="photo">Photos (PNG/JPG)</SelectItem>
                    <SelectItem value="video">Video Animation</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-2">
                <Label>Format</Label>
                <Select value={exportFormat} onValueChange={setExportFormat}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {exportType === 'photo' ? (
                      <>
                        <SelectItem value="png">PNG (High Quality)</SelectItem>
                        <SelectItem value="jpg">JPG (Smaller Size)</SelectItem>
                      </>
                    ) : (
                      <>
                        <SelectItem value="webm">WebM</SelectItem>
                        <SelectItem value="gif">GIF</SelectItem>
                      </>
                    )}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label>File Name Prefix</Label>
              <Input
                placeholder="e.g., gameday-plays"
                value={exportName}
                onChange={(e) => setExportName(e.target.value)}
              />
            </div>

            {/* Play Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Plays ({selectedPlays.length} selected)</Label>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => selectAll('plays')}>
                    Select All
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => clearAll('plays')}>
                    Clear
                  </Button>
                </div>
              </div>
              <div className="border rounded-lg p-2 max-h-32 overflow-y-auto space-y-1">
                {plays.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No plays available</p>
                ) : (
                  plays.map(play => (
                    <label key={play.id} className="flex items-center gap-2 p-1 hover:bg-muted rounded cursor-pointer">
                      <Checkbox
                        checked={selectedPlays.includes(play.id)}
                        onCheckedChange={() => togglePlaySelection(play.id)}
                      />
                      <span className="text-sm">{play.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>

            {/* Formation Selection */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <Label>Formations ({selectedFormations.length} selected)</Label>
                <div className="flex gap-2">
                  <Button variant="ghost" size="sm" onClick={() => selectAll('formations')}>
                    Select All
                  </Button>
                  <Button variant="ghost" size="sm" onClick={() => clearAll('formations')}>
                    Clear
                  </Button>
                </div>
              </div>
              <div className="border rounded-lg p-2 max-h-32 overflow-y-auto space-y-1">
                {formations.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No formations available</p>
                ) : (
                  formations.map(formation => (
                    <label key={formation.id} className="flex items-center gap-2 p-1 hover:bg-muted rounded cursor-pointer">
                      <Checkbox
                        checked={selectedFormations.includes(formation.id)}
                        onCheckedChange={() => toggleFormationSelection(formation.id)}
                      />
                      <span className="text-sm">{formation.name}</span>
                    </label>
                  ))
                )}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowExportDialog(false)}>
              Cancel
            </Button>
            <Button 
              onClick={capturePhoto}
              disabled={isCapturing || (selectedPlays.length === 0 && selectedFormations.length === 0)}
            >
              {isCapturing ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  Exporting...
                </>
              ) : (
                <>
                  <Download className="w-4 h-4 mr-2" />
                  Export Selected
                </>
              )}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
