import { useState } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger, DialogFooter } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from '@/components/ui/alert-dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Switch } from '@/components/ui/switch';
import { Textarea } from '@/components/ui/textarea';
import { AppRole, ROLE_LABELS, ROLE_DESCRIPTIONS, ADMIN_ROLES, COACH_ROLES } from '@/types';
import { supabase } from '@/integrations/supabase/client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { usePlayers } from '@/hooks/usePlayers';
import {
  Users, Shield, Trash2, Edit, UserPlus, Copy, Check, Mail, Crown, UserCheck,
  AlertCircle, Search, RefreshCw, Ban, Clock, Phone, Key, Send, Link2, UserX,
  Calendar, User, AlertTriangle, Zap
} from 'lucide-react';
import { toast } from 'sonner';
import { format, formatDistanceToNow } from 'date-fns';
import { Checkbox } from '@/components/ui/checkbox';
import { DirectAddUserDialog } from './DirectAddUserDialog';
import { useCurrentTeam } from '@/hooks/useTeams';
import { buildInviteLink, createPendingInvite, isValidInviteEmail } from '@/lib/invites';
import { publicOrigin } from '@/lib/publicOrigin';
import { buildEmailInviteMessage } from '@/lib/appLinks';
import { leaveDemo } from '@/lib/demoExit';
import { isDemoMode } from '@/lib/demoTeam';
import { shareMessage } from '@/lib/share';

// Extended UserRole type with new fields
interface ExtendedUserRole {
  id: string;
  user_id: string;
  role: AppRole;
  name: string;
  created_at: string;
  email?: string | null;
  phone?: string | null;
  full_name?: string | null;
  is_blocked: boolean;
  blocked_at?: string | null;
  blocked_reason?: string | null;
  role_expires_at?: string | null;
  last_invite_sent_at?: string | null;
  emergency_contact_name?: string | null;
  emergency_contact_phone?: string | null;
  notes?: string | null;
  updated_at?: string | null;
}

interface UserPlayerLink {
  id: string;
  user_role_id: string;
  player_id: string;
  relationship: string;
  created_at: string;
}

const ROLE_ORDER: AppRole[] = ['head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach', 'stat_keeper', 'parent_helper', 'parent'];

const getRoleBadgeVariant = (role: AppRole) => {
  if (ADMIN_ROLES.includes(role)) return 'default';
  if (COACH_ROLES.includes(role)) return 'secondary';
  return 'outline';
};

const getRoleIcon = (role: AppRole) => {
  if (ADMIN_ROLES.includes(role)) return <Crown className="w-3 h-3" />;
  if (COACH_ROLES.includes(role)) return <UserCheck className="w-3 h-3" />;
  return null;
};

