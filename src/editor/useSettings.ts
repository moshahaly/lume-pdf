import { useCallback, useEffect, useState } from 'react';
import type { AppSettings } from '../types';

const STORAGE_KEY = 'lume-settings-v1';

export const DEFAULT_SETTINGS: AppSettings = {
  pageLayout: 'tabs',
  density: 'comfortable',
  reduceMotion: false,
};

function readSettings(): AppSettings {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      pageLayout: parsed.pageLayout === 'scroll' ? 'scroll' : 'tabs',
      density: parsed.density === 'compact' ? 'compact' : 'comfortable',
      reduceMotion: Boolean(parsed.reduceMotion),
    };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

/** Small editor preferences stored only in this browser. */
export function useSettings() {
  const [settings, setSettings] = useState<AppSettings>(readSettings);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // Private mode or storage full: preferences just stay in memory.
    }
  }, [settings]);

  const updateSettings = useCallback((patch: Partial<AppSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetSettings = useCallback(() => setSettings(DEFAULT_SETTINGS), []);

  return { settings, updateSettings, resetSettings };
}
