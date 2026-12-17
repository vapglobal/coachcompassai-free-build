import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams, Link } from 'react-router-dom';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Separator } from '@/components/ui/separator';
import { toast } from 'sonner';
import { z } from 'zod';
import { BrandLogo } from '@/components/BrandLogo';
import { BrandHome } from '@/components/BrandHome';
import { UserPlus, ArrowLeft, Play, Sparkles, ScanFace, Fingerprint } from 'lucide-react';
import { lovable } from '@/integrations/lovable';
import { Seo } from '@/components/seo/Seo';
import { ProductStructuredData } from '@/components/seo/ProductStructuredData';
import { Capacitor } from '@capacitor/core';
import { publicOrigin, NATIVE_AUTH_BRIDGE, NATIVE_AUTH_CALLBACK, DEFAULT_PUBLIC_APP_ORIGIN } from '@/lib/publicOrigin';
import { safeDestination, pendingDestination, rememberDestination } from '@/lib/authDestination';
import { BuildStamp } from '@/components/BuildStamp';
import { hasLocalLovableOauthBroker, startLovableOAuthViaBroker, lovableOauthBrokerUrl } from '@/lib/oauthBroker';
import { useBiometric } from '@/hooks/useBiometric';
import { clearStoredSession, forgetPrompted } from '@/lib/biometricAuth';
import { signInWithBiometrics } from '@/lib/biometricSignIn';
import { NATIVE_AUTH_RECOVERY, beginNativeAuthAttempt, cancelNativeAuthAttempt } from '../../native/apple-platforms-kit/web/ewNativeAuth';
import {
  AlertDialog, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';

const authSchema = z.object({
  email: z.string().email('Invalid email address'),
  password: z.string().min(6, 'Password must be at least 6 characters'),
});

// No role field: roles are assigned server-side (signup trigger + team invites), never self-chosen.
const signUpSchema = authSchema.extend({
  name: z.string().min(2, 'Name must be at least 2 characters'),
});

export default function Auth() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { signIn, signUp, user } = useAuth();
  const [isLoading, setIsLoading] = useState(false);

  // Check for invite parameters
  // Any ?role= in the URL is ignored on purpose: the role comes from the
  // pending invite recorded by the team's head coach.
  const isInvite = searchParams.get('invite') === 'true';
  const inviteName = searchParams.get('name') || '';
  // Only same-origin relative paths (e.g. the agent-connection consent page).
  const rawNext = searchParams.get('next') || '';
  const nextPath = safeDestination(rawNext) ?? (rawNext ? '/' : pendingDestination()) ?? '/';
  const isPrivateShare = nextPath.startsWith('/m/private/') || nextPath.startsWith('/private/');
  useEffect(() => { rememberDestination(nextPath); }, [nextPath]);
  const isTeamJoin = nextPath.startsWith('/join/');
  const [tab, setTab] = useState(isInvite || isTeamJoin || searchParams.get('tab') === 'signup' ? 'signup' : 'signin');
  const [confirmSentTo, setConfirmSentTo] = useState('');

  // Face ID / Touch ID / fingerprint sign-in (iOS and Android app only). The button shows only
  // when this phone holds a saved sign-in; on the web `bio.native` is false and nothing renders.
  // An ordinary sign-out keeps the saved sign-in, so this is the normal way back in. The account is
  // named by a masked label only (first letter and domain), never the full address.
  const bio = useBiometric();
  const [bioMessage, setBioMessage] = useState('');
  const [forgetOpen, setForgetOpen] = useState(false);
  const showBiometricSignIn = bio.native && bio.ready && bio.support.available && bio.enabledUserId !== null;

  const handleBiometricSignIn = async () => {
    setIsLoading(true);
    setBioMessage('');
    try {
      const result = await signInWithBiometrics(bio.support.label);
      if (result.status === 'ok') {
        toast.success('Welcome back!');
        if (nextPath.startsWith('/.lovable/')) window.location.href = nextPath; else navigate(nextPath);
      } else {
        // Cancelled or offline keeps the button; failed or expired removed the saved sign-in,
        // so the button disappears and the normal form below is the way in.
        setBioMessage(result.message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  // "Use a different account": after a confirm, remove the saved sign-in from this phone.
  const forgetSavedSignIn = async () => {
    const owner = bio.enabledUserId;
    setForgetOpen(false);
    await clearStoredSession();
    forgetPrompted(owner);
    setBioMessage('The saved sign-in was removed from this phone. Sign in below.');
  };

  // Google and Apple sign-in, web and iOS app (2026-11-02). Both go through the
  // Lovable-managed OAuth broker; inside the app it runs in the in-app browser.
  const startSocialSignIn = async (provider: 'google' | 'apple') => {
    setIsLoading(true);
    const targetUri = nextPath === '/' ? publicOrigin() : publicOrigin() + nextPath;
    try {
      if (Capacitor.isNativePlatform()) {
        // Same broker as the web: both providers are managed by Lovable. The bridge
        // page hands the session to ai.coachcompass.app://auth/callback.
        let attempt: ReturnType<typeof beginNativeAuthAttempt> | undefined;
        let dismissal: { remove(): Promise<void> } | undefined;
        try {
          const { Browser } = await import('@capacitor/browser');
          attempt = beginNativeAuthAttempt({ callbackUrl: NATIVE_AUTH_CALLBACK, bridgeUrl: NATIVE_AUTH_BRIDGE, storage: localStorage });
          const nonce = attempt.nonce;
          dismissal = await Browser.addListener('browserFinished', () => {
            cancelNativeAuthAttempt(localStorage, NATIVE_AUTH_CALLBACK, nonce);
            void dismissal?.remove().catch(() => {});
          });
          await Browser.open({
            url: lovableOauthBrokerUrl(provider, attempt.redirectUri, attempt.nonce),
            presentationStyle: 'popover',
          });
        } catch {
          if (attempt) cancelNativeAuthAttempt(localStorage, NATIVE_AUTH_CALLBACK, attempt.nonce);
          try { await dismissal?.remove(); } catch { /* A dismissed browser may already have removed its listener. */ }
          // A WebView redirect loses the native callback context. Retry the same broker instead.
          toast.error(NATIVE_AUTH_RECOVERY);
        } finally { setIsLoading(false); }
        return;
      }

      // Attempt primary Lovable auth OAuth on web. The Lovable client
      // navigates to /~oauth/initiate on the current origin, which only
      // exists on Lovable hosting; on the Vercel custom domain that path
      // is the SPA 404 page. Send those hosts to the broker on the
      // lovable.app origin instead (2026-10-29).
      if (!hasLocalLovableOauthBroker()) {
        startLovableOAuthViaBroker(provider, targetUri);
        return;
      }
      const result = await lovable.auth.signInWithOAuth(provider, {
        redirect_uri: targetUri,
      });
      if (result?.error) {
        throw result.error;
      }
    } catch {
      console.warn('[Auth] OAuth launch failed; attempting web fallback.');
      // Resilient fallback to Supabase direct OAuth
      const { error: sbError } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: targetUri,
        },
      });
      if (sbError) {
        toast.error(sbError.message || `Unable to sign in with ${provider === 'apple' ? 'Apple' : 'Google'}`);
        setIsLoading(false);
      }
    }
  };

  // Process OAuth hash callback if landed here from redirect
  useEffect(() => {
    const hash = window.location.hash;
    if (hash && (hash.includes('access_token=') || hash.includes('refresh_token='))) {
      setIsLoading(true);
      const params = new URLSearchParams(hash.substring(1));
      const access_token = params.get('access_token');
      const refresh_token = params.get('refresh_token');
      if (access_token && refresh_token) {
        supabase.auth.setSession({ access_token, refresh_token }).then(({ data, error }) => {
          if (error) {
            toast.error('Authentication error: ' + error.message);
            setIsLoading(false);
          } else if (data.session) {
            toast.success('Welcome back!');
            navigate(nextPath);
          }
        });
      }
    }
  }, [navigate, nextPath]);

  // Demo mode: local sample workspace, no account and no personal identity.
  const startDemo = () => {
    localStorage.setItem('coachcompass:role:cc-demo-head-coach', JSON.stringify({
      id: 'demo-role-head-coach',
      user_id: 'cc-demo-head-coach',
      role: 'head_coach',
      name: 'Demo Coach',
      created_at: new Date().toISOString(),
    }));
    localStorage.setItem('coachcompass:offline-owner', 'cc-demo-head-coach');
    toast.success('Demo mode on. Data stays on this device.');
    window.location.assign('/');
  };

  // Auto-trigger demo if ?demo=true in URL
  useEffect(() => {
    if (searchParams.get('demo') === 'true') startDemo();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Redirect if already logged in
  if (user) {
    if (nextPath.startsWith('/.lovable/')) { window.location.href = nextPath; return null; }
    navigate(nextPath);
    return null;
  }

  const handleSignIn = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;

    try {
      authSchema.parse({ email, password });
      const { error } = await signIn(email, password);

      if (error) {
        toast.error(error.message);
      } else {
        toast.success('Welcome back!');
        if (nextPath.startsWith('/.lovable/')) window.location.href = nextPath; else navigate(nextPath);
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast.error(err.errors[0].message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);

    const formData = new FormData(e.currentTarget);
    const email = formData.get('email') as string;
    const password = formData.get('password') as string;
    const name = formData.get('name') as string;

    try {
      signUpSchema.parse({ email, password, name });
      const { error } = await signUp(email, password, name, nextPath);

      if (error) {
        toast.error(error.message);
      } else {
        setConfirmSentTo(email);
        setTab('signin');
        toast.success('Account created! Please check your email to verify.');
      }
    } catch (err) {
      if (err instanceof z.ZodError) {
        toast.error(err.errors[0].message);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-4 bg-background">
      <Seo
        title="Sign in | CoachCompass Team Portal"
        description="Sign in to CoachCompass to manage your flag football, basketball, baseball or soccer roster, lineups, live stats, plays, schedule and team photos."
        path="/auth"
      />
      <ProductStructuredData
        pageName="CoachCompass Team Portal"
        pagePath="/auth"
        pageDescription="Secure sign-in for CoachCompass team members and invited coaching staff."
      />

      <div className="w-full max-w-md mb-3 flex items-center justify-between">
        {Capacitor.isNativePlatform() ? (
          <Button
            type="button"
            variant="ghost"
            className="min-h-11 gap-2 px-3 text-muted-foreground hover:text-foreground"
            onClick={() => { void import('@capacitor/browser').then(({ Browser }) => Browser.open({ url: DEFAULT_PUBLIC_APP_ORIGIN })); }}
          >
            See how it works
          </Button>
        ) : (
          <Button asChild variant="ghost" className="min-h-11 gap-2 px-3 text-muted-foreground hover:text-foreground">
            <Link to="/">
              <ArrowLeft className="w-4 h-4" />
              Back to Website
            </Link>
          </Button>
        )}
      </div>

      <Card className="w-full max-w-md border-2 bg-card">
        <CardHeader className="text-center pb-4">
          <BrandHome className="mx-auto mb-3 flex-col">
            <BrandLogo size={64} />
            <h1 className="text-2xl font-semibold tracking-tight leading-tight">
              CoachCompass Team Portal
            </h1>
          </BrandHome>
          <CardDescription>by <span className="font-semibold">engineware.ai</span></CardDescription>
          <p className="text-sm text-muted-foreground leading-snug pt-1">
            The all-in-one sideline cockpit for youth sports coaches, stat keepers and
            parents. Rosters, lineups, plays, stats, and team coordination.
          </p>

          {/* Demo mode: sample data on this device, no account and no personal names. */}
          <div className="pt-2">
            <Button
              type="button"
              variant="outline"
              className="min-h-11 w-full gap-2 font-semibold"
              onClick={startDemo}
            >
              <Sparkles className="w-4 h-4" />
              Explore demo mode
            </Button>
          </div>

          {/* Joining a team from a shared link */}
          {isTeamJoin && (
            <div className="mt-3 p-3 bg-primary/10 rounded-lg border border-primary/20 text-sm" data-testid="team-join-hint">
              Create your account, then you can ask to join the team. Already have one? Use Sign In.
            </div>
          )}

          {/* After sign-up: what happens next, in words */}
          {confirmSentTo && (
            <div className="mt-3 p-3 bg-primary/10 rounded-lg border border-primary/20 text-sm" role="status" data-testid="confirm-email-hint">
              Almost there. Open the link we sent to {confirmSentTo}. {isPrivateShare ? "Your share and team code are saved for when you confirm and sign in." : "Then come back here and sign in."}
            </div>
          )}

          {isPrivateShare && <p className="mb-4 text-sm text-muted-foreground">Your private share is saved. After sign-in or email confirmation, you'll return to it. New team members can request access there.</p>}
          {/* Show invite badge if from invite link */}
          {isInvite && (
            <div className="mt-3 p-3 bg-primary/10 rounded-lg border border-primary/20">
              <div className="flex items-center justify-center gap-2 text-sm">
                <UserPlus className="w-4 h-4 text-primary" />
                <span>You've been invited. Sign up with the email your coach invited.</span>
              </div>
            </div>
          )}
        </CardHeader>
        <CardContent>
          {searchParams.get('native_error') === 'callback' && (
            <p role="alert" className="mb-4 text-sm text-destructive">{NATIVE_AUTH_RECOVERY}</p>
          )}
          <Tabs value={tab} onValueChange={setTab} className="w-full">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="signin">Sign In</TabsTrigger>
              <TabsTrigger value="signup">Sign Up</TabsTrigger>
            </TabsList>

            <TabsContent value="signin">
              <div className="space-y-4">
                {showBiometricSignIn && (
                  <Button
                    type="button"
                    className="min-h-14 w-full gap-3 text-base font-semibold"
                    onClick={handleBiometricSignIn}
                    disabled={isLoading}
                    data-testid="biometric-sign-in"
                  >
                    {bio.support.kind === 'fingerprint' || bio.support.kind === 'touch-id'
                      ? <Fingerprint className="h-6 w-6" aria-hidden />
                      : <ScanFace className="h-6 w-6" aria-hidden />}
                    Sign in with {bio.support.label}
                  </Button>
                )}
                {showBiometricSignIn && (
                  <div className="flex flex-col items-center gap-1 text-center">
                    {bio.accountLabel && (
                      <p className="break-all text-base text-muted-foreground" data-testid="biometric-sign-in-account">
                        Sign in as {bio.accountLabel}
                      </p>
                    )}
                    <Button
                      type="button"
                      variant="ghost"
                      className="min-h-11 text-base text-muted-foreground underline underline-offset-4"
                      onClick={() => setForgetOpen(true)}
                      disabled={isLoading}
                      data-testid="biometric-use-different-account"
                    >
                      Use a different account
                    </Button>
                  </div>
                )}
                <AlertDialog open={forgetOpen && showBiometricSignIn} onOpenChange={setForgetOpen}>
                  <AlertDialogContent data-testid="biometric-forget-dialog">
                    <AlertDialogHeader>
                      <AlertDialogTitle>Use a different account?</AlertDialogTitle>
                      <AlertDialogDescription className="text-base">
                        This removes the saved {bio.support.label} sign-in{bio.accountLabel ? ` for ${bio.accountLabel}` : ''} from
                        this phone. Nothing else is deleted. That account can turn {bio.support.label} back on after
                        signing in with its password.
                      </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter className="gap-2">
                      <Button type="button" variant="outline" className="min-h-11 text-base" onClick={() => setForgetOpen(false)}>
                        Keep it
                      </Button>
                      <Button
                        type="button"
                        className="min-h-11 text-base"
                        onClick={() => { void forgetSavedSignIn(); }}
                        data-testid="biometric-forget-confirm"
                      >
                        Remove and use a different account
                      </Button>
                    </AlertDialogFooter>
                  </AlertDialogContent>
                </AlertDialog>
                {bioMessage && (
                  <p role="alert" className="rounded-lg border border-primary/20 bg-primary/10 p-3 text-base" data-testid="biometric-sign-in-message">
                    {bioMessage}
                  </p>
                )}

                {/* Google sign-in on every platform (2026-11-02). Inside the iOS app the
                    Lovable OAuth broker runs in the in-app browser, returns to
                    /native-auth-callback.html, which forwards to the app URL scheme, where nativeAuthDeepLink sets the
                    session: the same Google account, so the same teams and data as the web.
                    Email/password stays as the privacy-preserving option (App Review 4.8). */}
                <Button
                  type="button"
                  className="min-h-11 w-full gap-2 bg-white text-black hover:bg-white/90"
                  onClick={() => startSocialSignIn('apple')}
                  disabled={isLoading}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M16.37 12.62c-.02-2.3 1.88-3.4 1.96-3.46-1.07-1.56-2.73-1.78-3.32-1.8-1.41-.14-2.76.83-3.47.83-.72 0-1.82-.81-3-.79-1.54.02-2.96.9-3.76 2.27-1.6 2.78-.41 6.89 1.15 9.14.76 1.1 1.67 2.34 2.86 2.3 1.15-.05 1.58-.74 2.97-.74 1.38 0 1.77.74 2.98.72 1.23-.02 2.01-1.12 2.76-2.22.87-1.28 1.23-2.51 1.25-2.58-.03-.01-2.4-.92-2.42-3.67zM14.1 5.86c.63-.77 1.06-1.83.94-2.89-.91.04-2.01.61-2.66 1.37-.58.67-1.1 1.76-.96 2.8 1.01.08 2.05-.51 2.68-1.28z"
                    />
                  </svg>
                  Continue with Apple
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  className="min-h-11 w-full gap-2"
                  onClick={() => startSocialSignIn('google')}
                  disabled={isLoading}
                >
                  <svg className="w-5 h-5" viewBox="0 0 24 24">
                    <path
                      fill="currentColor"
                      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                    />
                    <path
                      fill="currentColor"
                      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                    />
                    <path
                      fill="currentColor"
                      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                    />
                  </svg>
                  Continue with Google
                </Button>

                <div className="relative">
                  <div className="absolute inset-0 flex items-center">
                    <Separator className="w-full" />
                  </div>
                  <div className="relative flex justify-center text-xs uppercase">
                    <span className="bg-card px-2 text-muted-foreground">Or continue with email</span>
                  </div>
                </div>

                <form onSubmit={handleSignIn} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="signin-email">Email</Label>
                    <Input
                      id="signin-email"
                      name="email"
                      type="email"
                      placeholder="you@example.com"
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="signin-password">Password</Label>
                    <Input
                      id="signin-password"
                      name="password"
                      type="password"
                      required
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={isLoading}>
                    {isLoading ? 'Signing in...' : 'Sign In'}
                  </Button>
                  <div className="flex justify-between text-sm pt-2">
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center text-muted-foreground hover:text-primary transition-colors"
                      onClick={async () => {
                        const emailInput = document.getElementById('signin-email') as HTMLInputElement;
                        const email = emailInput?.value;
                        if (!email) {
                          toast.error('Please enter your email address first');
                          return;
                        }
                        const { error } = await supabase.auth.resetPasswordForEmail(email, {
                          redirectTo: `${publicOrigin()}/reset-password`,
                        });
                        if (error) {
                          toast.error(error.message);
                        } else {
                          toast.success('Password reset link sent! Check your email.');
                        }
                      }}
                    >
                      Forgot password?
                    </button>
                    <button
                      type="button"
                      className="inline-flex min-h-[44px] items-center text-primary hover:underline"
                      onClick={() => setTab('signup')}
                    >
                      Create account
                    </button>
                  </div>
                </form>
              </div>
            </TabsContent>

            <TabsContent value="signup">
              <form onSubmit={handleSignUp} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="signup-name">Your Name</Label>
                  <Input
                    id="signup-name"
                    name="name"
                    type="text"
                    placeholder="Your name"
                    defaultValue={inviteName}
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-email">Email</Label>
                  <Input
                    id="signup-email"
                    name="email"
                    type="email"
                    placeholder="you@example.com"
                    required
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="signup-password">Password</Label>
                  <Input
                    id="signup-password"
                    name="password"
                    type="password"
                    minLength={6}
                    required
                  />
                </div>
                <div className="space-y-2" data-testid="signup-role-note">
                  <p className="text-sm text-muted-foreground">
                    {isPrivateShare ? "You will return to your shared photo or video. Your coach approves team access." : "Next you'll create your team as its head coach, or join a team with a code from your coach."}
                  </p>
                </div>
                {/* Terms acceptance: its own block, kept apart from the sign-in options above. */}
                <p className="text-sm text-muted-foreground" data-testid="signup-terms">
                  By creating an account, you agree to the{' '}
                  <Link to="/terms" className="inline-block min-h-6 font-medium text-primary underline">Terms of Use</Link>, including the section on photos and video of players, and the{' '}
                  <Link to="/privacy" className="inline-block min-h-6 font-medium text-primary underline">Privacy Policy</Link>.
                </p>
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? 'Creating account...' : 'Create Account'}
                </Button>
              </form>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Powered by footer - inline on auth page since global one is fixed */}
      <p className="mt-6 text-[11px] italic text-muted-foreground/60">
        powered by <span className="font-medium">engineware.ai</span>
      </p>
      <BuildStamp />
    </div>
  );
}
