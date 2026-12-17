import { useEffect, useState } from 'react';

/**
 * Tracks which of the given section ids is currently the most prominent one
 * in the viewport, so navigation can highlight it. Sections that have not
 * been rendered yet are simply ignored until they appear.
 */
export function useActiveSection(sectionIds: string[], offset = 96) {
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const update = () => {
      const atBottom =
        window.innerHeight + window.scrollY >= document.body.scrollHeight - 2;

      let current: string | null = null;
      for (const id of sectionIds) {
        const el = document.getElementById(id);
        if (!el) continue;
        if (atBottom) {
          current = id;
          continue;
        }
        const { top } = el.getBoundingClientRect();
        if (top - offset <= 0) current = id;
      }
      setActiveId(current);
    };

    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, [sectionIds.join('|'), offset]);

  return activeId;
}

/**
 * Scrolls to a section by id, smoothly unless the visitor prefers reduced
 * motion. Retries briefly for sections that are still being loaded in.
 */
export function scrollToSection(id: string) {
  const prefersReducedMotion =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const attempt = (remaining: number) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({
        behavior: prefersReducedMotion ? 'auto' : 'smooth',
        block: 'start',
      });
      return;
    }
    if (remaining > 0) {
      window.setTimeout(() => attempt(remaining - 1), 120);
    }
  };

  attempt(8);
}
