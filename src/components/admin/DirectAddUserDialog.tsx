import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AppRole, ROLE_LABELS, ROLE_DESCRIPTIONS, ADMIN_ROLES, COACH_ROLES } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { UserPlus, Crown, UserCheck, Zap } from 'lucide-react';
import { toast } from 'sonner';
import { useCurrentTeam } from '@/hooks/useTeams';
import { createPendingInvite, isValidInviteEmail } from '@/lib/invites';

const ROLE_ORDER: AppRole[] = ['head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach', 'stat_keeper', 'parent_helper', 'parent'];

const getRoleIcon = (role: AppRole) => {
  if (ADMIN_ROLES.includes(role)) return <Crown className="w-3 h-3" />;
  if (COACH_ROLES.includes(role)) return <UserCheck className="w-3 h-3" />;
  return null;
};

interface DirectAddUserDialogProps {
  trigger?: React.ReactNode;
}

export function DirectAddUserDialog({ trigger }: DirectAddUserDialogProps) {
  const [open, setOpen] = useState(false);
  const queryClient = useQueryClient();
  const { currentTeam } = useCurrentTeam();
  
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<AppRole>('assistant_coach');

  const createUser = useMutation({
    // No placeholder user_roles row: record an invite that the database turns
    // into a role + team membership when this email signs up and confirms.
    mutationFn: async () => {
      const { error } = await createPendingInvite(supabase, {
        email,
        role,
        teamId: currentTeam?.id,
        displayName: name,
        phone,
      });
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_roles_extended'] });
      queryClient.invalidateQueries({ queryKey: ['pending_invites'] });
      toast.success(`${name} invited as ${ROLE_LABELS[role]}. The role applies when they sign up with ${email.trim()}.`);
      resetForm();
      setOpen(false);
    },
    onError: (error) => {
      toast.error('Failed to add user: ' + error.message);
    },
  });

  const resetForm = () => {
    setName('');
    setEmail('');
    setPhone('');
    setRole('assistant_coach');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }
    if (!isValidInviteEmail(email)) {
      toast.error('Email is required: the role is bound to the email they sign up with');
      return;
    }
    if (!currentTeam) {
      toast.error('Select a team first');
      return;
    }
    createUser.mutate();
  };

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) resetForm(); }}>
      <DialogTrigger asChild>
        {trigger || (
          <Button variant="default" className="gap-2">
            <Zap className="w-4 h-4" />
            Quick Add
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-primary" />
            Quick Add User
          </DialogTitle>
          <DialogDescription>
            Invite a team member{currentTeam ? ` to ${currentTeam.name}` : ''}. They get this role when they sign up with this email.
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-4 py-4">
          <div className="space-y-2">
            <Label htmlFor="quick-name">Display Name *</Label>
            <Input
              id="quick-name"
              placeholder="Coach Sarah"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>
          
          
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-2">
              <Label htmlFor="quick-email">Email *</Label>
              <Input
                id="quick-email"
                type="email"
                placeholder="sarah@email.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="quick-phone">Phone</Label>
              <Input
                id="quick-phone"
                type="tel"
                placeholder="555-1234"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label>Role *</Label>
            <Select value={role} onValueChange={(v) => setRole(v as AppRole)}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {ROLE_ORDER.map((r) => (
                  <SelectItem key={r} value={r}>
                    <div className="flex items-center gap-2">
                      {getRoleIcon(r)}
                      <span>{ROLE_LABELS[r]}</span>
                    </div>
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[role]}</p>
          </div>
          
          <DialogFooter className="pt-4">
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={createUser.isPending} className="gap-2">
              <Zap className="w-4 h-4" />
              {createUser.isPending ? 'Adding...' : 'Add User'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
