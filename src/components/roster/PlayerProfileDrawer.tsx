import { useState, useCallback, useEffect, useRef } from 'react';
import { PlayerWithAttributes, SKILL_ATTRIBUTES, STRING_LABELS } from '@/types';
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { 
  Crown, Star, Calendar, School, Hash, Phone, Mail,
  User, Zap, Save, X, Edit2, Check, Camera
} from 'lucide-react';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { cn } from '@/lib/utils';
import { usePlayers } from '@/hooks/usePlayers';
import { usePlayerHistory } from '@/hooks/usePlayerHistory';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { uploadToCloudinary } from '@/lib/cloudinaryUpload';

interface PlayerProfileDrawerProps {
  player: PlayerWithAttributes | null;
  open: boolean;
  onClose: () => void;
}

export function PlayerProfileDrawer({ player, open, onClose }: PlayerProfileDrawerProps) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { updateAttributes } = usePlayers();
  const { awards } = usePlayerHistory(player?.id);
  const [notes, setNotes] = useState(player?.attributes?.coach_notes || '');
  const [hasChanges, setHasChanges] = useState(false);
  
  // Inline editing state
  const [editingField, setEditingField] = useState<string | null>(null);
  const [editValue, setEditValue] = useState<string>('');
  const [isAdmin, setIsAdmin] = useState(false);

  // Headshot upload state
  const [headshotStatus, setHeadshotStatus] = useState<'idle' | 'uploading' | 'error' | 'success'>('idle');
  const [headshotError, setHeadshotError] = useState<string | null>(null);
  const [headshotOverride, setHeadshotOverride] = useState<string | null | undefined>(undefined);
  const [lastHeadshotFile, setLastHeadshotFile] = useState<File | null>(null);
  const [isRemovingHeadshot, setIsRemovingHeadshot] = useState(false);
  const [headshotProgress, setHeadshotProgress] = useState(0);
  const uploadAbort = useRef<AbortController | null>(null);
  useEffect(() => () => uploadAbort.current?.abort(), []);

  // Check if user is admin/head coach
  useState(() => {
    const checkRole = async () => {
      if (!user) return;
      const { data } = await supabase.rpc('is_admin', { _user_id: user.id });
      setIsAdmin(!!data);
    };
    checkRole();
  });

  if (!player) return null;

  const handleNotesChange = (value: string) => {
    setNotes(value);
    setHasChanges(value !== (player.attributes?.coach_notes || ''));
  };

  const handleSaveNotes = () => {
    if (player.attributes) {
      updateAttributes.mutate({ 
        player_id: player.id, 
        coach_notes: notes 
      });
      setHasChanges(false);
      toast.success('Notes saved');
    }
  };

  const startEditing = (field: string, currentValue: string | number) => {
    if (!isAdmin) return;
    setEditingField(field);
    setEditValue(String(currentValue));
  };

  const cancelEditing = () => {
    setEditingField(null);
    setEditValue('');
  };

  const saveFieldEdit = async (field: string) => {
    if (!player || !editValue) return;

    try {
      // Handle skill attributes
      if (SKILL_ATTRIBUTES.some(a => a.key === field)) {
        const value = parseInt(editValue, 10);
        if (value < 1 || value > 10) {
          toast.error('Skill must be 1-10');
          return;
        }
        await supabase
          .from('player_attributes')
          .update({ [field]: value } as never)
          .eq('player_id', player.id);
      } 
      // Handle jersey number
      else if (field === 'jersey_number') {
        const value = parseInt(editValue, 10);
        if (isNaN(value)) {
          toast.error('Invalid jersey number');
          return;
        }
        await supabase
          .from('players')
          .update({ jersey_number: value })
          .eq('id', player.id);
      }
      // Handle string assignment
      else if (field === 'string_assignment') {
        const value = parseInt(editValue, 10);
        await supabase
          .from('players')
          .update({ string_assignment: value })
          .eq('id', player.id);
      }
      // Handle grade
      else if (field === 'grade') {
        await supabase
          .from('players')
          .update({ grade: editValue })
          .eq('id', player.id);
      }

      queryClient.invalidateQueries({ queryKey: ['players'] });
      toast.success(`${field.replace('_', ' ')} updated`);
      cancelEditing();
    } catch (error) {
      toast.error('Failed to save');
    }
  };

  const uploadHeadshot = async (file: File) => {
    if (!user) return;
    setLastHeadshotFile(file);
    setHeadshotStatus('uploading');
    setHeadshotProgress(0);
    setHeadshotError(null);
    uploadAbort.current?.abort();
    const controller = new AbortController();
    uploadAbort.current = controller;
    try {
      const uploaded = await uploadToCloudinary(file, `headshot-${player.id}-${file.name}`, setHeadshotProgress, controller.signal);
      if (controller.signal.aborted) return;
      setHeadshotProgress(96);
      const { error } = await supabase
        .from('players')
        .update({ headshot_url: uploaded.url })
        .eq('id', player.id);
      if (error) throw error;
      if (controller.signal.aborted) return;
      setHeadshotOverride(uploaded.url);
      await queryClient.invalidateQueries({ queryKey: ['players'] });
      setHeadshotProgress(100);
      setHeadshotStatus('success');
      setLastHeadshotFile(null);
      toast.success('Photo updated');
    } catch (error: any) {
      if (uploadAbort.current !== controller) return;
      setHeadshotStatus('error');
      setHeadshotError(error?.message || 'The photo could not be saved.');
      toast.error('Photo upload failed');
    } finally {
      if (uploadAbort.current === controller) uploadAbort.current = null;
    }
  };

  const removeHeadshot = async () => {
    setIsRemovingHeadshot(true);
    try {
      const { error } = await supabase
        .from('players')
        .update({ headshot_url: null })
        .eq('id', player.id);
      if (error) throw error;
      setHeadshotOverride(null);
      await queryClient.invalidateQueries({ queryKey: ['players'] });
      setHeadshotStatus('idle');
      setHeadshotError(null);
      setLastHeadshotFile(null);
      toast.success('Photo removed');
    } catch (error: any) {
      toast.error('Could not remove the photo');
    } finally {
      setIsRemovingHeadshot(false);
    }
  };

  const stringInfo = STRING_LABELS[player.string_assignment || 2];
  const currentHeadshot = headshotOverride !== undefined ? headshotOverride : player.headshot_url;

  return (
    <Sheet open={open} onOpenChange={onClose}>
      <SheetContent className="w-full sm:max-w-md overflow-y-auto">
        <SheetHeader className="pb-4">
          <div className="flex items-center gap-3">
            {/* Headshot / Jersey */}
            <div className="flex flex-col items-center gap-1">
              <div className="relative group">
                <Avatar className="w-16 h-16 border-2 border-primary">
                  <AvatarImage src={currentHeadshot || undefined} />
                  <AvatarFallback className="text-2xl font-black bg-primary text-primary-foreground">
                    {player.jersey_number}
                  </AvatarFallback>
                </Avatar>
                {headshotStatus === 'uploading' && (
                  <div className="absolute inset-0 flex items-center justify-center rounded-full bg-background/70">
                    <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
                  </div>
                )}
                {isAdmin && headshotStatus !== 'uploading' && (
                  <label className="absolute inset-0 flex cursor-pointer items-center justify-center rounded-full bg-background/60 opacity-100 transition-opacity sm:opacity-0 sm:group-hover:opacity-100 sm:focus-within:opacity-100">
                    <Camera className="h-5 w-5 text-foreground" />
                    <span className="sr-only">Change player photo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="sr-only"
                      onChange={async (e) => {
                        const input = e.currentTarget;
                        const file = e.target.files?.[0];
                        if (!file) return;
                        await uploadHeadshot(file);
                        input.value = '';
                      }}
                    />
                  </label>
                )}
              </div>
              {isAdmin && (
                <div className="flex flex-col items-center gap-1 min-h-[1.25rem]">
                  {headshotStatus === 'uploading' && (
                    <div role="status" aria-live="polite" className="min-w-24 text-center">
                      <p className="text-[11px] leading-tight text-muted-foreground">{headshotProgress >= 96 ? 'Saving photo…' : `Uploading ${headshotProgress}%`}</p>
                      <progress aria-label="Player photo upload" value={headshotProgress} max={100} className="mt-1 h-1.5 w-full accent-primary" />
                      <Button type="button" variant="ghost" size="sm" className="h-6 text-[11px]" onClick={() => uploadAbort.current?.abort()}>Cancel</Button>
                    </div>
                  )}
                  {headshotStatus === 'success' && (
                    <p role="status" className="text-[11px] text-primary leading-tight">Photo saved</p>
                  )}
                  {headshotStatus === 'error' && (
                    <div className="flex flex-col items-center gap-1">
                      <p role="alert" className="text-[11px] text-destructive leading-tight text-center max-w-[8rem]">
                        {headshotError}
                      </p>
                      {lastHeadshotFile && (
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          className="h-6 px-2 text-[11px]"
                          onClick={() => uploadHeadshot(lastHeadshotFile)}
                        >
                          Try again
                        </Button>
                      )}
                    </div>
                  )}
                  {currentHeadshot && headshotStatus !== 'uploading' && (
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 px-2 text-[11px] text-muted-foreground hover:text-destructive"
                      onClick={removeHeadshot}
                      disabled={isRemovingHeadshot}
                    >
                      {isRemovingHeadshot ? 'Removing…' : 'Remove photo'}
                    </Button>
                  )}
                </div>
              )}
            </div>
            <div className="flex-1">
              <SheetTitle className="text-xl font-black">
                {player.name} {player.last_name}
              </SheetTitle>
              <div className="flex items-center gap-2 mt-1">
                {/* Editable Jersey Number */}
                {editingField === 'jersey_number' ? (
                  <div className="flex items-center gap-1">
                    <Input
                      type="number"
                      value={editValue}
                      onChange={(e) => setEditValue(e.target.value)}
                      className="w-14 h-7 text-center p-1 text-xs"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') saveFieldEdit('jersey_number');
                        if (e.key === 'Escape') cancelEditing();
                      }}
                    />
                    <Button size="icon" variant="ghost" className="h-6 w-6" onClick={() => saveFieldEdit('jersey_number')}>
                      <Check className="w-3 h-3" />
                    </Button>
                  </div>
                ) : (
                  <Badge
                    variant="outline"
                    className={cn("text-sm font-black cursor-pointer", isAdmin && "hover:ring-1")}
                    onClick={() => startEditing('jersey_number', player.jersey_number)}
                  >
                    #{player.jersey_number}
                    {isAdmin && <Edit2 className="w-2 h-2 ml-1 opacity-50" />}
                  </Badge>
                )}
                {/* Editable String Assignment */}
                {isAdmin && editingField === 'string_assignment' ? (
                  <Select value={editValue} onValueChange={(v) => { setEditValue(v); saveFieldEdit('string_assignment'); }}>
                    <SelectTrigger className="h-6 w-24 text-xs">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="1">1st String</SelectItem>
                      <SelectItem value="2">2nd String</SelectItem>
                      <SelectItem value="3">3rd String</SelectItem>
                    </SelectContent>
                  </Select>
                ) : (
                  <Badge 
                    variant={stringInfo?.color === 'success' ? 'default' : 'secondary'} 
                    className={cn("text-xs cursor-pointer", isAdmin && "hover:ring-1")}
                    onClick={() => startEditing('string_assignment', player.string_assignment || 2)}
                  >
                    {stringInfo?.label || '2nd String'}
                    {isAdmin && <Edit2 className="w-2 h-2 ml-1 opacity-50" />}
                  </Badge>
                )}
                {player.captain_history && (
                  <Badge variant="outline" className="text-xs gap-1">
                    <Crown className="w-3 h-3" /> Captain
                  </Badge>
                )}
              </div>
            </div>
          </div>
        </SheetHeader>

        {/* Quick Info */}
        <div className="grid grid-cols-2 gap-2 py-3">
          {player.calculated_age && (
            <InfoPill icon={<Calendar className="w-3 h-3" />} label="Age" value={`${player.calculated_age}y`} />
          )}
          {/* Editable Grade */}
          {editingField === 'grade' ? (
            <div className="flex items-center gap-1 bg-muted/50 rounded-lg px-2 py-1.5">
              <Input
                value={editValue}
                onChange={(e) => setEditValue(e.target.value)}
                className="h-6 w-16 text-xs"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') saveFieldEdit('grade');
                  if (e.key === 'Escape') cancelEditing();
                }}
              />
              <Button size="icon" variant="ghost" className="h-5 w-5" onClick={() => saveFieldEdit('grade')}>
                <Check className="w-3 h-3" />
              </Button>
            </div>
          ) : (
            player.grade && (
              <InfoPill 
                icon={<School className="w-3 h-3" />} 
                label="Grade" 
                value={player.grade}
                onClick={isAdmin ? () => startEditing('grade', player.grade || '') : undefined}
                editable={isAdmin}
              />
            )
          )}
          {player.school && (
            <InfoPill icon={<School className="w-3 h-3" />} label="School" value={player.school} />
          )}
          <InfoPill icon={<Hash className="w-3 h-3" />} label="Jersey" value={`#${player.jersey_number}`} />
        </div>

        <Separator className="my-3" />

        {/* Skills - Now Editable */}
        {player.attributes && (
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="font-semibold flex items-center gap-2">
                <Zap className="w-4 h-4 text-primary" />
                Skills
                {isAdmin && <span className="text-xs text-muted-foreground">(tap to edit)</span>}
              </h3>
              {player.composite_score && (
                <Badge variant="outline" className="font-mono">
                  Σ {player.composite_score}
                </Badge>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              {SKILL_ATTRIBUTES.map(attr => {
                const value = player.attributes?.[attr.key as keyof typeof player.attributes] as number;
                const isEditing = editingField === attr.key;
                
                return (
                  <EditableSkillBar 
                    key={attr.key}
                    attrKey={attr.key}
                    label={attr.shortLabel} 
                    value={value}
                    isEditing={isEditing}
                    editValue={editValue}
                    onStartEdit={() => startEditing(attr.key, value)}
                    onEditValueChange={setEditValue}
                    onSave={() => saveFieldEdit(attr.key)}
                    onCancel={cancelEditing}
                    editable={isAdmin}
                  />
                );
              })}
            </div>
            {player.horse_score !== undefined && (
              <div className="flex items-center justify-between text-sm bg-muted/50 rounded-lg px-3 py-2">
                <span className="text-muted-foreground flex items-center gap-1">
                  CCIndex Score<sup className="text-[8px]">®</sup>
                </span>
                <span className="font-bold text-primary">{player.horse_score}</span>
              </div>
            )}
          </div>
        )}

        <Separator className="my-3" />

        {/* Coach Notes */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">Coach Notes</h3>
            {hasChanges && (
              <Button size="sm" variant="default" onClick={handleSaveNotes} className="h-7 gap-1">
                <Save className="w-3 h-3" /> Save
              </Button>
            )}
          </div>
          <Textarea
            value={notes}
            onChange={(e) => handleNotesChange(e.target.value)}
            placeholder="Add private notes about this player..."
            className="min-h-[80px] text-sm"
          />
        </div>

        {/* Contacts */}
        {player.contacts && player.contacts.length > 0 && (
          <>
            <Separator className="my-3" />
            <div className="space-y-2">
              <h3 className="font-semibold flex items-center gap-2">
                <User className="w-4 h-4" />
                Contacts
              </h3>
              {player.contacts.map(contact => (
                <div key={contact.id} className="bg-muted/50 rounded-lg p-3 space-y-1">
                  <div className="font-medium text-sm">{contact.contact_name}</div>
                  <div className="text-xs text-muted-foreground">{contact.relationship}</div>
                  {contact.phone && (
                    <a href={`tel:${contact.phone}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <Phone className="w-3 h-3" /> {contact.phone}
                    </a>
                  )}
                  {contact.email && (
                    <a href={`mailto:${contact.email}`} className="flex items-center gap-1 text-xs text-primary hover:underline">
                      <Mail className="w-3 h-3" /> {contact.email}
                    </a>
                  )}
                </div>
              ))}
            </div>
          </>
        )}

        {/* Awards */}
        {awards.length > 0 && (
          <>
            <Separator className="my-3" />
            <div className="space-y-2">
              <h3 className="font-semibold flex items-center gap-2">
                <Star className="w-4 h-4 text-primary" />
                Awards ({awards.length})
              </h3>
              <div className="flex flex-wrap gap-1">
                {awards.map(award => (
                  <Badge key={award.id} variant="secondary" className="text-xs">
                    {award.award_name}
                  </Badge>
                ))}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function InfoPill({ 
  icon, 
  label, 
  value, 
  onClick, 
  editable 
}: { 
  icon: React.ReactNode; 
  label: string; 
  value: string;
  onClick?: () => void;
  editable?: boolean;
}) {
  return (
    <div 
      className={cn(
        "flex items-center gap-2 bg-muted/50 rounded-lg px-2 py-1.5",
        editable && "cursor-pointer hover:bg-muted"
      )}
      onClick={onClick}
    >
      {icon}
      <span className="text-xs text-muted-foreground">{label}:</span>
      <span className="text-xs font-medium">{value}</span>
      {editable && <Edit2 className="w-2 h-2 text-muted-foreground" />}
    </div>
  );
}

function EditableSkillBar({ 
  attrKey,
  label, 
  value,
  isEditing,
  editValue,
  onStartEdit,
  onEditValueChange,
  onSave,
  onCancel,
  editable
}: { 
  attrKey: string;
  label: string; 
  value: number;
  isEditing: boolean;
  editValue: string;
  onStartEdit: () => void;
  onEditValueChange: (v: string) => void;
  onSave: () => void;
  onCancel: () => void;
  editable?: boolean;
}) {
  const percentage = (value / 10) * 100;
  
  if (isEditing) {
    return (
      <div className="space-y-1">
        <div className="flex items-center justify-between text-xs">
          <span className="text-muted-foreground">{label}</span>
          <div className="flex items-center gap-1">
            <Input
              type="number"
              min={1}
              max={10}
              value={editValue}
              onChange={(e) => onEditValueChange(e.target.value)}
              className="w-12 h-5 text-xs text-center p-0"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') onSave();
                if (e.key === 'Escape') onCancel();
              }}
            />
            <Button size="icon" variant="ghost" className="h-5 w-5" onClick={onSave}>
              <Check className="w-3 h-3" />
            </Button>
            <Button size="icon" variant="ghost" className="h-5 w-5" onClick={onCancel}>
              <X className="w-3 h-3" />
            </Button>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div 
      className={cn("space-y-1", editable && "cursor-pointer hover:bg-muted/50 rounded p-1 -m-1")}
      onClick={editable ? onStartEdit : undefined}
    >
      <div className="flex items-center justify-between text-xs">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-bold">{value}</span>
      </div>
      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
        <div 
          className={cn(
            "h-full rounded-full transition-all",
            value >= 8 && "bg-primary",
            value >= 6 && value < 8 && "bg-success",
            value >= 4 && value < 6 && "bg-muted-foreground",
            value < 4 && "bg-destructive/50"
          )}
          style={{ width: `${percentage}%` }}
        />
      </div>
    </div>
  );
}
