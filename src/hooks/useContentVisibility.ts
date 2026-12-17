import { useCallback, useSyncExternalStore } from 'react';
import { getSnapshot, subscribe } from '@/lib/contentVisibility/store';
import { isVisibleTo, visibilityOf, type ContentKind, type Visibility } from '@/lib/contentVisibility/visibility';

/** Reads the settings and the viewer. Works anywhere: it needs no provider (see the store). */
export function useContentVisibility() {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
  const isVisible = useCallback(
    (kind: ContentKind, key: string) => isVisibleTo(snap.rows, snap.viewer, kind, key),
    [snap],
  );
  const settingOf = useCallback((kind: ContentKind, key: string): Visibility => visibilityOf(snap.rows, kind, key), [snap]);
  return { rows: snap.rows, viewer: snap.viewer, isVisible, settingOf };
}
