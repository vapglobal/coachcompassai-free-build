import React, { createContext, useContext, useState, useEffect, ReactNode } from 'react';
import { User, Session } from '@supabase/supabase-js';
import { supabase } from '@/integrations/supabase/client';
import { useQueryClient } from '@tanstack/react-query';
import { claimOfflineDataForUser, getOfflineOwner, ROLE_CACHE_PREFIX } from '@/lib/offlineDb';
import { UserRole, ADMIN_ROLES, COACH_ROLES } from '@/types';
import { safeDestination } from '@/lib/authDestination';
import { pickPrimaryRole } from '@/lib/invites';
import { publicOrigin } from '@/lib/publicOrigin';
import { linkPushToMember } from '@/lib/pushNative';
import { isDemoMode } from '@/lib/demoTeam';
import { syncStoredSession } from '@/lib/biometricAuth';
import { signOutEverywhere as signOutEverywhereOnServer, signOutThisDevice } from '@/lib/biometricSignIn';

interface AuthContextType {
  user: User | null;
  session: Session | null;
  userRole: UserRole | null;
  isLoading: boolean;
  isCoach: boolean;
  isHeadCoach: boolean;
  isAdmin: boolean;
  isParentHelper: boolean;
  isTempCoach: boolean;
  signIn: (email: string, password: string) => Promise<{ error: Error | null }>;
  signUp: (email: string, password: string, name: string, nextPath?: string) => Promise<{ error: Error | null }>;
  /** Signs this device out. Other devices stay signed in; a saved Face ID sign-in stays on the phone. */
  signOut: () => Promise<void>;
  /** Ends every session on every device and removes the saved Face ID sign-in. Needs a connection. */
  signOutEverywhere: () => Promise<{ error: Error | null }>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [userRole, setUserRole] = useState<UserRole | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  // Per-coach device cache: same coach => keep everything for instant reopen;
  // different coach => drop in-memory + on-device data before anything renders.
  const claimDevice = (userId: string): boolean => {
    const owner = getOfflineOwner();
    if (owner && owner !== userId) queryClient.clear();
    void claimOfflineDataForUser(userId);
    try {
      const cached = localStorage.getItem(ROLE_CACHE_PREFIX + userId);
      if (cached) { setUserRole(JSON.parse(cached) as UserRole); return true; }
    } catch { /* ignore */ }
    return false;
  };

  const fetchUserRole = async (userId: string) => {
    // Claim any invite issued to this (confirmed) email before reading roles.
    // Best-effort: the signup trigger already claims on confirmation.
    try { await supabase.rpc('claim_my_pending_invites'); } catch { /* offline or not yet deployed */ }

    // Roles are assigned server-side only; a user may hold several rows.
    const { data: rows, error } = await supabase
      .from('user_roles')
      .select('*')
      .eq('user_id', userId);
    const data = pickPrimaryRole(rows as UserRole[] | null);

    if (!error && data) {
      setUserRole(data);
      try { localStorage.setItem(ROLE_CACHE_PREFIX + userId, JSON.stringify(data)); } catch { /* ignore */ }
    }
  };

  // Tie this iPhone's push token to the signed-in member on any screen, not only the dashboard trial banner:
  // owner and trial pushes go only to devices labelled cc:<member id>. Demo mode never links.
  useEffect(() => {
    const id = user?.id;
    if (!id || isDemoMode()) return;
    void linkPushToMember(id).catch(() => undefined);
  }, [user?.id]);