export function UserManagementPanel() {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const { players } = usePlayers();
  const { currentTeam } = useCurrentTeam();

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<ExtendedUserRole | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTab, setActiveTab] = useState('all');

  // Edit form state - expanded
  const [editName, setEditName] = useState('');
  const [editFullName, setEditFullName] = useState('');
  const [editRole, setEditRole] = useState<AppRole>('parent');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmergencyName, setEditEmergencyName] = useState('');
  const [editEmergencyPhone, setEditEmergencyPhone] = useState('');
  const [editNotes, setEditNotes] = useState('');
  const [editExpiration, setEditExpiration] = useState('');
  const [editLinkedPlayers, setEditLinkedPlayers] = useState<string[]>([]);

  // Invite form state
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<AppRole>('assistant_coach');
  const [inviteLink, setInviteLink] = useState('');
  const [copied, setCopied] = useState(false);

  // Fetch users with extended fields
  const { data: users = [], isLoading, refetch } = useQuery({
    queryKey: ['user_roles_extended'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_roles')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data as ExtendedUserRole[];
    },
  });

  // Fetch user-player links
  const { data: playerLinks = [] } = useQuery({
    queryKey: ['user_player_links'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('user_player_links')
        .select('*');
      if (error) throw error;
      return data as UserPlayerLink[];
    },
  });

  // Update user
  const updateUser = useMutation({
    mutationFn: async (updates: Partial<ExtendedUserRole> & { id: string }) => {
      const { id, ...data } = updates;
      const { error } = await supabase
        .from('user_roles')
        .update(data)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_roles_extended'] });
      toast.success('User updated successfully');
      setEditingUser(null);
    },
    onError: (error) => {
      toast.error('Failed to update: ' + error.message);
    },
  });

  // Block/unblock user
  const toggleBlock = useMutation({
    mutationFn: async ({ id, block, reason }: { id: string; block: boolean; reason?: string }) => {
      const updates: Partial<ExtendedUserRole> = {
        is_blocked: block,
        blocked_at: block ? new Date().toISOString() : null,
        blocked_reason: block ? reason : null,
      };
      const { error } = await supabase
        .from('user_roles')
        .update(updates)
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['user_roles_extended'] });
      toast.success(vars.block ? 'User blocked' : 'User unblocked');
    },
    onError: (error) => {
      toast.error('Failed: ' + error.message);
    },
  });

  // Delete user role
  const deleteRole = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase
        .from('user_roles')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_roles_extended'] });
      toast.success('User removed from team');
    },
    onError: (error) => {
      toast.error('Failed to remove: ' + error.message);
    },
  });

  // Update player links
  const updatePlayerLinks = useMutation({
    mutationFn: async ({ userRoleId, playerIds }: { userRoleId: string; playerIds: string[] }) => {
      // Delete existing links
      await supabase
        .from('user_player_links')
        .delete()
        .eq('user_role_id', userRoleId);

      // Insert new links
      if (playerIds.length > 0) {
        const links = playerIds.map(pid => ({
          user_role_id: userRoleId,
          player_id: pid,
          relationship: 'parent',
        }));
        const { error } = await supabase
          .from('user_player_links')
          .insert(links);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['user_player_links'] });
    },
  });

  // Resend invite
  const resendInvite = (userRole: ExtendedUserRole) => {
    const link = buildInviteLink(publicOrigin(), userRole.name);
    void sendInviteMessage(buildEmailInviteMessage(ROLE_LABELS[userRole.role], link, userRole.name));

    // Update last invite sent
    supabase
      .from('user_roles')
      .update({ last_invite_sent_at: new Date().toISOString() })
      .eq('id', userRole.id)
      .then(() => {
        queryClient.invalidateQueries({ queryKey: ['user_roles_extended'] });
      });
  };

  /** Hands the invite to the person's own apps and says what happened. */
  const sendInviteMessage = async (text: string) => {
    const outcome = await shareMessage({ title: 'Join CoachCompass', text });
    if (outcome === 'copied') toast.success('Invite copied. Paste it into a text or email.');
    if (outcome === 'failed') toast.error('Could not open sharing. Copy the link below instead.');
  };

  /** Invites are real, so the demo says so instead of pretending to send one. */
  const blockedInDemo = (): boolean => {
    if (!isDemoMode()) return false;
    toast.error('The demo cannot invite real people.', { action: { label: 'Start free', onClick: () => leaveDemo() } });
    return true;
  };

  // Password reset (opens mailto with reset instructions)
  const sendPasswordReset = (userRole: ExtendedUserRole) => {
    if (!userRole.email) {
      toast.error('No email on file for this user');
      return;
    }

    const subject = encodeURIComponent('Password Reset for CoachCompass');
    const body = encodeURIComponent(
      `Hi ${userRole.name},\n\nTo reset your CoachCompass password:\n\n1. Go to ${publicOrigin()}/auth\n2. Click "Forgot Password"\n3. Enter your email: ${userRole.email}\n4. Check your email for the reset link\n\nIf you need help, contact your Head Coach.`
    );

    window.location.href = `mailto:${userRole.email}?subject=${subject}&body=${body}`;
  };

  // The link carries no role; the role is bound to the invited email via pending_invites.
  const generateInviteLink = () => {
    const link = buildInviteLink(publicOrigin(), inviteName);
    setInviteLink(link);
    return link;
  };

  const recordInvite = async (): Promise<boolean> => {
    if (!isValidInviteEmail(inviteEmail)) {
      toast.error('Enter the invitee email: the role is granted to that email when they sign up');
      return false;
    }
    const { error } = await createPendingInvite(supabase, {
      email: inviteEmail,
      role: inviteRole,
      teamId: currentTeam?.id,
      displayName: inviteName,
    });
    if (error) {
      // An open invite for this email + team already exists — fine for copy/send:
      // the link carries no role and does not depend on a new invite row.
      if (/already has an open invite/.test(error.message)) {
        queryClient.invalidateQueries({ queryKey: ['pending_invites'] });
        return true;
      }
      toast.error('Could not record invite: ' + error.message);
      return false;
    }
    queryClient.invalidateQueries({ queryKey: ['pending_invites'] });
    return true;
  };

  const copyInviteLink = async () => {
    if (blockedInDemo()) return;
    if (!(await recordInvite())) return;
    const link = inviteLink || generateInviteLink();
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      toast.success('Link copied!');
      setTimeout(() => setCopied(false), 2000);
    } catch {
      await sendInviteMessage(buildEmailInviteMessage(ROLE_LABELS[inviteRole], link, inviteName));
    }
  };

  const handleSendEmail = async () => {
    if (!inviteName) {
      toast.error('Please enter a name');
      return;
    }
    if (blockedInDemo()) return;
    if (!(await recordInvite())) return;

    const link = generateInviteLink();
    await sendInviteMessage(buildEmailInviteMessage(ROLE_LABELS[inviteRole], link, inviteName));
  };

  const resetInviteForm = () => {
    setInviteName('');
    setInviteEmail('');
    setInviteRole('assistant_coach');
    setInviteLink('');
    setCopied(false);
  };

  const openEditDialog = (userRole: ExtendedUserRole) => {
    setEditName(userRole.name);
    setEditFullName(userRole.full_name || '');
    setEditRole(userRole.role);
    setEditEmail(userRole.email || '');
    setEditPhone(userRole.phone || '');
    setEditEmergencyName(userRole.emergency_contact_name || '');
    setEditEmergencyPhone(userRole.emergency_contact_phone || '');
    setEditNotes(userRole.notes || '');
    setEditExpiration(userRole.role_expires_at ? userRole.role_expires_at.split('T')[0] : '');

    // Get linked players
    const links = playerLinks.filter(l => l.user_role_id === userRole.id);
    setEditLinkedPlayers(links.map(l => l.player_id));

    setEditingUser(userRole);
  };

  const handleSaveEdit = () => {
    if (!editingUser) return;

    updateUser.mutate({
      id: editingUser.id,
      name: editName,
      full_name: editFullName || null,
      role: editRole,
      email: editEmail || null,
      phone: editPhone || null,
      emergency_contact_name: editEmergencyName || null,
      emergency_contact_phone: editEmergencyPhone || null,
      notes: editNotes || null,
      role_expires_at: editExpiration ? new Date(editExpiration).toISOString() : null,
    });

    // Update player links
    updatePlayerLinks.mutate({
      userRoleId: editingUser.id,
      playerIds: editLinkedPlayers,
    });
  };

  // Filter users
  const filteredUsers = users.filter(u => {
    const matchesSearch = u.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      u.email?.toLowerCase().includes(searchQuery.toLowerCase()) ||
      ROLE_LABELS[u.role]?.toLowerCase().includes(searchQuery.toLowerCase());

    if (activeTab === 'all') return matchesSearch;
    if (activeTab === 'blocked') return matchesSearch && u.is_blocked;
    if (activeTab === 'expiring') {
      const expires = u.role_expires_at ? new Date(u.role_expires_at) : null;
      const soon = expires && expires.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000;
      return matchesSearch && soon;
    }
    return matchesSearch;
  });

  // Stats
  const blockedCount = users.filter(u => u.is_blocked).length;
  const expiringCount = users.filter(u => {
    const expires = u.role_expires_at ? new Date(u.role_expires_at) : null;
    return expires && expires.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000;
  }).length;

  const getStatusBadge = (userRole: ExtendedUserRole) => {
    if (userRole.is_blocked) {
      return <Badge variant="destructive" className="gap-1"><Ban className="w-3 h-3" />Blocked</Badge>;
    }
    if (userRole.role_expires_at) {
      const expires = new Date(userRole.role_expires_at);
      const isExpired = expires < new Date();
      const isSoon = expires.getTime() - Date.now() < 7 * 24 * 60 * 60 * 1000;
      if (isExpired) {
        return <Badge variant="destructive" className="gap-1"><Clock className="w-3 h-3" />Expired</Badge>;
      }
      if (isSoon) {
        return <Badge variant="outline" className="gap-1 text-warning border-warning"><Clock className="w-3 h-3" />Expires {formatDistanceToNow(expires, { addSuffix: true })}</Badge>;
      }
    }
    return null;
  };

  return (
    <div className="space-y-6">
      {/* Header with actions */}
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
        <div className="flex items-center gap-3 flex-1 w-full sm:w-auto">
          <div className="relative flex-1 max-w-sm">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <Input
              placeholder="Search users..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-9"
            />
          </div>
          <Button variant="outline" size="icon" onClick={() => refetch()} disabled={isLoading}>
            <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
          </Button>
        </div>

        <div className="flex gap-2 w-full sm:w-auto">
          {/* Quick Add Button - Direct database insert */}
          <DirectAddUserDialog
            trigger={
              <Button variant="default" className="gap-2 flex-1 sm:flex-none">
                <Zap className="w-4 h-4" />
                Quick Add
              </Button>
            }
          />

          {/* Invite via Link/Email */}
          <Dialog open={isInviteOpen} onOpenChange={(open) => {
            setIsInviteOpen(open);
            if (!open) resetInviteForm();
          }}>
            <DialogTrigger asChild>
              <Button variant="outline" className="gap-2 flex-1 sm:flex-none">
                <UserPlus className="w-4 h-4" />
                Invite
              </Button>
            </DialogTrigger>
          <DialogContent className="sm:max-w-md">
            <DialogHeader>
              <DialogTitle className="flex items-center gap-2">
                <UserPlus className="w-5 h-5" />
                Invite Team Member
              </DialogTitle>
              <DialogDescription>
                Generate an invite link or send an email invitation.
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4 py-4">
              <div className="space-y-2">
                <Label htmlFor="name">Name *</Label>
                <Input
                  id="name"
                  placeholder="First name"
                  value={inviteName}
                  onChange={(e) => {
                    setInviteName(e.target.value);
                    setInviteLink('');
                  }}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="email">Email (optional)</Label>
                <Input
                  id="email"
                  type="email"
                  placeholder="coach@example.com"
                  value={inviteEmail}
                  onChange={(e) => setInviteEmail(e.target.value)}
                />
              </div>

              <div className="space-y-2">
                <Label>Role</Label>
                <Select value={inviteRole} onValueChange={(v) => {
                  setInviteRole(v as AppRole);
                  setInviteLink('');
                }}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {ROLE_ORDER.map((role) => (
                      <SelectItem key={role} value={role}>
                        <div className="flex items-center gap-2">
                          {getRoleIcon(role)}
                          <span>{ROLE_LABELS[role]}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[inviteRole]}</p>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <Button
                  variant="outline"
                  onClick={copyInviteLink}
                  disabled={!inviteName}
                  className="gap-2"
                >
                  {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                  {copied ? 'Copied!' : 'Copy Link'}
                </Button>
                <Button
                  onClick={handleSendEmail}
                  disabled={!inviteName}
                  className="gap-2"
                >
                  <Mail className="w-4 h-4" />
                  Send invite
                </Button>
              </div>

              {inviteLink && (
                <div className="p-3 bg-muted rounded-lg">
                  <Label className="text-xs text-muted-foreground">Invite Link</Label>
                  <p className="text-xs break-all mt-1 font-mono">{inviteLink}</p>
                </div>
              )}
            </div>
          </DialogContent>
        </Dialog>
        </div>
      </div>

      {/* Status tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        <TabsList>
          <TabsTrigger value="all" className="gap-2">
            <Users className="w-4 h-4" />
            All ({users.length})
          </TabsTrigger>
          <TabsTrigger value="blocked" className="gap-2">
            <Ban className="w-4 h-4" />
            Blocked ({blockedCount})
          </TabsTrigger>
          <TabsTrigger value="expiring" className="gap-2">
            <Clock className="w-4 h-4" />
            Expiring ({expiringCount})
          </TabsTrigger>
        </TabsList>
      </Tabs>

      {/* User list */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Team Members ({filteredUsers.length})</CardTitle>
          <CardDescription>Manage roles, access, and contact information.</CardDescription>
        </CardHeader>
        <CardContent>
          {filteredUsers.length === 0 ? (
            <div className="text-center py-8 text-muted-foreground">
              <Users className="w-12 h-12 mx-auto mb-3 opacity-50" />
              <p>No team members found</p>
              <Button variant="link" onClick={() => setIsInviteOpen(true)}>
                Add your first team member
              </Button>
            </div>
          ) : (
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>User</TableHead>
                    <TableHead>Role</TableHead>
                    <TableHead className="hidden md:table-cell">Contact</TableHead>
                    <TableHead className="hidden sm:table-cell">Status</TableHead>
                    <TableHead className="w-[140px]">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {filteredUsers.map((userRole) => {
                    const isCurrentUser = userRole.user_id === user?.id;
                    const linkedPlayers = playerLinks.filter(l => l.user_role_id === userRole.id);

                    return (
                      <TableRow key={userRole.id} className={userRole.is_blocked ? 'opacity-60' : ''}>
                        <TableCell>
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 font-medium">
                              {userRole.name}
                              {isCurrentUser && (
                                <Badge variant="outline" className="text-[10px]">You</Badge>
                              )}
                            </div>
                            {userRole.full_name && userRole.full_name !== userRole.name && (
                              <p className="text-xs text-muted-foreground">{userRole.full_name}</p>
                            )}
                            {linkedPlayers.length > 0 && (
                              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                                <Link2 className="w-3 h-3" />
                                {linkedPlayers.length} player{linkedPlayers.length > 1 ? 's' : ''}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>
                          <Badge variant={getRoleBadgeVariant(userRole.role)} className="gap-1">
                            {getRoleIcon(userRole.role)}
                            {ROLE_LABELS[userRole.role]}
                          </Badge>
                        </TableCell>
                        <TableCell className="hidden md:table-cell">
                          <div className="space-y-1 text-xs">
                            {userRole.email && (
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Mail className="w-3 h-3" />
                                {userRole.email}
                              </div>
                            )}
                            {userRole.phone && (
                              <div className="flex items-center gap-1 text-muted-foreground">
                                <Phone className="w-3 h-3" />
                                {userRole.phone}
                              </div>
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="hidden sm:table-cell">
                          {getStatusBadge(userRole)}
                        </TableCell>
                        <TableCell>
                          <div className="flex gap-1 flex-wrap">
                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => openEditDialog(userRole)}
                              className="h-8 w-8"
                              title="Edit"
                            >
                              <Edit className="w-4 h-4" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => resendInvite(userRole)}
                              className="h-8 w-8"
                              title="Resend invite"
                            >
                              <Send className="w-4 h-4" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => sendPasswordReset(userRole)}
                              className="h-8 w-8"
                              title="Password reset"
                              disabled={!userRole.email}
                            >
                              <Key className="w-4 h-4" />
                            </Button>

                            <Button
                              variant="ghost"
                              size="icon"
                              onClick={() => toggleBlock.mutate({
                                id: userRole.id,
                                block: !userRole.is_blocked,
                                reason: 'Blocked by admin'
                              })}
                              disabled={isCurrentUser}
                              className={`h-8 w-8 ${userRole.is_blocked ? 'text-success' : 'text-destructive'}`}
                              title={userRole.is_blocked ? 'Unblock' : 'Block'}
                            >
                              {userRole.is_blocked ? <UserCheck className="w-4 h-4" /> : <Ban className="w-4 h-4" />}
                            </Button>

                            <AlertDialog>
                              <AlertDialogTrigger asChild>
                                <Button
                                  variant="ghost"
                                  size="icon"
                                  disabled={isCurrentUser}
                                  className="h-8 w-8 text-destructive hover:text-destructive"
                                  title="Remove"
                                >
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </AlertDialogTrigger>
                              <AlertDialogContent>
                                <AlertDialogHeader>
                                  <AlertDialogTitle>Remove {userRole.name}?</AlertDialogTitle>
                                  <AlertDialogDescription>
                                    This will remove their access to CoachCompass. They can be re-invited later.
                                  </AlertDialogDescription>
                                </AlertDialogHeader>
                                <AlertDialogFooter>
                                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                                  <AlertDialogAction
                                    onClick={() => deleteRole.mutate(userRole.id)}
                                    className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                                  >
                                    Remove
                                  </AlertDialogAction>
                                </AlertDialogFooter>
                              </AlertDialogContent>
                            </AlertDialog>
                          </div>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Edit User Dialog - Extended */}
      <Dialog
        open={!!editingUser}
        onOpenChange={(open) => {
          if (!open) setEditingUser(null);
        }}
      >
        <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Edit className="w-5 h-5" />
              Edit {editingUser?.name}
            </DialogTitle>
            <DialogDescription>Update profile, role, and access settings.</DialogDescription>
          </DialogHeader>

          {editingUser && (
            <Tabs defaultValue="profile" className="w-full">
              <TabsList className="grid w-full grid-cols-3">
                <TabsTrigger value="profile">Profile</TabsTrigger>
                <TabsTrigger value="access">Access</TabsTrigger>
                <TabsTrigger value="links">Players</TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-4 mt-4">
                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Display Name *</Label>
                    <Input value={editName} onChange={(e) => setEditName(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Full Name</Label>
                    <Input value={editFullName} onChange={(e) => setEditFullName(e.target.value)} placeholder="First Last" />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="space-y-2">
                    <Label>Email</Label>
                    <Input type="email" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} />
                  </div>
                  <div className="space-y-2">
                    <Label>Phone</Label>
                    <Input type="tel" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-warning" />
                    Emergency Contact
                  </Label>
                  <div className="grid grid-cols-2 gap-3">
                    <Input value={editEmergencyName} onChange={(e) => setEditEmergencyName(e.target.value)} placeholder="Contact name" />
                    <Input type="tel" value={editEmergencyPhone} onChange={(e) => setEditEmergencyPhone(e.target.value)} placeholder="Phone" />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label>Notes</Label>
                  <Textarea value={editNotes} onChange={(e) => setEditNotes(e.target.value)} placeholder="Internal notes..." rows={2} />
                </div>
              </TabsContent>

              <TabsContent value="access" className="space-y-4 mt-4">
                <div className="space-y-2">
                  <Label>Role</Label>
                  <Select value={editRole} onValueChange={(v) => setEditRole(v as AppRole)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {ROLE_ORDER.map((role) => (
                        <SelectItem key={role} value={role}>
                          <div className="flex items-center gap-2">
                            {getRoleIcon(role)}
                            <span>{ROLE_LABELS[role]}</span>
                          </div>
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <p className="text-xs text-muted-foreground">{ROLE_DESCRIPTIONS[editRole]}</p>
                </div>

                <div className="space-y-2">
                  <Label className="flex items-center gap-2">
                    <Calendar className="w-4 h-4" />
                    Role Expiration (optional)
                  </Label>
                  <Input
                    type="date"
                    value={editExpiration}
                    onChange={(e) => setEditExpiration(e.target.value)}
                    min={new Date().toISOString().split('T')[0]}
                  />
                  <p className="text-xs text-muted-foreground">
                    Set for temp coaches or game-day helpers. Leave blank for permanent access.
                  </p>
                </div>

                {editingUser.is_blocked && (
                  <div className="p-3 bg-destructive/10 rounded-lg border border-destructive/20">
                    <div className="flex items-center gap-2 text-destructive font-medium">
                      <Ban className="w-4 h-4" />
                      User is blocked
                    </div>
                    {editingUser.blocked_at && (
                      <p className="text-xs text-muted-foreground mt-1">
                        Blocked {format(new Date(editingUser.blocked_at), 'MMM d, yyyy')}
                      </p>
                    )}
                    {editingUser.blocked_reason && (
                      <p className="text-xs mt-1">{editingUser.blocked_reason}</p>
                    )}
                  </div>
                )}
              </TabsContent>

              <TabsContent value="links" className="space-y-4 mt-4">
                <Label>Linked Players (family members)</Label>
                <div className="space-y-2 max-h-48 overflow-y-auto border rounded-lg p-2">
                  {players.map((player) => (
                    <div key={player.id} className="flex items-center gap-2">
                      <Checkbox
                        checked={editLinkedPlayers.includes(player.id)}
                        onCheckedChange={(checked) => {
                          if (checked) {
                            setEditLinkedPlayers([...editLinkedPlayers, player.id]);
                          } else {
                            setEditLinkedPlayers(editLinkedPlayers.filter(id => id !== player.id));
                          }
                        }}
                      />
                      <span className="text-sm">
                        #{player.jersey_number} {player.name} {player.last_name}
                      </span>
                    </div>
                  ))}
                </div>
                <p className="text-xs text-muted-foreground">
                  Link parents to their children on the roster.
                </p>
              </TabsContent>
            </Tabs>
          )}

          <DialogFooter className="mt-4">
            <Button variant="outline" onClick={() => setEditingUser(null)}>Cancel</Button>
            <Button onClick={handleSaveEdit} disabled={updateUser.isPending}>
              {updateUser.isPending ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
