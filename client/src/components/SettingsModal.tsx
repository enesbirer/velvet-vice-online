import React from 'react';
import { motion } from 'framer-motion';
import { Volume2, VolumeX, X } from 'lucide-react';
import { GameSettings } from '../lib/settings';

interface Props {
  settings: GameSettings;
  onChange: (patch: Partial<GameSettings>) => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<Props> = ({ settings, onChange, onClose }) => {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <motion.div
        initial={{ opacity: 0, scale: 0.94, y: 12 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="casino-panel w-full max-w-md rounded-3xl p-6"
      >
        <div className="flex items-center justify-between border-b border-[#d4af37]/20 pb-3">
          <h2 className="font-display text-xl font-bold tracking-[0.14em] text-gold-gradient">
            SETTINGS
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="btn-obsidian flex h-8 w-8 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 space-y-5 text-sm">
          {/* Master Mute */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {settings.muted ? (
                <VolumeX className="h-4 w-4 text-red-400" />
              ) : (
                <Volume2 className="h-4 w-4 text-[#f3dc8a]" />
              )}
              <span>Master Audio</span>
            </div>
            <button
              type="button"
              onClick={() => onChange({ muted: !settings.muted })}
              className={`rounded-full px-4 py-1 text-xs font-semibold transition ${
                settings.muted
                  ? 'bg-red-900/60 text-red-200 border border-red-500/40'
                  : 'bg-emerald-900/60 text-emerald-200 border border-emerald-500/40'
              }`}
            >
              {settings.muted ? 'Muted' : 'Active'}
            </button>
          </div>

          {/* Music Volume */}
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-[#cfc2ad]">
              <span>Ambience / Music Volume</span>
              <span>{Math.round(settings.musicVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.musicVolume}
              onChange={(e) => onChange({ musicVolume: Number(e.target.value) })}
              className="w-full accent-[#d4af37]"
            />
          </div>

          {/* SFX Volume */}
          <div>
            <div className="mb-1.5 flex justify-between text-xs text-[#cfc2ad]">
              <span>Sound Effects Volume</span>
              <span>{Math.round(settings.sfxVolume * 100)}%</span>
            </div>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={settings.sfxVolume}
              onChange={(e) => onChange({ sfxVolume: Number(e.target.value) })}
              className="w-full accent-[#d4af37]"
            />
          </div>

          {/* Ambient Glow */}
          <div className="flex items-center justify-between border-t border-[#d4af37]/15 pt-4">
            <div>
              <div className="text-sm">Atmospheric Lighting</div>
              <div className="text-[11px] text-[#9e907b]">Warm lamp rays &amp; floating dust motes</div>
            </div>
            <input
              type="checkbox"
              checked={settings.ambientGlow}
              onChange={(e) => onChange({ ambientGlow: e.target.checked })}
              className="h-4 w-4 accent-[#d4af37]"
            />
          </div>

          {/* Reduced Motion */}
          <div className="flex items-center justify-between">
            <div>
              <div className="text-sm">Reduce Motion</div>
              <div className="text-[11px] text-[#9e907b]">Calmer transitions &amp; idle animations</div>
            </div>
            <input
              type="checkbox"
              checked={settings.reducedMotion}
              onChange={(e) => onChange({ reducedMotion: e.target.checked })}
              className="h-4 w-4 accent-[#d4af37]"
            />
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="btn-gold mt-6 w-full rounded-xl py-2.5 text-xs font-bold uppercase tracking-widest"
        >
          Done
        </button>
      </motion.div>
    </div>
  );
};
