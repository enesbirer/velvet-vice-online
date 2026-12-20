import React from 'react';
import { motion } from 'framer-motion';
import {
  CHARACTER_MAP,
  CharacterId,
  GameMode,
} from '@velvet-vice/shared';
import {
  BookOpen,
  DoorOpen,
  Plus,
  Settings,
  Sparkles,
  Users,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';

interface Props {
  nickname: string;
  setNickname: (val: string) => void;
  characterId: CharacterId;
  gameMode: GameMode;
  setGameMode: (mode: GameMode) => void;
  isConnected: boolean;
  muted: boolean;
  onToggleMute: () => void;
  onCreateRoom: () => void;
  onOpenJoin: () => void;
  onQuickMatch: () => void;
  onOpenCharacters: () => void;
  onOpenRules: () => void;
  onOpenSettings: () => void;
  error: string | null;
  busy: boolean;
}

export const MainMenu: React.FC<Props> = ({
  nickname,
  setNickname,
  characterId,
  gameMode,
  setGameMode,
  isConnected,
  muted,
  onToggleMute,
  onCreateRoom,
  onOpenJoin,
  onQuickMatch,
  onOpenCharacters,
  onOpenRules,
  onOpenSettings,
  error,
  busy,
}) => {
  const char = CHARACTER_MAP[characterId];

  return (
    <div className="relative z-10 flex min-h-screen flex-col justify-between px-4 py-6 sm:px-8">
      {/* Top Bar */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 rounded-full border border-[#d4af37]/30 bg-black/45 px-3 py-1.5 text-xs backdrop-blur">
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span className="text-[#e7dcc7]">
            {isConnected ? 'Live Server Ready' : 'Connecting...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="btn-obsidian flex h-10 w-10 items-center justify-center rounded-full text-[#f3dc8a]"
            title={muted ? 'Unmute Audio' : 'Mute Audio'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="btn-obsidian flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#f3e6cf]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#d4af37]" />
            <span className="hidden sm:inline">How to Play</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-obsidian flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#f3e6cf]"
          >
            <Settings className="h-3.5 w-3.5 text-[#d4af37]" />
            <span className="hidden sm:inline">Settings</span>
          </button>
        </div>
      </header>

      {/* Center Hero */}
      <main className="mx-auto my-6 grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
        {/* Left: Title & Controls */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="text-center lg:col-span-7 lg:text-left"
        >
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/35 bg-[#5e0d1e]/35 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f3dc8a]">
            <Sparkles className="h-3 w-3" />
            Underground High-Stakes Bluffing
          </div>

          <h1 className="font-display text-5xl font-black tracking-[0.12em] text-gold-gradient drop-shadow-[0_6px_28px_rgba(212,175,55,0.28)] sm:text-6xl xl:text-7xl">
            VELVET VICE
          </h1>
          <p className="font-serif-luxury mt-1 text-2xl italic tracking-[0.16em] text-[#e6d6bc]/90 sm:text-3xl">
            The Last Bluff
          </p>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#cfc3ae] lg:mx-0">
            Step beneath the velvet curtain into a real-time multiplayer bluffing lounge. Outwit
            friends across <span className="text-[#f3dc8a]">Liar&apos;s Deck</span> and{' '}
            <span className="text-[#f3dc8a]">Liar&apos;s Dice</span> — one wrong call costs you a
            strike.
          </p>

          {/* Nickname + Game Mode selector */}
          <div className="casino-panel mt-6 rounded-2xl p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="vv-nickname"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d4af37]"
                >
                  Your Alias
                </label>
                <input
                  id="vv-nickname"
                  type="text"
                  maxLength={18}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Enter nickname..."
                  className="w-full rounded-xl border border-[#d4af37]/35 bg-black/55 px-3.5 py-2.5 text-sm text-[#fff6e5] outline-none transition focus:border-[#f3dc8a]"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d4af37]">
                  Preferred Mode
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d4af37]/25 bg-black/55 p-1">
                  <button
                    type="button"
                    onClick={() => setGameMode('deck')}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      gameMode === 'deck'
                        ? 'bg-[#7d142a] text-[#fff3d6] shadow-[0_0_12px_rgba(143,20,44,0.6)]'
                        : 'text-[#bfb19b] hover:text-white'
                    }`}
                  >
                    Liar&apos;s Deck
                  </button>
                  <button
                    type="button"
                    onClick={() => setGameMode('dice')}
                    className={`rounded-lg py-2 text-xs font-semibold transition ${
                      gameMode === 'dice'
                        ? 'bg-[#0e4e3c] text-[#ecfdf5] shadow-[0_0_12px_rgba(16,185,129,0.4)]'
                        : 'text-[#bfb19b] hover:text-white'
                    }`}
                  >
                    Liar&apos;s Dice
                  </button>
                </div>
              </div>
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            {/* Primary Actions */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onCreateRoom}
                className="btn-gold flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Private Room
              </button>
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onOpenJoin}
                className="btn-crimson flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#fff5e4] disabled:opacity-50"
              >
                <DoorOpen className="h-4 w-4" />
                Join Room
              </button>
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onQuickMatch}
                className="btn-obsidian flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#f3dc8a] disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                Quick Match
              </button>
            </div>
          </div>
        </motion.div>

        {/* Right: Featured Character Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center lg:col-span-5"
        >
          <div className="casino-panel relative flex w-full max-w-sm flex-col items-center rounded-3xl p-6 text-center">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d4af37]/85">
              Active Persona
            </div>

            <CharacterAvatar
              characterId={characterId}
              expression={char.signatureExpression}
              size="xl"
              active
            />

            <h2 className="font-display mt-4 text-2xl font-bold tracking-wider text-[#fff3dc]">
              {char.name}
            </h2>
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#d4af37]">
              {char.title}
            </p>
            <p className="font-serif-luxury mt-3 text-base italic text-[#dfd2bc]">
              &ldquo;{char.catchphrase}&rdquo;
            </p>

            <button
              type="button"
              onClick={onOpenCharacters}
              className="btn-obsidian mt-5 flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-semibold uppercase tracking-wider text-[#f3dc8a]"
            >
              <Users className="h-4 w-4" />
              Change Character (6)
            </button>
          </div>
        </motion.div>
      </main>

      {/* Subtle Footer */}
      <footer className="text-center text-[11px] tracking-wider text-[#9c8e7a]">
        No real-money gambling · Purely social bluffing game · Real-time WebSocket multiplayer
      </footer>
    </div>
  );
};
