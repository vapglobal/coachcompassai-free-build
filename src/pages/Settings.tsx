import { useAuth } from '@/contexts/AuthContext';
import { Header } from '@/components/Header';
import { AdminSidebar } from '@/components/AdminSidebar';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Switch } from '@/components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Link, useSearchParams } from 'react-router-dom';
import { 
  Settings as SettingsIcon, Users, Shield, ToggleLeft,
  Sliders, Calendar, Layout, BarChart3, Database, History, BookOpen, Layers, Globe, CreditCard, Eye, CircleUser
} from 'lucide-react';
import { toast } from 'sonner';
import { useModuleSettings, ModuleSettings } from '@/hooks/useModuleSettings';
import { UserManagementPanel } from '@/components/admin/UserManagementPanel';
import { RolePermissionsPanel } from '@/components/admin/RolePermissionsPanel';
import { TeamManagementPanel } from '@/components/admin/TeamManagementPanel';
import { TeamIdentitySection } from '@/components/team-identity/TeamIdentitySection';
import { DevModeToggle } from '@/components/admin/DevModeToggle';
import { LeagueSocialFeedPanel } from '@/components/media/LeagueSocialFeedPanel';
import { ContentVisibilityPanel } from '@/components/admin/ContentVisibilityPanel';
import { usePlatformAdmin } from '@/hooks/usePlatformAdmin';
import { isDemoMode } from '@/lib/demoTeam';
import { AccountPanel } from '@/components/account/AccountPanel';
import { RestorePurchasesButton } from '@/components/billing/RestorePurchasesButton';
import { FeedbackEntryButton } from '@/components/feedback/FeedbackEntryButton';

const MODULE_CONFIG: { key: keyof ModuleSettings; label: string; description: string; icon: React.ReactNode }[] = [
  { key: 'skills', label: 'Player Skills', description: 'Rating and tracking player development', icon: <Sliders className="w-5 h-5" /> },
  { key: 'gameday', label: 'Game Day', description: 'Lineups and depth charts for games', icon: <Calendar className="w-5 h-5" /> },
  { key: 'whiteboard', label: 'Whiteboard', description: 'Draw plays and formations', icon: <Layout className="w-5 h-5" /> },
  { key: 'analytics', label: 'Analytics', description: 'Team trends and performance insights', icon: <BarChart3 className="w-5 h-5" /> },
  { key: 'datahub', label: 'Data Hub', description: 'Direct database table access', icon: <Database className="w-5 h-5" /> },
  { key: 'games', label: 'Game History', description: 'Past games and results', icon: <History className="w-5 h-5" /> },
  { key: 'rules', label: 'Rules Reference', description: 'Quick rules lookup', icon: <BookOpen className="w-5 h-5" /> },
];


