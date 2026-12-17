import { Link } from 'react-router-dom';
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { AiDisclosure } from '@/components/ai/AiDisclosure';
import { answerAiPrompt, useAiPromptOpen } from '@/lib/aiConsent';

/** The one-time permission screen (App Store guideline 5.1.2(i)). Mounted once; opened by ensureAiConsent. */
export function AiConsentHost() {
  const open = useAiPromptOpen();
  return (
    <AlertDialog open={open} onOpenChange={(next) => { if (!next) answerAiPrompt(null); }}>
      <AlertDialogContent className="max-h-[85dvh] overflow-y-auto">
        <AlertDialogHeader>
          <AlertDialogTitle>Allow AI to use your team's information?</AlertDialogTitle>
          <AlertDialogDescription className="sr-only">
            AI features send information to outside AI services. Choose Allow or Not now.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AiDisclosure />
        <p className="text-sm text-muted-foreground">
          If you choose Not now, AI features stay off and everything else keeps working. You can change this any time in
          Settings. See our{' '}
          <Link className="text-primary underline" to="/privacy" onClick={() => answerAiPrompt(null)}>
            Privacy Policy
          </Link>
          .
        </p>
        <AlertDialogFooter className="gap-2">
          <Button variant="outline" className="min-h-11" onClick={() => answerAiPrompt('declined')}>Not now</Button>
          <Button className="min-h-11" onClick={() => answerAiPrompt('allowed')}>Allow</Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
