import { useState } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Save, Loader2 } from 'lucide-react';
import { format } from 'date-fns';

interface SaveLineupDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  gameDate: Date;
  onSave: (name: string, notes?: string) => Promise<void>;
  defaultName?: string;
  isEditing?: boolean;
}

export function SaveLineupDialog({
  open,
  onOpenChange,
  gameDate,
  onSave,
  defaultName,
  isEditing = false,
}: SaveLineupDialogProps) {
  const [name, setName] = useState(defaultName || `Lineup ${format(gameDate, 'MMM d')}`);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    if (!name.trim()) return;
    setSaving(true);
    try {
      await onSave(name.trim(), notes.trim() || undefined);
      onOpenChange(false);
      setName(`Lineup ${format(gameDate, 'MMM d')}`);
      setNotes('');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <Save className="w-5 h-5 text-primary" />
            {isEditing ? 'Update Lineup' : 'Save Lineup'}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-2">
          <div className="space-y-2">
            <Label htmlFor="lineup-name">Lineup Name</Label>
            <Input
              id="lineup-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter a name..."
              autoFocus
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="lineup-notes">Notes (optional)</Label>
            <Textarea
              id="lineup-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Add any notes about this lineup..."
              rows={3}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button onClick={handleSave} disabled={saving || !name.trim()}>
            {saving ? (
              <>
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                Saving...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                {isEditing ? 'Update' : 'Save'}
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
