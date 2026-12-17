import { useState, useEffect, createContext, useContext } from 'react';

export interface ModuleSettings {
  skills: boolean;
  gameday: boolean;
  whiteboard: boolean;
  analytics: boolean;
  datahub: boolean;
  games: boolean;
  rules: boolean;
}

const DEFAULT_MODULES: ModuleSettings = {
  skills: true,
  gameday: true,
  whiteboard: true,
  analytics: true,
  datahub: true,
  games: true,
  rules: true,
};

const STORAGE_KEY = 'coachcompass_modules';

export function useModuleSettings() {
  const [modules, setModules] = useState<ModuleSettings>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        return { ...DEFAULT_MODULES, ...JSON.parse(stored) };
      }
    } catch (e) {
      console.error('Failed to load module settings:', e);
    }
    return DEFAULT_MODULES;
  });

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(modules));
    } catch (e) {
      console.error('Failed to save module settings:', e);
    }
  }, [modules]);

  const toggleModule = (key: keyof ModuleSettings) => {
    setModules(prev => ({ ...prev, [key]: !prev[key] }));
  };

  const resetModules = () => {
    setModules(DEFAULT_MODULES);
  };

  return {
    modules,
    toggleModule,
    resetModules,
    isModuleEnabled: (key: keyof ModuleSettings) => modules[key],
  };
}