  useEffect(() => {
    // Set up auth state listener FIRST
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      (event, session) => {
        console.log('[Auth] State change:', event, session?.user?.email);
        // Face ID sign-in (native app only): keep the Keychain copy of the refresh token current,
        // drop it when a different coach signs in. Sign-out keeps it. No-op on the web.
        void syncStoredSession(event, session);
        
        // Handle different auth events
        if (event === 'SIGNED_OUT') {
          setSession(null);
          setUser(null);
          setUserRole(null);
          setIsLoading(false);
          return;
        }
        
        if (event === 'TOKEN_REFRESHED') {
          console.log('[Auth] Token refreshed successfully');
        }
        
        setSession(session);
        setUser(session?.user ?? null);
        
        if (session?.user) {
          const hasCachedRole = claimDevice(session.user.id);
          // Cached role => open instantly and refresh in the background.
          if (!hasCachedRole) setIsLoading(true);
          setTimeout(() => {
            void fetchUserRole(session.user.id).finally(() => setIsLoading(false));
          }, 0);
        } else {
          setUserRole(null);
          setIsLoading(false);
        }
      }
    );

    // THEN check for existing session
    supabase.auth.getSession().then(async ({ data: { session }, error }) => {
      if (error) {
        console.error('[Auth] Error getting session:', error);
        setIsLoading(false);
        return;
      }
      
      console.log('[Auth] Existing session:', session?.user?.email || 'none');
      setSession(session);
      setUser(session?.user ?? null);
      
      if (session?.user) {
        const hasCachedRole = claimDevice(session.user.id);
        if (hasCachedRole) { setIsLoading(false); void fetchUserRole(session.user.id); return; }
        await fetchUserRole(session.user.id);
      } else {
        // Support Demo Mode (Instant Head Coach) persistence
        const offlineOwner = getOfflineOwner();
        if (offlineOwner && offlineOwner.startsWith('cc-demo-')) {
          const cachedRole = localStorage.getItem(ROLE_CACHE_PREFIX + offlineOwner);
          let parsedRole: UserRole | null = null;
          try {
            if (cachedRole) parsedRole = JSON.parse(cachedRole);
          } catch { /* ignore */ }
          const demoUser: User = {
            id: offlineOwner,
            app_metadata: {},
            user_metadata: { name: 'Demo Coach', email: 'demo@coachcompass.engineware.ai' },
            aud: 'authenticated',
            created_at: new Date().toISOString(),
            email: 'demo@coachcompass.engineware.ai',
          } as User;
          setUser(demoUser);
          setUserRole(parsedRole || {
            id: 'demo-role-head-coach',
            user_id: offlineOwner,
            role: 'head_coach',
            name: 'Demo Coach',
            created_at: new Date().toISOString(),
          });
        }
      }
      setIsLoading(false);
    });

    return () => subscription.unsubscribe();
  }, []);

  const signIn = async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    return { error: error ? new Error(error.message) : null };
  };

  // The client never writes user_roles: a database trigger gives every new
  // account the lowest role, and team invites (pending_invites) raise it.
  const signUp = async (email: string, password: string, name: string, nextPath = '/') => {
    // The confirmation link returns to where they were headed (a team join link, for one).
    const redirectUrl = `${publicOrigin()}${safeDestination(nextPath) ?? '/'}`;

    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectUrl,
        data: { full_name: name, name },
      },
    });

    if (error) {
      return { error: new Error(error.message) };
    }

    return { error: null };
  };

  const clearDemoOwner = () => {
    try {
      localStorage.removeItem('coachcompass:offline-owner');
      // Every cached demo role, including ones older builds wrote.
      Object.keys(localStorage)
        .filter((k) => k.startsWith(ROLE_CACHE_PREFIX + 'cc-demo-'))
        .forEach((k) => localStorage.removeItem(k));
    } catch { /* ignore */ }
  };

  // Ordinary sign-out: this device only. A saved Face ID sign-in stays in the Keychain so the
  // sign-in screen can offer "Sign in with Face ID"; other devices stay signed in.
  const signOut = async () => {
    clearDemoOwner();
    await signOutThisDevice();
    setUser(null);
    setSession(null);
    setUserRole(null);
  };

  // "Sign out everywhere": every session on every device ends and the saved Face ID sign-in is
  // removed. Offline it changes nothing and returns the reason.
  const signOutEverywhere = async () => {
    const result = await signOutEverywhereOnServer();
    if (!result.signedOut) return { error: result.error };
    clearDemoOwner();
    setUser(null);
    setSession(null);
    setUserRole(null);
    return { error: result.error };
  };

  const isCoach = userRole?.role ? COACH_ROLES.includes(userRole.role) : false;
  const isHeadCoach = userRole?.role === 'head_coach' || userRole?.role === 'co_head_coach';
  const isAdmin = userRole?.role ? ADMIN_ROLES.includes(userRole.role) : false;
  const isParentHelper = userRole?.role === 'parent_helper';
  const isTempCoach = userRole?.role === 'temp_coach';

  return (
    <AuthContext.Provider value={{
      user,
      session,
      userRole,
      isLoading,
      isCoach,
      isHeadCoach,
      isAdmin,
      isParentHelper,
      isTempCoach,
      signIn,
      signUp,
      signOut,
      signOutEverywhere,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
