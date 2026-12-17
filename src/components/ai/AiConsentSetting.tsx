import { useAuth } from '@/contexts/AuthContext';
import { Switch } from '@/components/ui/switch';
import { AiDisclosure } from '@/components/ai/AiDisclosure';
import { isDemoMode } from '@/lib/demoTeam';
import { saveAiChoice, useAiChoice } from '@/lib/aiConsent';

/** Where a person changes their AI choice, on Settings and on Your account. */
export function AiConsentSetting() {
  const { user } = useAuth();
  const choice = useAiChoice(user);
  const demo = isDemoMode();

  return (
    <section id="ai-data-sharing" aria-labelledby="ai-data-sharing-title" className="space-y-3 rounded-lg border bg-card p-4">
      <h2 id="ai-data-sharing-title" className="font-semibold">AI data sharing</h2>
      {demo || !user ? (
        <p className="text-sm text-muted-foreground">Demo mode never sends anything to an AI service, so AI features are off here.</p>
      ) : (
        <>
          <AiDisclosure />
          <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3">
            <span className="text-sm font-medium">
              {choice === 'allowed' ? 'AI features are allowed' : choice === 'declined' ? 'AI features are off' : 'Not chosen yet. AI features will ask first'}
            </span>
            <Switch
              aria-label="Allow AI features"
              checked={choice === 'allowed'}
              onCheckedChange={(on) => void saveAiChoice(user.id, on ? 'allowed' : 'declined')}
            />
          </label>
        </>
      )}
    </section>
  );
}
