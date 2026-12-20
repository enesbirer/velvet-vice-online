import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GamePublicState,
  TARGET_RANK_LABELS,
} from '@velvet-vice/shared';
import { AlertTriangle, CheckCircle2, Layers, Skull, Sparkles } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlayCards: (cardIds: string[]) => void;
  onChallenge: () => void;
}

export const DeckTable: React.FC<Props> = ({
  state,
  myPlayerId,
  onPlayCards,
  onChallenge,
}) => {
  const deck = state.deck;
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const isMyTurn = state.phase === 'playing' && state.currentTurnPlayerId === myPlayerId;
  const canChallenge =
    isMyTurn &&
    !!deck?.currentClaim &&
    deck.currentClaim.playerId !== myPlayerId;

  // Clear invalid selected IDs when hand updates
  useEffect(() => {
    if (!deck) return;
    const validSet = new Set(deck.myHand.map((c) => c.id));
    setSelectedIds((prev) => prev.filter((id) => validSet.has(id)));
  }, [deck?.myHand]);

  if (!deck) return null;

  const toggleCard = (id: string) => {
    if (!isMyTurn) return;
    audio.cardSelect();
    setSelectedIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  };

  const handleConfirmPlay = () => {
    if (!isMyTurn || selectedIds.length < 1 || selectedIds.length > 3) return;
    audio.cardPlace();
    onPlayCards(selectedIds);
    setSelectedIds([]);
  };

  const rankWord = TARGET_RANK_LABELS[deck.targetRank];
  const isRevealing = state.phase === 'revealing' && deck.lastChallenge;

  return (
    <div className="flex h-full w-full flex-col justify-between gap-3">
      {/* Center Felt Area */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-2 py-2">
        {/* Target Rank Emblem */}
        <div className="mb-3 flex items-center gap-3">
          <div className="flex items-center gap-2 rounded-full border border-[#d4af37]/50 bg-black/60 px-4 py-1.5 shadow-lg">
            <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
              Target Rank
            </span>
            <span className="font-display text-lg font-black text-gold-gradient">
              {rankWord.toUpperCase()} ({deck.targetRank})
            </span>
          </div>

          <div className="hidden items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-black/50 px-3 py-1.5 text-[11px] text-[#d6c8b0] sm:flex">
            <Layers className="h-3.5 w-3.5 text-[#d4af37]" />
            Draw: {deck.drawPileCount} · Discard: {deck.discardPileCount}
          </div>
        </div>

        {/* Active Reveal OR Active Claim Pile */}
        <AnimatePresence mode="wait">
          {isRevealing && deck.lastChallenge ? (
            <motion.div
              key={`reveal-${deck.lastChallenge.timestamp}`}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex flex-col items-center gap-3 rounded-2xl border border-[#f3dc8a]/60 bg-black/75 px-6 py-4 shadow-[0_0_40px_rgba(0,0,0,0.9)]"
            >
              <div
                className={`flex items-center gap-2 font-display text-lg font-black tracking-widest ${
                  deck.lastChallenge.wasBluff ? 'text-red-400' : 'text-emerald-400'
                }`}
              >
                {deck.lastChallenge.wasBluff ? (
                  <>
                    <Skull className="h-5 w-5" />
                    BLUFF CAUGHT!
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    TRUTHFUL CLAIM!
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-center gap-2.5">
                {deck.lastChallenge.revealedCards.map((card, i) => {
                  const isValid = deck.lastChallenge!.cardValidity[i];
                  return (
                    <motion.div
                      key={card.id}
                      initial={{ rotateY: 90, opacity: 0 }}
                      animate={{ rotateY: 0, opacity: 1 }}
                      transition={{ delay: i * 0.22, duration: 0.32 }}
                    >
                      <PlayingCard
                        card={card}
                        size="md"
                        highlight={isValid ? 'valid' : 'invalid'}
                      />
                    </motion.div>
                  );
                })}
              </div>

              <div className="text-center text-xs text-[#e5d8c2]">
                <span className="font-semibold text-[#f3dc8a]">
                  {deck.lastChallenge.challengerName}
                </span>{' '}
                challenged{' '}
                <span className="font-semibold text-[#f3dc8a]">
                  {deck.lastChallenge.accusedName}
                </span>{' '}
                — <span className="font-bold text-red-300">{deck.lastChallenge.penalizedPlayerName}</span>{' '}
                takes a strike!
              </div>
            </motion.div>
          ) : deck.currentClaim ? (
            <motion.div
              key={`claim-${deck.currentClaim.turnNumber}`}
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 12 }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="flex items-center justify-center -space-x-3">
                {Array.from({ length: deck.currentClaim.count }).map((_, i) => (
                  <motion.div
                    key={i}
                    initial={{ y: -30, rotate: (i - 1) * 14, opacity: 0 }}
                    animate={{ y: 0, rotate: (i - (deck.currentClaim!.count - 1) / 2) * 8, opacity: 1 }}
                    transition={{ delay: i * 0.08, type: 'spring', stiffness: 320, damping: 24 }}
                  >
                    <PlayingCard faceDown size="md" />
                  </motion.div>
                ))}
              </div>

              <div className="rounded-full border border-[#d4af37]/45 bg-black/70 px-4 py-1 text-center text-xs shadow-lg">
                <span className="font-semibold text-[#f3dc8a]">
                  {deck.currentClaim.playerName}
                </span>{' '}
                claims:{' '}
                <span className="font-display font-bold text-white">
                  &ldquo;{deck.currentClaim.count} {rankWord}
                  {deck.currentClaim.count === 1 ? '' : 's'}&rdquo;
                </span>
              </div>
            </motion.div>
          ) : (
            <div className="flex flex-col items-center gap-2 text-center opacity-85">
              <Sparkles className="h-6 w-6 text-[#d4af37]/70" />
              <div className="font-serif-luxury text-lg italic text-[#e3d6c0]">
                Table is clear — play 1 to 3 cards to open the bluff.
              </div>
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Player Hand & Controls */}
      <div className="casino-panel mx-auto flex w-full max-w-4xl flex-col items-center gap-3 rounded-2xl p-3 sm:flex-row sm:justify-between sm:p-4">
        {/* Hand */}
        <div className="flex max-w-full flex-col items-center gap-1.5 sm:items-start">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            Your Hand ({deck.myHand.length}) · {selectedIds.length}/3 Selected
          </div>
          <div className="flex items-end justify-center gap-1.5 pt-3 sm:gap-2.5">
            {deck.myHand.map((card) => {
              const isSelected = selectedIds.includes(card.id);
              const matchesTarget = card.rank === deck.targetRank || card.rank === 'JOKER';
              return (
                <PlayingCard
                  key={card.id}
                  card={card}
                  size="sm"
                  selected={isSelected}
                  disabled={!isMyTurn}
                  highlight={isSelected ? 'target' : matchesTarget ? 'none' : 'none'}
                  onClick={() => toggleCard(card.id)}
                  className="sm:w-16 sm:h-24"
                />
              );
            })}
            {deck.myHand.length === 0 && (
              <div className="py-4 text-xs text-[#a5967e]">No cards in hand</div>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex w-full shrink-0 flex-row items-center justify-center gap-2.5 sm:w-auto sm:flex-col">
          <button
            type="button"
            disabled={!isMyTurn || selectedIds.length === 0}
            onClick={handleConfirmPlay}
            className="btn-gold flex-1 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest disabled:opacity-40 sm:w-48"
          >
            {selectedIds.length > 0
              ? `Play ${selectedIds.length} ${rankWord}${selectedIds.length > 1 ? 's' : ''}`
              : 'Select 1–3 Cards'}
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
            Challenge!
          </button>
        </div>
      </div>
    </div>
  );
};
