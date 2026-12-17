import { useContentVisibilitySync } from '@/hooks/useContentVisibilitySync';

/** Keeps the content visibility store current. Renders nothing. Mount once inside the app providers. */
export function ContentVisibilitySync() {
  useContentVisibilitySync();
  return null;
}
