import { useQuery } from '@tanstack/react-query';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { isDemoMode } from '@/lib/demoTeam';

/**
 * True only for platform admins (the public.platform_admins table, checked by the
 * is_platform_admin RPC). Team roles such as head coach never count. Demo mode is
 * never a platform admin, and a failed or offline check means "no".
 */
export function usePlatformAdmin(): boolean {
  const { user } = useAuth();
  const userId = user?.id;
  const demo = isDemoMode();
  const { data } = useQuery({
    queryKey: ['is-platform-admin', userId],
    enabled: Boolean(userId) && !demo,
    staleTime: 10 * 60 * 1000,
    retry: false,
    queryFn: async () => {
      const { data: isAdmin, error } = await supabase.rpc('is_platform_admin', { _user_id: userId as string });
      if (error) return false;
      return isAdmin === true;
    },
  });
  return !demo && data === true;
}
