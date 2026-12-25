import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  CHARACTER_MAP,
  GameMode,
  GamePublicState,
  RoomSettings,
} from '@velvet-vice/shared';
import {
  Check,
  Copy,
  Crown,
  LogOut,
  Play,
  Settings,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onToggleReady: () => void;
  onUpdateSettings: (patch: Partial<RoomSettings>) => void;
  onStartGame: () => void;
  onLeave: () => void;
  onOpenCharacters: () => void;
  error: string | null;
}

const MODE_LABELS: Record<GameMode, string> = {
  deck: 'Yalancı Deste',
  dice: 'Yalancı Zar',
  pisti: 'Pişti',
  blackjack: 'Blackjack (21)',
  poker: 'Poker',
  bluff: 'Blöf',
};

export const LobbyView: React.FC<Props> = ({
  state,
  myPlayerId,
  onToggleReady,
  onUpdateSettings,
  onStartGame,
  onLeave,
  onOpenCharacters,
  error,
}) => {
  const [copied, setCopied] = useState(false);
  const me = state.players.find((p) => p.id === myPlayerId);
  const isHost = !!me?.isHost;
  const allReady = state.players.every((p) => p.isHost || p.isReady);
  const pistiInvalidCount =
    state.settings.gameMode === 'pisti' &&
    state.players.length !== 2 &&
    state.players.length !== 4;
  const canStart = isHost && state.players.length >= 2 && allReady && !pistiInvalidCount;

  const inviteUrl = `${window.location.origin}/?room=${state.roomCode}`;

  const copyInvite = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-6xl flex-col px-4 py-6 sm:px-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="text-[10px] font-semibold uppercase tracking-[0.26em] text-[#d4af37]">
            Özel Salon Lobisi
          </div>
          <h1 className="font-display text-3xl font-bold tracking-[0.14em] text-gold-gradient">
            MASA {state.roomCode}
          </h1>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copyInvite}
            className="btn-obsidian flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-[#f3dc8a]"
          >
            {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            {copied ? 'Bağlantı Kopyalandı' : 'Davet Linkini Kopyala'}
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="btn-obsidian flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-red-300 hover:border-red-400/50"
          >
            <LogOut className="h-3.5 w-3.5" />
            Ayrıl
          </button>
        </div>
      </header>

      <div className="mt-6 grid flex-1 grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="casino-panel flex flex-col rounded-3xl p-5 lg:col-span-8">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display flex items-center gap-2 text-sm font-bold tracking-[0.16em] text-[#f3dc8a]">
              <Users className="h-4 w-4" />
              OYUNCULAR ({state.players.length}/{state.settings.maxPlayers})
            </h2>
            <button
              type="button"
              onClick={onOpenCharacters}
              className="text-xs font-semibold text-[#d4af37] underline-offset-4 hover:underline"
            >
              Karakter Değiştir
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {Array.from({ length: state.settings.maxPlayers }).map((_, slotIdx) => {
              const player = state.players[slotIdx];
              if (!player) {
                return (
                  <div
                    key={slotIdx}
                    className="flex h-28 items-center justify-center rounded-2xl border border-dashed border-[#d4af37]/25 bg-black/25 text-xs tracking-wider text-[#8e806b]"
                  >
                    Oyuncu bekleniyor…
                  </div>
                );
              }
              const char = CHARACTER_MAP[player.characterId];
              return (
                <motion.div
                  key={player.id}
                  layout
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex items-center gap-4 rounded-2xl border p-3.5 ${
                    player.id === myPlayerId
                      ? 'border-[#f3dc8a]/60 bg-[#5e0d1e]/25'
                      : 'border-[#d4af37]/25 bg-black/40'
                  }`}
                >
                  <CharacterAvatar
                    characterId={player.characterId}
                    expression={player.isReady ? 'confident' : 'idle'}
                    size="md"
                    active={player.isReady}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-display text-base font-bold text-[#fff3de]">
                        {player.nickname}
                      </span>
                      {player.isHost && (
                        <Crown className="h-3.5 w-3.5 shrink-0 text-[#f3dc8a]" />
                      )}
                    </div>
                    <div className="text-[11px] text-[#c7b89e]">{char.name}</div>
                    <div className="mt-2 flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          player.isReady || player.isHost
                            ? 'bg-emerald-900/60 text-emerald-300 border border-emerald-500/40'
                            : 'bg-amber-900/40 text-amber-200 border border-amber-500/30'
                        }`}
                      >
                        {player.isHost ? 'Kurucu' : player.isReady ? 'Hazır' : 'Hazır Değil'}
                      </span>
                      {player.isConnected ? (
                        <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <WifiOff className="h-3.5 w-3.5 text-red-400" />
                      )}
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>

          {pistiInvalidCount && (
            <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-950/50 px-3 py-2 text-xs text-amber-200">
              Pişti yalnızca <strong>2 oyuncu (bireysel)</strong> veya{' '}
              <strong>4 oyuncu (karşılıklı eşli takım)</strong> ile başlatılabilir.
            </div>
          )}

          {error && (
            <div className="mt-4 rounded-xl border border-red-500/40 bg-red-950/60 px-3 py-2 text-xs text-red-200">
              {error}
            </div>
          )}

          <div className="mt-auto flex flex-wrap items-center justify-end gap-3 pt-5">
            {!isHost && (
              <button
                type="button"
                onClick={onToggleReady}
                className={`rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-widest ${
                  me?.isReady ? 'btn-obsidian text-[#f3dc8a]' : 'btn-gold'
                }`}
              >
                {me?.isReady ? 'Hazırı İptal Et' : 'Hazırım'}
              </button>
            )}
            {isHost && (
              <button
                type="button"
                disabled={!canStart}
                onClick={onStartGame}
                className="btn-gold flex items-center gap-2 rounded-xl px-7 py-3 text-xs font-bold uppercase tracking-widest disabled:opacity-45"
              >
                <Play className="h-4 w-4 fill-current" />
                {state.players.length < 2
                  ? 'En Az 2 Oyuncu'
                  : pistiInvalidCount
                    ? '2 veya 4 Oyuncu Gerekli'
                    : !allReady
                      ? 'Hazırlık Bekleniyor'
                      : 'Maçı Başlat'}
              </button>
            )}
          </div>
        </section>

        <aside className="casino-panel flex flex-col gap-4 rounded-3xl p-5 lg:col-span-4">
          <h2 className="font-display flex items-center gap-2 text-sm font-bold tracking-[0.16em] text-[#f3dc8a]">
            <Settings className="h-4 w-4" />
            MASA KURALLARI
          </h2>

          <div>
            <div className="mb-1.5 text-[11px] uppercase tracking-wider text-[#b5a58d]">
              Oyun Modu
            </div>
            <div className="grid grid-cols-2 gap-1.5">
              {(['deck', 'dice', 'pisti', 'blackjack', 'poker', 'bluff'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ gameMode: m })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    state.settings.gameMode === m
                      ? 'border-[#f3dc8a] bg-[#5e0d1e]/60 text-[#fff3d6]'
                      : 'border-[#d4af37]/20 bg-black/40 text-[#9c8e7a]'
                  } disabled:cursor-default`}
                >
                  {MODE_LABELS[m]}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1.5 text-[11px] uppercase tracking-wider text-[#b5a58d]">
              Maksimum Oyuncu
            </div>
            <div className="grid grid-cols-3 gap-1.5">
              {([2, 3, 4] as const).map((n) => (
                <button
                  key={n}
                  type="button"
                  disabled={
                    !isHost ||
                    n < state.players.length ||
                    (state.settings.gameMode === 'pisti' && n === 3)
                  }
                  onClick={() => onUpdateSettings({ maxPlayers: n })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    state.settings.maxPlayers === n
                      ? 'border-[#f3dc8a] bg-[#5e0d1e]/60 text-[#fff3d6]'
                      : 'border-[#d4af37]/20 bg-black/40 text-[#9c8e7a]'
                  } disabled:opacity-40`}
                >
                  {n} Kişi
                </button>
              ))}
            </div>
          </div>

          {(state.settings.gameMode === 'deck' || state.settings.gameMode === 'dice') && (
            <div>
              <div className="mb-1.5 text-[11px] uppercase tracking-wider text-[#b5a58d]">
                Elenme Cezası (Strike)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {([2, 3] as const).map((s) => (
                  <button
                    key={s}
                    type="button"
                    disabled={!isHost}
                    onClick={() => onUpdateSettings({ strikesToEliminate: s })}
                    className={`rounded-xl border py-2 text-xs font-semibold transition ${
                      state.settings.strikesToEliminate === s
                        ? 'border-[#f3dc8a] bg-[#5e0d1e]/60 text-[#fff3d6]'
                        : 'border-[#d4af37]/20 bg-black/40 text-[#9c8e7a]'
                    } disabled:cursor-default`}
                  >
                    {s} Ceza
                  </button>
                ))}
              </div>
            </div>
          )}

          <div>
            <div className="mb-1.5 text-[11px] uppercase tracking-wider text-[#b5a58d]">
              Hamle Süresi
            </div>
            <div className="grid grid-cols-4 gap-1.5">
              {([15, 25, 35, 45] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  disabled={!isHost}
                  onClick={() => onUpdateSettings({ turnTimerSeconds: t })}
                  className={`rounded-xl border py-2 text-xs font-semibold transition ${
                    state.settings.turnTimerSeconds === t
                      ? 'border-[#f3dc8a] bg-[#5e0d1e]/60 text-[#fff3d6]'
                      : 'border-[#d4af37]/20 bg-black/40 text-[#9c8e7a]'
                  } disabled:cursor-default`}
                >
                  {t}sn
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-[#d4af37]/15 pt-3">
            <div>
              <div className="text-xs font-semibold text-[#e6d7be]">Herkese Açık Masa</div>
              <div className="text-[10px] text-[#9e907b]">Hızlı Eşleş oyuncularına izin ver</div>
            </div>
            <button
              type="button"
              disabled={!isHost}
              onClick={() => onUpdateSettings({ isPublic: !state.settings.isPublic })}
              className={`rounded-full border px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${
                state.settings.isPublic
                  ? 'border-emerald-400/50 bg-emerald-900/50 text-emerald-200'
                  : 'border-[#d4af37]/30 bg-black/50 text-[#c2b59f]'
              } disabled:opacity-50`}
            >
              {state.settings.isPublic ? 'Açık' : 'Gizli'}
            </button>
          </div>
        </aside>
      </div>
    </div>
  );
};
