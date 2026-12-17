import { Suspense, lazy, useContext } from 'react';
import { useInRouterContext } from 'react-router-dom';
import { QueryClientContext } from '@tanstack/react-query';
import type { RuleRemindersProps } from './RuleRemindersInner';

// The reminder body pulls in the team and league hooks (Supabase client); load it only where the
// app providers exist, so isolated renders (tests, embeds) neither crash nor load it.
const RuleRemindersInner = lazy(() => import('./RuleRemindersInner'));

/**
 * Non-blocking league rule reminders. Shows up to a few one-line rules from the team's league that
 * match the tags for where the coach is working. Collapsible (remembered; collapsed on phones by
 * default); each line opens the rule on the Rules page.
 */
export function RuleReminders(props: RuleRemindersProps) {
  const hasQuery = useContext(QueryClientContext) != null;
  const hasRouter = useInRouterContext();
  if (!hasQuery || !hasRouter) return null;
  return (
    <Suspense fallback={null}>
      <RuleRemindersInner {...props} />
    </Suspense>
  );
}
