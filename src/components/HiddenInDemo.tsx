import type { ReactNode } from 'react';
import { Navigate } from 'react-router-dom';
import { isHiddenInDemo } from '@/lib/demoTeam';

/** Demo mode never reaches pages that manage real account data (Data Hub, connected AI assistants). */
export function HiddenInDemo({ path, children }: { path: string; children: ReactNode }) {
  return isHiddenInDemo(path) ? <Navigate to="/" replace /> : <>{children}</>;
}
