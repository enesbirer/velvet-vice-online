import { useEffect, useState } from 'react';
import { audio } from './audio';

export interface GameSettings {
  muted: boolean;
  musicVolume: number; // 0..1
  sfxVolume: number; // 0..1
  reducedMotion: boolean;
  ambientGlow: boolean;
}

const STORAGE_KEY = 'velvet_vice_settings_v1';

const DEFAULT_SETTINGS: GameSettings = {
  muted: false,
  musicVolume: 0.35,
  sfxVolume: 0.75,
  reducedMotion: false,
  ambientGlow: true,
};

function readInitial(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export function useGameSettings() {
  const [settings, setSettings] = useState<GameSettings>(readInitial);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
    audio.setMuted(settings.muted);
    audio.setMusicVolume(settings.musicVolume);
    audio.setSfxVolume(settings.sfxVolume);
  }, [settings]);

  const updateSettings = (patch: Partial<GameSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
  };

  return { settings, updateSettings };
}
