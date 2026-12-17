import { useEffect, useState } from 'react';

/**
 * Returns the element that overlays (menus, selects, popovers) should be
 * portaled into. When the page is in native fullscreen, only the fullscreen
 * element is painted — anything portaled to document.body is invisible.
 * In that case we portal into the fullscreen element instead.
 */
export function usePortalContainer(): HTMLElement | undefined {
  const [container, setContainer] = useState<HTMLElement | undefined>(undefined);

  useEffect(() => {
    const sync = () => {
      const el = (document.fullscreenElement ||
        (document as any).webkitFullscreenElement) as HTMLElement | null;
      setContainer(el ?? undefined);
    };

    sync();
    document.addEventListener('fullscreenchange', sync);
    document.addEventListener('webkitfullscreenchange', sync as EventListener);
    return () => {
      document.removeEventListener('fullscreenchange', sync);
      document.removeEventListener('webkitfullscreenchange', sync as EventListener);
    };
  }, []);

  return container;
}
