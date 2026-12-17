import { useState, useEffect } from 'react';

const DEV_MODE_KEY = 'coachcompass_dev_mode';

export function useDevMode() {
  const [isDevMode, setIsDevMode] = useState(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem(DEV_MODE_KEY) === 'true';
  });

  useEffect(() => {
    localStorage.setItem(DEV_MODE_KEY, isDevMode ? 'true' : 'false');
    
    // Add/remove dev mode class on body for visual indicator
    if (isDevMode) {
      document.body.classList.add('dev-mode');
    } else {
      document.body.classList.remove('dev-mode');
    }
  }, [isDevMode]);

  const toggleDevMode = () => setIsDevMode(prev => !prev);

  return { isDevMode, setIsDevMode, toggleDevMode };
}
