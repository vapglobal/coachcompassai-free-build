import { Navigate } from 'react-router-dom';
import { Capacitor } from '@capacitor/core';
import { useAuth } from '@/contexts/AuthContext';
import { useMyTeams } from '@/hooks/useTeamMembership';
import { TeamSetup } from '@/components/onboarding/TeamSetup';
import { SIGN_UP_PATH } from '@/lib/demoExit';
import { BrandLogo } from '@/components/BrandLogo';
import Dashboard from './Dashboard';
import Landing from './Landing';

/** A signed-in person with no team starts here; an unknown answer (offline, error) keeps the dashboard. */
function SignedInHome() {
  const teams = useMyTeams();
  if (teams.isSuccess && teams.data.length === 0) return <TeamSetup />;
  return <Dashboard />;
}

export default function Index() {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="text-center">
          <BrandLogo size={64} className="mx-auto mb-4 rounded-2xl" />
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto" />
        </div>
      </div>
    );
  }

  if (!user) {
    // The website is for the web. Inside the app the first screen is sign-up, never a marketing page.
    if (Capacitor.isNativePlatform()) return <Navigate to={SIGN_UP_PATH} replace />;
    return <Landing />;
  }

  return <SignedInHome />;
}
