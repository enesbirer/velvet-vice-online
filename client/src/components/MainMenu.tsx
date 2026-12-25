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

const MODE_OPTIONS: Array<{ id: GameMode; label: string; activeCls: string }> = [
  {
    id: 'deck',
    label: 'Yalancı Deste',
    activeCls: 'bg-[#7d142a] text-[#fff3d6] shadow-[0_0_12px_rgba(143,20,44,0.6)]',
  },
  {
    id: 'dice',
    label: 'Yalancı Zar',
    activeCls: 'bg-[#0e4e3c] text-[#ecfdf5] shadow-[0_0_12px_rgba(16,185,129,0.4)]',
  },
  {
    id: 'pisti',
    label: 'Pişti',
    activeCls: 'bg-[#7c4f12] text-[#fff5d6] shadow-[0_0_12px_rgba(212,175,55,0.45)]',
  },
  {
    id: 'blackjack',
    label: 'Blackjack (21)',
    activeCls: 'bg-[#1e3a5f] text-[#e0f2fe] shadow-[0_0_12px_rgba(59,130,246,0.4)]',
  },
  {
    id: 'poker',
    label: 'Poker (Hold\'em)',
    activeCls: 'bg-[#3b1d5e] text-[#f3e8ff] shadow-[0_0_12px_rgba(168,85,247,0.4)]',
  },
  {
    id: 'bluff',
    label: 'Blöf',
    activeCls: 'bg-[#5f1d28] text-[#ffe4e6] shadow-[0_0_12px_rgba(225,29,72,0.4)]',
  },
];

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
      {/* Üst Menü */}
      <header className="flex items-center justify-between">
        <div className="flex items-center gap-2.5 rounded-full border border-[#d4af37]/30 bg-black/45 px-3 py-1.5 text-xs backdrop-blur">
          <span
            className={`h-2 w-2 rounded-full ${
              isConnected ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]' : 'bg-amber-400 animate-pulse'
            }`}
          />
          <span className="text-[#e7dcc7]">
            {isConnected ? 'Sunucu Hazır' : 'Bağlanılıyor...'}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleMute}
            className="btn-obsidian flex h-10 w-10 items-center justify-center rounded-full text-[#f3dc8a]"
            title={muted ? 'Sesi Aç' : 'Sesi Kapat'}
          >
            {muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
          </button>
          <button
            type="button"
            onClick={onOpenRules}
            className="btn-obsidian flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#f3e6cf]"
          >
            <BookOpen className="h-3.5 w-3.5 text-[#d4af37]" />
            <span className="hidden sm:inline">Nasıl Oynanır</span>
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-obsidian flex items-center gap-2 rounded-full px-3.5 py-2 text-xs font-medium text-[#f3e6cf]"
          >
            <Settings className="h-3.5 w-3.5 text-[#d4af37]" />
            <span className="hidden sm:inline">Ayarlar</span>
          </button>
        </div>
      </header>

      {/* Merkez Hero */}
      <main className="mx-auto my-6 grid w-full max-w-5xl grid-cols-1 items-center gap-8 lg:grid-cols-12">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="text-center lg:col-span-7 lg:text-left"
        >
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-[#d4af37]/35 bg-[#5e0d1e]/35 px-3.5 py-1 text-[11px] font-semibold uppercase tracking-[0.22em] text-[#f3dc8a]">
            <Sparkles className="h-3 w-3" />
            Yeraltı Çok Oyunculu Casino Salonu
          </div>

          <h1 className="font-display text-5xl font-black tracking-[0.12em] text-gold-gradient drop-shadow-[0_6px_28px_rgba(212,175,55,0.28)] sm:text-6xl xl:text-7xl">
            VELVET VICE
          </h1>
          <p className="font-serif-luxury mt-1 text-2xl italic tracking-[0.16em] text-[#e6d6bc]/90 sm:text-3xl">
            Son Blöf
          </p>

          <p className="mx-auto mt-4 max-w-lg text-sm leading-relaxed text-[#cfc3ae] lg:mx-0">
            Kadife perdenin ardına geç ve gerçek zamanlı çok oyunculu masalara otur.{' '}
            <span className="text-[#f3dc8a]">Yalancı Deste</span>,{' '}
            <span className="text-[#f3dc8a]">Yalancı Zar</span>,{' '}
            <span className="text-[#f3dc8a]">Pişti</span> ve{' '}
            <span className="text-[#f3dc8a]">Blackjack (21)</span> seni bekliyor.
          </p>

          {/* Takma Ad + Oyun Modu */}
          <div className="casino-panel mt-6 rounded-2xl p-4 sm:p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-12">
              <div className="sm:col-span-5">
                <label
                  htmlFor="vv-nickname"
                  className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d4af37]"
                >
                  Takma Adın
                </label>
                <input
                  id="vv-nickname"
                  type="text"
                  maxLength={18}
                  value={nickname}
                  onChange={(e) => setNickname(e.target.value)}
                  placeholder="Takma ad gir..."
                  className="w-full rounded-xl border border-[#d4af37]/35 bg-black/55 px-3.5 py-2.5 text-sm text-[#fff6e5] outline-none transition focus:border-[#f3dc8a]"
                />
              </div>

              <div className="sm:col-span-7">
                <span className="mb-1.5 block text-[11px] font-semibold uppercase tracking-[0.18em] text-[#d4af37]">
                  Oyun Modu
                </span>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#d4af37]/25 bg-black/55 p-1">
                  {MODE_OPTIONS.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setGameMode(m.id)}
                      className={`rounded-lg py-2 text-xs font-semibold transition ${
                        gameMode === m.id ? m.activeCls : 'text-[#bfb19b] hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {error && (
              <div className="mt-3 rounded-lg border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
                {error}
              </div>
            )}

            {/* Ana Butonlar */}
            <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onCreateRoom}
                className="btn-gold flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Özel Oda Kur
              </button>
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onOpenJoin}
                className="btn-crimson flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#fff5e4] disabled:opacity-50"
              >
                <DoorOpen className="h-4 w-4" />
                Odaya Katıl
              </button>
              <button
                type="button"
                disabled={busy || !isConnected}
                onClick={onQuickMatch}
                className="btn-obsidian flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-xs font-bold uppercase tracking-wider text-[#f3dc8a] disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                Hızlı Eşleş
              </button>
            </div>
          </div>
        </motion.div>

        {/* Sağ: Seçili Karakter */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.1 }}
          className="flex flex-col items-center lg:col-span-5"
        >
          <div className="casino-panel relative flex w-full max-w-sm flex-col items-center rounded-3xl p-6 text-center">
            <div className="mb-2 text-[10px] font-semibold uppercase tracking-[0.24em] text-[#d4af37]/85">
              Aktif Karakter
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
              Karakter Değiştir (6)
            </button>
          </div>
        </motion.div>
      </main>

      <footer className="text-center text-[11px] tracking-wider text-[#9c8e7a]">
        Gerçek para içermez · Tamamen sanal fiş ve sosyal eğlence amaçlıdır · Gerçek zamanlı çok oyunculu
      </footer>
    </div>
  );
};
