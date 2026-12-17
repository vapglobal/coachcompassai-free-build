import { MessageSquarePlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useFeedback } from './FeedbackProvider';

/** "Feature requests & feedback" button for page headers (Settings); opens the app-wide feedback sheet. */
export function FeedbackEntryButton({ className }: { className?: string }) {
  const { open } = useFeedback();
  return (
    <Button type="button" variant="outline" className={`min-h-11 ${className ?? ''}`} onClick={() => open('idea')} data-testid="feedback-entry">
      <MessageSquarePlus className="mr-2 h-4 w-4" aria-hidden />Feature requests &amp; feedback
    </Button>
  );
}

export default FeedbackEntryButton;