export default function Settings() {
  const [searchParams] = useSearchParams();
  const defaultTab = searchParams.get('tab') || 'users';
  const { isAdmin, isLoading: authLoading } = useAuth();
  const { modules, toggleModule, resetModules } = useModuleSettings();
  // Content visibility switches are for the real platform admin only: not a head coach, not demo mode.
  const showContentTab = usePlatformAdmin() && !isDemoMode();

  if (authLoading) {
    return (
      <div className="min-h-screen bg-background flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Everyone has Settings; for parents and assistants it is their account. Team admin tabs are for admins only.
  if (!isAdmin) {
    return (
      <div className="min-h-screen bg-background">
        <Header />
        <main className="container max-w-2xl space-y-6 py-6">
          <div className="flex items-center gap-3">
            <SettingsIcon className="h-8 w-8 text-primary" aria-hidden />
            <h1 className="text-2xl font-bold">Settings</h1>
          </div>
          <FeedbackEntryButton className="w-full sm:w-auto" />
          <AccountPanel />
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <div className="flex">
        <AdminSidebar />
        
        <main className="flex-1 container py-6 space-y-6">
          {/* Header with Dev Mode Toggle */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <SettingsIcon className="w-8 h-8 text-primary" />
              <div>
                <h1 className="text-2xl font-bold">Settings</h1>
                <p className="text-muted-foreground">Manage team members, roles, and app modules</p>
              </div>
            </div>
            
            <div className="flex flex-wrap items-center gap-2">
              <FeedbackEntryButton />
              {/* Dev Mode Toggle - Always visible for quick access */}
              <DevModeToggle />
            </div>
          </div>

          {/* Subscription entry: Apple In-App Purchase in the iOS app, Stripe on the web (src/pages/Upgrade.tsx) */}
          <Card>
            <CardContent className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <CreditCard className="w-5 h-5 text-primary" aria-hidden />
                <div>
                  <p className="font-semibold">Subscription</p>
                  <p className="text-sm text-muted-foreground">Free trial, plans, billing and cancel</p>
                </div>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" className="min-h-11">
                  <Link to="/billing">Billing</Link>
                </Button>
                <Button asChild className="min-h-11">
                  <Link to="/upgrade">Plans &amp; upgrade</Link>
                </Button>
                <RestorePurchasesButton />
              </div>
            </CardContent>
          </Card>

          <Tabs defaultValue={defaultTab} className="w-full">
            <TabsList className={`grid h-auto w-full gap-1 lg:w-auto ${showContentTab ? 'grid-cols-7 lg:grid-cols-7' : 'grid-cols-6 lg:grid-cols-6'}`}>
              <TabsTrigger value="users" className="gap-2">
                <Users className="w-4 h-4" />
                <span className="hidden sm:inline">Team</span>
              </TabsTrigger>
              <TabsTrigger value="teams" className="gap-2">
                <Layers className="w-4 h-4" />
                <span className="hidden sm:inline">Multi-Team</span>
              </TabsTrigger>
              <TabsTrigger value="permissions" className="gap-2">
                <Shield className="w-4 h-4" />
                <span className="hidden sm:inline">Roles</span>
              </TabsTrigger>
              <TabsTrigger value="modules" className="gap-2">
                <ToggleLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Modules</span>
              </TabsTrigger>
              <TabsTrigger value="feeds" className="gap-2">
                <Globe className="w-4 h-4" />
                <span className="hidden sm:inline">Feeds</span>
              </TabsTrigger>
              {showContentTab && (
                <TabsTrigger value="content" className="gap-2" data-testid="settings-tab-content">
                  <Eye className="w-4 h-4" />
                  <span className="hidden sm:inline">Content</span>
                  <span className="sr-only sm:hidden">Content visibility</span>
                </TabsTrigger>
              )}
              <TabsTrigger value="account" className="gap-2" data-testid="settings-tab-account">
                <CircleUser className="w-4 h-4" />
                <span className="hidden sm:inline">Account</span>
                <span className="sr-only sm:hidden">Account</span>
              </TabsTrigger>
            </TabsList>

            <TabsContent value="users" className="mt-6">
              <UserManagementPanel />
            </TabsContent>

            <TabsContent value="teams" className="mt-6 space-y-4">
              {/* "Clone a team from a website" is hidden: it showed made-up players and a fake success (2026-11-08). */}
              <TeamIdentitySection />
              <TeamManagementPanel />
            </TabsContent>

            <TabsContent value="permissions" className="mt-6 space-y-4">
              <RolePermissionsPanel />
            </TabsContent>

            <TabsContent value="modules" className="mt-6 space-y-4">
              <Card>
                <CardHeader>
                  <div className="flex items-center justify-between">
                    <div>
                      <CardTitle>App Modules</CardTitle>
                      <CardDescription>Enable or disable features for your team</CardDescription>
                    </div>
                    <Button variant="ghost" size="sm" onClick={resetModules}>
                      Reset All
                    </Button>
                  </div>
                </CardHeader>
                <CardContent className="space-y-4">
                  {MODULE_CONFIG.map((module) => (
                    <div
                      key={module.key}
                      className="flex items-center justify-between p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                    >
                      <div className="flex items-center gap-4">
                        <div className="p-2 rounded-lg bg-muted">
                          {module.icon}
                        </div>
                        <div>
                          <p className="font-medium">{module.label}</p>
                          <p className="text-sm text-muted-foreground">{module.description}</p>
                        </div>
                      </div>
                      <Switch
                        checked={modules[module.key]}
                        onCheckedChange={() => {
                          toggleModule(module.key);
                          toast.success(`${module.label} ${modules[module.key] ? 'disabled' : 'enabled'}`);
                        }}
                      />
                    </div>
                  ))}
                </CardContent>
              </Card>
            </TabsContent>

            <TabsContent value="feeds" className="mt-6">
              <LeagueSocialFeedPanel />
            </TabsContent>

            {showContentTab && (
              <TabsContent value="content" className="mt-6">
                <ContentVisibilityPanel />
              </TabsContent>
            )}

            {/* Account is the last tab, and deleting the account is the last thing in it, behind a confirmation. */}
            <TabsContent value="account" className="mt-6">
              <AccountPanel />
            </TabsContent>
          </Tabs>
        </main>
      </div>
    </div>
  );
}
