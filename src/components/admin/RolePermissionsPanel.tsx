import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Switch } from '@/components/ui/switch';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AppRole, ROLE_LABELS, ADMIN_ROLES, COACH_ROLES } from '@/types';
import { useRolePermissions, MODULES, SENSITIVE_DATA, FEATURE_FLAGS } from '@/hooks/useRolePermissions';
import { Shield, Eye, Pencil, Lock, Unlock, RefreshCw, Crown, UserCheck, Users, ToggleLeft } from 'lucide-react';
import { toast } from 'sonner';

const ROLE_ORDER: AppRole[] = ['head_coach', 'co_head_coach', 'assistant_coach', 'temp_coach', 'stat_keeper', 'parent_helper', 'parent'];

const getRoleIcon = (role: AppRole) => {
  if (ADMIN_ROLES.includes(role)) return <Crown className="w-4 h-4 text-primary" />;
  if (COACH_ROLES.includes(role)) return <UserCheck className="w-4 h-4 text-secondary-foreground" />;
  return <Users className="w-4 h-4 text-muted-foreground" />;
};

export function RolePermissionsPanel() {
  const { allPermissions, getPermissionsForRole, updatePermission, isLoading } = useRolePermissions();
  const [selectedRole, setSelectedRole] = useState<AppRole>('assistant_coach');

  const handleToggle = (
    permissionType: 'module' | 'data' | 'feature',
    permissionKey: string,
    field: 'view' | 'edit',
    currentValue: boolean
  ) => {
    const perm = getPermissionsForRole(selectedRole).find(
      p => p.permission_type === permissionType && p.permission_key === permissionKey
    );
    
    if (!perm) return;

    const newCanView = field === 'view' ? !currentValue : perm.can_view;
    const newCanEdit = field === 'edit' ? !currentValue : perm.can_edit;

    // If removing view, also remove edit
    const finalCanEdit = !newCanView ? false : newCanEdit;

    updatePermission.mutate(
      {
        role: selectedRole,
        permissionType,
        permissionKey,
        canView: newCanView,
        canEdit: finalCanEdit,
      },
      {
        onSuccess: () => {
          toast.success(`Updated ${permissionKey} permissions for ${ROLE_LABELS[selectedRole]}`);
        },
        onError: (err) => {
          toast.error('Failed to update: ' + err.message);
        },
      }
    );
  };

  const rolePermissions = getPermissionsForRole(selectedRole);
  const modulePerms = rolePermissions.filter(p => p.permission_type === 'module');
  const dataPerms = rolePermissions.filter(p => p.permission_type === 'data');
  const featurePerms = rolePermissions.filter(p => p.permission_type === 'feature');

  const isAdminRole = ADMIN_ROLES.includes(selectedRole);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Shield className="w-5 h-5" />
          Role Permissions
        </CardTitle>
        <CardDescription>
          Control what each role can view and edit. Admin roles (Head Coach, Co-Head Coach) have full access.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Role selector */}
        <div className="flex flex-wrap gap-2">
          {ROLE_ORDER.map((role) => (
            <Button
              key={role}
              variant={selectedRole === role ? 'default' : 'outline'}
              size="sm"
              onClick={() => setSelectedRole(role)}
              className="gap-2"
            >
              {getRoleIcon(role)}
              {ROLE_LABELS[role]}
            </Button>
          ))}
        </div>

        {isAdminRole && (
          <div className="p-3 bg-primary/10 rounded-lg border border-primary/20 flex items-center gap-2">
            <Lock className="w-4 h-4 text-primary" />
            <span className="text-sm">
              Admin roles have full access to all modules and data. Permissions cannot be restricted.
            </span>
          </div>
        )}

        <Tabs defaultValue="modules">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="modules" className="gap-2">
              <Eye className="w-4 h-4" />
              Modules
            </TabsTrigger>
            <TabsTrigger value="data" className="gap-2">
              <Lock className="w-4 h-4" />
              Data
            </TabsTrigger>
            <TabsTrigger value="features" className="gap-2">
              <ToggleLeft className="w-4 h-4" />
              Features
            </TabsTrigger>
          </TabsList>

          <TabsContent value="modules" className="mt-4">
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Module</TableHead>
                    <TableHead className="w-[100px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Eye className="w-3 h-3" /> View
                      </div>
                    </TableHead>
                    <TableHead className="w-[100px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Pencil className="w-3 h-3" /> Edit
                      </div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {MODULES.map((mod) => {
                    const perm = modulePerms.find(p => p.permission_key === mod.key);
                    const canView = perm?.can_view ?? false;
                    const canEdit = perm?.can_edit ?? false;

                    return (
                      <TableRow key={mod.key}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{mod.label}</div>
                            <div className="text-xs text-muted-foreground">{mod.description}</div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={canView}
                            onCheckedChange={() => handleToggle('module', mod.key, 'view', canView)}
                            disabled={isAdminRole || updatePermission.isPending}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={canEdit}
                            onCheckedChange={() => handleToggle('module', mod.key, 'edit', canEdit)}
                            disabled={isAdminRole || !canView || updatePermission.isPending}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>
          </TabsContent>

          <TabsContent value="data" className="mt-4">
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Data Type</TableHead>
                    <TableHead className="w-[100px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Eye className="w-3 h-3" /> View
                      </div>
                    </TableHead>
                    <TableHead className="w-[100px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Pencil className="w-3 h-3" /> Edit
                      </div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {SENSITIVE_DATA.map((data) => {
                    const perm = dataPerms.find(p => p.permission_key === data.key);
                    const canView = perm?.can_view ?? false;
                    const canEdit = perm?.can_edit ?? false;

                    return (
                      <TableRow key={data.key}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <Lock className="w-4 h-4 text-warning" />
                            <div>
                              <div className="font-medium">{data.label}</div>
                              <div className="text-xs text-muted-foreground">{data.description}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={canView}
                            onCheckedChange={() => handleToggle('data', data.key, 'view', canView)}
                            disabled={isAdminRole || updatePermission.isPending}
                          />
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={canEdit}
                            onCheckedChange={() => handleToggle('data', data.key, 'edit', canEdit)}
                            disabled={isAdminRole || !canView || updatePermission.isPending}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 p-3 bg-warning/10 rounded-lg border border-warning/20">
              <div className="flex items-start gap-2">
                <Lock className="w-4 h-4 text-warning mt-0.5" />
                <div className="text-sm">
                  <strong>Sensitive Data Protection</strong>
                  <p className="text-muted-foreground text-xs mt-1">
                    These settings control access to confidential player information. 
                    Parent roles should not have access to other children's data.
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>

          <TabsContent value="features" className="mt-4">
            <div className="rounded-lg border overflow-hidden">
              <Table>
                <TableHeader>
                  <TableRow className="bg-muted/50">
                    <TableHead>Feature</TableHead>
                    <TableHead className="w-[100px] text-center">
                      <div className="flex items-center justify-center gap-1">
                        <Unlock className="w-3 h-3" /> Enabled
                      </div>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {FEATURE_FLAGS.map((feature) => {
                    const perm = featurePerms.find(p => p.permission_key === feature.key);
                    const isEnabled = perm?.can_view ?? false;

                    return (
                      <TableRow key={feature.key}>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <ToggleLeft className="w-4 h-4 text-primary" />
                            <div>
                              <div className="font-medium">{feature.label}</div>
                              <div className="text-xs text-muted-foreground">{feature.description}</div>
                            </div>
                          </div>
                        </TableCell>
                        <TableCell className="text-center">
                          <Switch
                            checked={isEnabled}
                            onCheckedChange={() => handleToggle('feature', feature.key, 'view', isEnabled)}
                            disabled={isAdminRole || updatePermission.isPending}
                          />
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <div className="mt-4 p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="flex items-start gap-2">
                <ToggleLeft className="w-4 h-4 text-primary mt-0.5" />
                <div className="text-sm">
                  <strong>Feature Access</strong>
                  <p className="text-muted-foreground text-xs mt-1">
                    Control access to advanced features. Admin roles always have access to all features.
                  </p>
                </div>
              </div>
            </div>
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
}
