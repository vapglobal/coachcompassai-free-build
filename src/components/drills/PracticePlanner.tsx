import { Suspense, lazy } from 'react';
import type { PracticePlannerProps } from './PlannerInner';

const PlannerInner = lazy(() => import('./PlannerInner'));

/**
 * Loads the planner only when it is opened: keeps it (and the auth / team / Supabase code it needs)
 * out of screens that never open it, and out of the first bundle.
 */
export function PracticePlanner(props: PracticePlannerProps) {
  if (!props.open) return null;
  return (
    <Suspense fallback={null}>
      <PlannerInner {...props} />
    </Suspense>
  );
}
