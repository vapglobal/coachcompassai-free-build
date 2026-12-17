import { useState, useEffect, useCallback } from 'react';
import { WhiteboardSettings, DEFAULT_WHITEBOARD_SETTINGS } from '@/types/playbookEnhanced';
import { RouteVisualization } from '@/data/routeLibrary';

// Extended settings with visualization
export interface ExtendedWhiteboardSettings extends WhiteboardSettings {
  routeVisualization: RouteVisualization;
  showExchanges: boolean;
}

export const DEFAULT_EXTENDED_SETTINGS: ExtendedWhiteboardSettings = {
  ...DEFAULT_WHITEBOARD_SETTINGS,
  routeVisualization: 'full',
  showExchanges: true,
};

const STORAGE_KEY = 'whiteboard-settings';

export function useWhiteboardSettings() {
  const [settings, setSettings] = useState<ExtendedWhiteboardSettings>(() => {
    // Load from localStorage on init
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_EXTENDED_SETTINGS, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.warn('Failed to load whiteboard settings:', e);
    }
    return DEFAULT_EXTENDED_SETTINGS;
  });

  // Persist to localStorage when settings change
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch (e) {
      console.warn('Failed to save whiteboard settings:', e);
    }
  }, [settings]);

  const updateSetting = useCallback(<K extends keyof ExtendedWhiteboardSettings>(
    key: K,
    value: ExtendedWhiteboardSettings[K]
  ) => {
    setSettings(prev => ({ ...prev, [key]: value }));
  }, []);

  const resetSettings = useCallback(() => {
    setSettings(DEFAULT_EXTENDED_SETTINGS);
  }, []);

  return {
    settings,
    updateSetting,
    resetSettings,
  };
}
