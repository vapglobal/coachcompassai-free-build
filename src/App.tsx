import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient } from "@tanstack/react-query";
import { PersistQueryClientProvider } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";
import { QUERY_CACHE_KEY, getOfflineOwner } from "@/lib/offlineDb";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { AuthProvider } from "@/contexts/AuthContext";
import { AiConsentHost } from "@/components/ai/AiConsentHost";
import { WatchHub } from "@/lib/watch/watchHub";
import { TeamThemeProvider } from "@/components/TeamThemeProvider";
import { ContentVisibilitySync } from "@/components/ContentVisibilitySync";
import { GameReminderSync } from "@/components/GameReminderSync";
import { FeedbackProvider } from "@/components/feedback/FeedbackProvider";
import { AttributionTracker } from "@/components/share/AttributionTracker";
import { BiometricGate } from "@/components/security/BiometricGate";

import Index from "./pages/Index";
import Auth from "./pages/Auth";
import StatTracker from "./pages/StatTracker";
import RosterManagement from "./pages/RosterManagement";
import SkillsRoster from "./pages/SkillsRoster";
import Whiteboard from "./pages/Whiteboard";
import GameDay from "./pages/GameDay";
import GameHistory from "./pages/GameHistory";
import Rules from "./pages/Rules";
import Settings from "./pages/Settings";
import Account from "./pages/Account";
import GoogleReturn from "./pages/oauth/GoogleReturn";
import DataHub from "./pages/DataHub";
import Analytics from "./pages/Analytics";
import PracticeSummary from "./pages/PracticeSummary";
import Drills from "./pages/Drills";
import SeasonCalendar from "./pages/SeasonCalendar";
import Documentation from "./pages/Documentation";
import Benchmarks from "./pages/Benchmarks";
import { Privacy, Support, Terms } from "./pages/Legal";
import Billing from "./pages/Billing";
import Upgrade from "./pages/Upgrade";
import MediaHub from "./pages/MediaHub";
import PrivateMedia from "./pages/PrivateMedia";
import Stopwatch from "./pages/Stopwatch";
import GamePlanBuilder from "./components/gameplan/GamePlanBuilder";
import PlayerProfile from "./pages/PlayerProfile";
import ResetPassword from "./pages/ResetPassword";
import NotFound from "./pages/NotFound";
import OAuthConsent from "./pages/OAuthConsent";
import AssistantAccess from "./pages/AssistantAccess";
import { HiddenInDemo } from "@/components/HiddenInDemo";
import TeamMembers from "./pages/TeamMembers";
import JoinTeam from "./pages/JoinTeam";

import GetApp from "./pages/GetApp";
import SnackSignup, { Unsubscribe } from "./pages/SnackSignup";
import AdminFeedback from "./pages/AdminFeedback";
import Help from "./pages/Help";
import AdminSupport from "./pages/AdminSupport";
import WhatsNew from "./pages/WhatsNew";
import { WhatsNewHost } from "@/components/whatsnew/WhatsNewHost";

const THIRTY_DAYS = 1000 * 60 * 60 * 24 * 30;
const queryClient = new QueryClient({
  defaultOptions: { queries: { gcTime: THIRTY_DAYS, staleTime: 30_000 } },
});
// Latest screen data is saved on this device for the signed-in coach only.
// The buster ties the saved copy to that coach; another account never hydrates it.
const persister = createAsyncStoragePersister({
  storage: { getItem: idbGet, setItem: idbSet, removeItem: idbDel },
  key: QUERY_CACHE_KEY,
  throttleTime: 1000,
});

const App = () => (
  <PersistQueryClientProvider
    client={queryClient}
    persistOptions={{ persister, maxAge: THIRTY_DAYS, buster: getOfflineOwner() ?? "none" }}
  >
    <AuthProvider>
      <TeamThemeProvider>
        <TooltipProvider>
          <Toaster />
          <Sonner />
          <ContentVisibilitySync />
          <GameReminderSync />
          {/* Face ID quick unlock + one-time opt-in. Native app only; renders nothing on the web. */}
          <BiometricGate />
          <BrowserRouter>
            <AiConsentHost />
            {/* Apple Watch: one listener for every wrist tap (iOS app only; renders nothing). */}
            <WatchHub />
            <AttributionTracker />
            <FeedbackProvider>
            <Routes>
              <Route path="/" element={<Index />} />
              <Route path="/auth" element={<Auth />} />
              <Route path="/reset-password" element={<ResetPassword />} />
              <Route path="/stats" element={<StatTracker />} />
              <Route path="/roster" element={<RosterManagement />} />
              <Route path="/skills" element={<SkillsRoster />} />
              <Route path="/whiteboard" element={<Whiteboard />} />
              <Route path="/gameday" element={<GameDay />} />
              <Route path="/games" element={<GameHistory />} />
              <Route path="/gameplan" element={<GamePlanBuilder />} />
              <Route path="/rules" element={<Rules />} />
              <Route path="/settings" element={<Settings />} />
              <Route path="/account" element={<Account />} />
              <Route path="/oauth/google/return" element={<GoogleReturn />} />
              <Route path="/assistant-access" element={<HiddenInDemo path="/assistant-access"><AssistantAccess /></HiddenInDemo>} />
              <Route path="/data" element={<HiddenInDemo path="/data"><DataHub /></HiddenInDemo>} />
              <Route path="/analytics" element={<Analytics />} />
              <Route path="/practice" element={<PracticeSummary />} />
              <Route path="/drills" element={<Drills />} />
              <Route path="/calendar" element={<SeasonCalendar />} />
              <Route path="/docs" element={<Documentation />} />
              <Route path="/benchmarks" element={<Benchmarks />} />
              <Route path="/upgrade" element={<Upgrade />} />
              <Route path="/billing" element={<Billing />} />
              <Route path="/billing/success" element={<Billing />} />
              <Route path="/billing/cancel" element={<Billing />} />
              <Route path="/terms" element={<Terms />} />
              <Route path="/privacy" element={<Privacy />} />
              <Route path="/support" element={<Support />} />
              <Route path="/media" element={<MediaHub />} />
              <Route path="/private/:organization/:team/:season/media/:teamId/:mediaId" element={<PrivateMedia />} />
              <Route path="/media/private/:sport/:league/:season/:team/:teamId/:mediaId" element={<PrivateMedia />} />
              <Route path="/m/private/*" element={<PrivateMedia />} />
              <Route path="/stopwatch" element={<Stopwatch />} />
              <Route path="/team/members" element={<TeamMembers />} />
              <Route path="/join/:code" element={<JoinTeam />} />
              <Route path="/get" element={<GetApp />} />
              <Route path="/snacks/:token" element={<SnackSignup />} />
              <Route path="/unsubscribe/:token" element={<Unsubscribe />} />
              <Route path="/player/:id" element={<PlayerProfile />} />
              <Route path="/.lovable/oauth/consent" element={<OAuthConsent />} />
              <Route path="/admin/feedback" element={<AdminFeedback />} />
              <Route path="/help" element={<Help />} />
              <Route path="/help/:slug" element={<Help />} />
              <Route path="/admin/support" element={<AdminSupport />} />
              <Route path="/whats-new/:updateId?" element={<WhatsNew />} />
              <Route path="*" element={<NotFound />} />
            </Routes>
            <WhatsNewHost />
            </FeedbackProvider>
          </BrowserRouter>
        </TooltipProvider>
      </TeamThemeProvider>
    </AuthProvider>
  </PersistQueryClientProvider>
);

export default App;
