import { useState, useEffect } from 'react';

const STORAGE_KEY = 'coachcompass_simple_positions';

/**
 * Toggle between technical (Mike/Will) and simple (Middle Linebacker/Outside Linebacker)
 * defensive position labels — designed for younger players.
 */
export function useSimplePositionLabels() {
  const [useSimple, setUseSimple] = useState(() => {
    try {
      return localStorage.getItem(STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(useSimple));
  }, [useSimple]);

  return { useSimple, toggleSimple: () => setUseSimple(prev => !prev) };
}
