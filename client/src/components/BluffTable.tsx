import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GamePublicState } from '@velvet-vice/shared';
import { AlertTriangle, CheckCircle2, Layers, Skull } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlayCards: (cardIds: string[]) => void;
  onChallenge: () => void;
}

export const BluffTable: React.FC<Props> = ({
  state,
  myPlayerId,
  onPlayCards,
  onChallenge,
}) => {
  const bluff = state.bluff;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    if (!bluff) return;
    const valid = new Set(bluff.myHand.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => valid.has(id)));
  }, [bluff?.myHand]);

  if (!bluff) return null;

  const isMyTurn = state.phase === 'playing' && state.currentTurnPlayerId === myPlayerId;
  const canChallenge =
    isMyTurn && !!bluff.currentClaim && bluff.currentClaim.playerId !== myPlayerId;
  const isRevealing = state.phase === 'revealing' && !!bluff.lastChallenge;

  const toggleCard = (id: string) => {
    if (!isMyTurn) return;
    audio.cardSelect();
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id],
    );
  };

  const handlePlay = () => {
    if (!isMyTurn || selectedIds.length === 0) return;
    audio.cardPlace();
    onPlayCards(selectedIds);
    setSelectedIds([]);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between gap-3">
      {/* Üst Bilgi: Sıradaki Değer ve Yığın */}
      <div className="flex flex-wrap items-center justify-center gap-2.5">
        <div className="flex items-center gap-2 rounded-full border border-[#f3dc8a]/50 bg-black/60 px-4 py-1.5 shadow-lg">
          <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            İstenen Değer
          </span>
          <span className="font-display text-xl font-black text-gold-gradient">
            {bluff.currentRequiredRank}
          </span>
        </div>

        <div className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-black/50 px-3 py-1.5 text-[11px] text-[#d6c8b0]">
          <Layers className="h-3.5 w-3.5 text-[#d4af37]" />
          Ortadaki Yığın: <strong className="text-[#f3dc8a]">{bluff.pileCount} kart</strong>
        </div>
      </div>

      {/* Orta Alan */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-2 py-2">
        <AnimatePresence mode="wait">
          {isRevealing && bluff.lastChallenge ? (
            <motion.div
              key={`bf-rev-${bluff.lastChallenge.timestamp}`}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex flex-col items-center gap-3 rounded-2xl border border-[#f3dc8a]/60 bg-black/80 px-6 py-4 shadow-2xl"
            >
              <div
                className={`flex items-center gap-2 font-display text-lg font-black tracking-widest ${
                  bluff.lastChallenge.wasBluff ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {bluff.lastChallenge.wasBluff ? (
                  <>
                    <Skull className="h-5 w-5" />
                    BLÖF YAKALANDI!
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    DOĞRU ÇIKTI!
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2">
                {bluff.lastChallenge.revealedCards.map((card, i) => (
                  <motion.div
                    key={card.id}
                    initial={{ rotateY: 90, opacity: 0 }}
                    animate={{ rotateY: 0, opacity: 1 }}
                    transition={{ delay: i * 0.14 }}
                  >
                    <PlayingCard
                      card={card}
                      size="sm"
                      highlight={bluff.lastChallenge!.cardValidity[i] ? 'valid' : 'invalid'}
                    />
                  </motion.div>
                ))}
              </div>

              <div className="text-center text-xs text-[#e5d8c2]">
                <strong className="text-[#f3dc8a]">{bluff.lastChallenge.pickupPlayerName}</strong>{' '}
                ortadaki <strong>{bluff.lastChallenge.pileSize}</strong> kartı eline aldı ve yeni turu başlatacak!
              </div>
            </motion.div>
          ) : bluff.currentClaim ? (
            <motion.div
              key={`bf-claim-${bluff.currentClaim.turnNumber}`}
              initial={{ opacity: 0, y: -14 }}
              animate={{ opacity: 1, y: 0 }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="flex items-center justify-center -space-x-3">
                {Array.from({ length: Math.min(bluff.currentClaim.count, 5) }).map((_, i) => (
                  <PlayingCard key={i} faceDown size="md" />
                ))}
              </div>
              <div className="rounded-full border border-[#d4af37]/45 bg-black/70 px-4 py-1 text-xs shadow-lg">
                <span className="font-semibold text-[#f3dc8a]">
                  {bluff.currentClaim.playerName}
                </span>{' '}
                beyanı:{' '}
                <strong className="font-display text-white">
                  {bluff.currentClaim.count}× {bluff.currentClaim.declaredRank}
                </strong>
              </div>
            </motion.div>
          ) : (
            <div className="font-serif-luxury text-center text-lg italic text-[#e3d6c0]/85">
              Yeni tur — {bluff.currentRequiredRank} beyanıyla kapalı kart oynayarak başla.
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Oyuncu Eli ve Aksiyonlar */}
      <div className="casino-panel mx-auto flex w-full max-w-5xl flex-col items-center gap-3 rounded-2xl p-3 sm:flex-row sm:justify-between sm:p-4">
        <div className="flex max-w-full flex-col items-center gap-1.5 sm:items-start">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            Elin ({bluff.myHand.length} Kart) · {selectedIds.length} Seçili
          </div>
          <div className="flex max-w-[90vw] items-end gap-1 overflow-x-auto pb-1 pt-3 sm:max-w-[560px]">
            {bluff.myHand.map((card) => {
              const isSelected = selectedIds.includes(card.id);
              return (
                <PlayingCard
                  key={card.id}
                  card={card}
                  size="sm"
                  selected={isSelected}
                  disabled={!isMyTurn}
                  onClick={() => toggleCard(card.id)}
                  className="shrink-0"
                />
              );
            })}
            {bluff.myHand.length === 0 && (
              <div className="py-4 text-xs text-emerald-300">Elinde kart kalmadı!</div>
            )}
          </div>
        </div>

        <div className="flex w-full shrink-0 flex-row gap-2 sm:w-auto sm:flex-col">
          <button
            type="button"
            disabled={!isMyTurn || selectedIds.length === 0}
            onClick={handlePlay}
            className="btn-gold flex-1 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest disabled:opacity-40 sm:w-48"
          >
            {selectedIds.length > 0
              ? `${selectedIds.length}× ${bluff.currentRequiredRank} At`
              : `${bluff.currentRequiredRank} Seç ve At`}
          </button>

          <button
            type="button"
            disabled={!canChallenge}
            onClick={() => {
              audio.challenge();
              onChallenge();
            }}
            className="btn-crimson flex flex-1 items-center justify-center gap-2 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-35 sm:w-48"
          >
            <AlertTriangle className="h-4 w-4" />
            Blöf!
          </button>
        </div>
      </div>
    </div>
  );
};
