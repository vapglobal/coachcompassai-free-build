import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { AppRole } from '@/types';

export interface RolePermission {
  id: string;
  role: AppRole;
  permission_type: 'module' | 'data' | 'feature';
  permission_key: string;
  can_view: boolean;
  can_edit: boolean;
  created_at: string;
  updated_at: string;
}

export const MODULES = [
  { key: 'skills', label: 'Skills & Ratings', description: 'Player skill assessments' },
  { key: 'gameday', label: 'Game Day', description: 'Lineups and game management' },
  { key: 'whiteboard', label: 'Whiteboard', description: 'Play diagrams and strategy' },
  { key: 'analytics', label: 'Analytics', description: 'Team and player analytics' },
  { key: 'datahub', label: 'Data Hub', description: 'Direct data management' },
  { key: 'rules', label: 'Rules', description: 'League rules reference' },
  { key: 'stats', label: 'Stats', description: 'Game statistics tracking' },
  { key: 'roster', label: 'Roster', description: 'Player roster management' },
] as const;

export const SENSITIVE_DATA = [
  { key: 'player_skills', label: 'Player Skills', description: 'Skill ratings (1-5 scores)' },
  { key: 'player_contacts', label: 'Player Contacts', description: 'Parent/guardian contact info' },
  { key: 'coach_notes', label: 'Coach Notes', description: 'Private coaching notes' },
  { key: 'game_stats', label: 'Game Stats', description: 'Individual game statistics' },
] as const;

export const FEATURE_FLAGS = [
  { key: 'multi_team_access', label: 'Multi-Team Access', description: 'Can view and switch between multiple teams' },
] as const;

export function useRolePermissions() {
  const { userRole, isAdmin } = useAuth();
  const queryClient = useQueryClient();

  // Fetch all role permissions
  const { data: allPermissions = [], isLoading } = useQuery({
    queryKey: ['role_permissions'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('role_permissions')
        .select('*')
        .order('role');
      if (error) throw error;
      return data as RolePermission[];
    },
  });

  // Get permissions for current user's role
  const myPermissions = allPermissions.filter(p => p.role === userRole?.role);

  // Check if current user can access a module
  const canViewModule = (moduleKey: string): boolean => {
    if (isAdmin) return true;
    const perm = myPermissions.find(p => p.permission_type === 'module' && p.permission_key === moduleKey);
    return perm?.can_view ?? false;
  };

  const canEditModule = (moduleKey: string): boolean => {
    if (isAdmin) return true;
    const perm = myPermissions.find(p => p.permission_type === 'module' && p.permission_key === moduleKey);
    return perm?.can_edit ?? false;
  };

  // Check if current user can access sensitive data
  const canViewData = (dataKey: string): boolean => {
    if (isAdmin) return true;
    const perm = myPermissions.find(p => p.permission_type === 'data' && p.permission_key === dataKey);
    return perm?.can_view ?? false;
  };

  const canEditData = (dataKey: string): boolean => {
    if (isAdmin) return true;
    const perm = myPermissions.find(p => p.permission_type === 'data' && p.permission_key === dataKey);
    return perm?.can_edit ?? false;
  };

  // Check if current user has a feature flag enabled
  const hasFeature = (featureKey: string): boolean => {
    if (isAdmin) return true;
    const perm = myPermissions.find(p => p.permission_type === 'feature' && p.permission_key === featureKey);
    return perm?.can_view ?? false;
  };

  // Get permissions for a specific role (admin only)
  const getPermissionsForRole = (role: AppRole): RolePermission[] => {
    return allPermissions.filter(p => p.role === role);
  };

  // Update a permission (admin only)
  const updatePermission = useMutation({
    mutationFn: async ({ 
      role, 
      permissionType, 
      permissionKey, 
      canView, 
      canEdit 
    }: { 
      role: AppRole; 
      permissionType: 'module' | 'data' | 'feature'; 
      permissionKey: string; 
      canView: boolean; 
      canEdit: boolean;
    }) => {
      const { error } = await supabase
        .from('role_permissions')
        .update({ can_view: canView, can_edit: canEdit })
        .eq('role', role)
        .eq('permission_type', permissionType)
        .eq('permission_key', permissionKey);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['role_permissions'] });
    },
  });

  return {
    allPermissions,
    myPermissions,
    isLoading,
    canViewModule,
    canEditModule,
    canViewData,
    canEditData,
    hasFeature,
    getPermissionsForRole,
    updatePermission,
  };
}
