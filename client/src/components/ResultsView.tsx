import React from 'react';
import { motion } from 'framer-motion';
import { CHARACTER_MAP, GamePublicState } from '@velvet-vice/shared';
import { Crown, LogOut, RotateCcw, Users } from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlayAgain: () => void;
  onReturnToLobby: () => void;
  onLeave: () => void;
}

export const ResultsView: React.FC<Props> = ({
  state,
  myPlayerId,
  onPlayAgain,
  onReturnToLobby,
  onLeave,
}) => {
  const winner = state.players.find((p) => p.id === state.winnerId) || state.players[0];
  const me = state.players.find((p) => p.id === myPlayerId);
  const isHost = !!me?.isHost;

  const sorted = state.players.slice().sort((a, b) => {
    if (a.id === winner?.id) return -1;
    if (b.id === winner?.id) return 1;
    return a.strikes - b.strikes;
  });

  return (
    <div className="relative z-10 mx-auto flex min-h-screen w-full max-w-4xl flex-col items-center justify-center px-4 py-8">
      <motion.div
        initial={{ opacity: 0, scale: 0.92, y: 16 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="casino-panel w-full rounded-3xl p-6 text-center sm:p-8"
      >
        <div className="mb-2 inline-flex items-center gap-2 rounded-full border border-[#f3dc8a]/50 bg-[#5e0d1e]/40 px-4 py-1 text-[11px] font-bold uppercase tracking-[0.22em] text-[#f3dc8a]">
          <Crown className="h-3.5 w-3.5" />
          Masada Kalan Son Oyuncu
        </div>

        {winner && (
          <div className="mt-4 flex flex-col items-center">
            <CharacterAvatar
              characterId={winner.characterId}
              expression="victory"
              size="xl"
              active
            />
            <h1 className="font-display mt-4 text-4xl font-black tracking-[0.1em] text-gold-gradient sm:text-5xl">
              {winner.nickname}
            </h1>
            <p className="mt-1 text-xs uppercase tracking-[0.2em] text-[#d6c8b0]">
              {CHARACTER_MAP[winner.characterId].name} · Maç #{state.matchNumber} Kazananı
            </p>
          </div>
        )}

        {/* Match Statistics Table */}
        <div className="mt-6 overflow-x-auto rounded-2xl border border-[#d4af37]/20 bg-black/45">
          <table className="w-full min-w-[480px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#d4af37]/20 text-[10px] uppercase tracking-widest text-[#d4af37]">
                <th className="px-4 py-3">Oyuncu</th>
                <th className="px-3 py-3 text-center">Başarılı Blöf</th>
                <th className="px-3 py-3 text-center">Yakalanan Yalan</th>
                <th className="px-3 py-3 text-center">Hatalı İtiraz</th>
                <th className="px-3 py-3 text-center">Ceza</th>
              </tr>
            </thead>
            <tbody>
              {sorted.map((p) => (
                <tr
                  key={p.id}
                  className={`border-b border-white/5 last:border-0 ${
                    p.id === winner?.id ? 'bg-[#d4af37]/10' : ''
                  }`}
                >
                  <td className="flex items-center gap-2.5 px-4 py-3 font-semibold text-[#fff3de]">
                    <CharacterAvatar characterId={p.characterId} expression={p.expression} size="xs" />
                    <span>{p.nickname}</span>
                    {p.id === winner?.id && <Crown className="h-3.5 w-3.5 text-[#f3dc8a]" />}
                  </td>
                  <td className="px-3 py-3 text-center text-emerald-300">
                    {p.stats.successfulBluffs}
                  </td>
                  <td className="px-3 py-3 text-center text-[#f3dc8a]">
                    {p.stats.successfulChallenges}
                  </td>
                  <td className="px-3 py-3 text-center text-amber-300">
                    {p.stats.failedChallenges}
                  </td>
                  <td className="px-3 py-3 text-center font-bold text-red-300">
                    {p.stats.strikesReceived}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Actions */}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {isHost ? (
            <button
              type="button"
              onClick={onPlayAgain}
              className="btn-gold flex items-center gap-2 rounded-xl px-6 py-3 text-xs font-bold uppercase tracking-widest"
            >
              <RotateCcw className="h-4 w-4" />
              Tekrar Oyna
            </button>
          ) : (
            <div className="rounded-xl border border-[#d4af37]/25 bg-black/40 px-5 py-3 text-xs text-[#c7b89e]">
              Oda kurucusunun yeniden başlatması bekleniyor…
            </div>
          )}

          <button
            type="button"
            onClick={onReturnToLobby}
            className="btn-obsidian flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest text-[#f3dc8a]"
          >
            <Users className="h-4 w-4" />
            Lobiye Dön
          </button>

          <button
            type="button"
            onClick={onLeave}
            className="btn-obsidian flex items-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest text-red-300"
          >
            <LogOut className="h-4 w-4" />
            Odadan Ayrıl
          </button>
        </div>
      </motion.div>
    </div>
  );
};
