import React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { GamePublicState } from '@velvet-vice/shared';
import { Layers, Sparkles, Trophy } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlayCard: (cardId: string) => void;
}

export const PistiTable: React.FC<Props> = ({ state, myPlayerId, onPlayCard }) => {
  const pisti = state.pisti;
  if (!pisti) return null;

  const isMyTurn = state.phase === 'playing' && state.currentTurnPlayerId === myPlayerId;
  const topCard = pisti.centerTopCard;

  return (
    <div className="flex h-full w-full flex-col justify-between gap-3">
      {/* Üst Skor & Deste Şeridi */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {pisti.sides.map((side) => {
          const isMine = side.memberIds.includes(myPlayerId);
          return (
            <div
              key={side.id}
              className={`flex items-center gap-2.5 rounded-full border px-3.5 py-1.5 text-xs ${
                isMine
                  ? 'border-[#f3dc8a]/70 bg-[#5e0d1e]/50 text-[#fff4d6]'
                  : 'border-[#d4af37]/30 bg-black/55 text-[#dfd2bc]'
              }`}
            >
              <Trophy className="h-3.5 w-3.5 text-[#f3dc8a]" />
              <span className="max-w-[160px] truncate font-semibold">{side.label}</span>
              <span className="rounded bg-black/45 px-2 py-0.5 font-display text-sm font-bold text-gold-gradient">
                {side.matchScore}
              </span>
              <span className="hidden text-[10px] text-[#cbbba0] sm:inline">
                ({side.capturedCount} kart{side.pistiCount + side.jackPistiCount > 0 ? ` · ${side.pistiCount + side.jackPistiCount} Pişti` : ''})
              </span>
            </div>
          );
        })}

        <div className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-black/55 px-3 py-1.5 text-[11px] text-[#d6c8b0]">
          <Layers className="h-3.5 w-3.5 text-[#d4af37]" />
          <span>El #{pisti.roundNumber}</span>
          <span className="text-[#d4af37]/40">•</span>
          <span>Deste: {pisti.deckCount}</span>
          <span className="text-[#d4af37]/40">•</span>
          <span>Hedef: {pisti.targetScore}</span>
        </div>
      </div>

      {/* Orta Masa Kart Yığını */}
      <div className="relative flex flex-1 flex-col items-center justify-center gap-3 px-2 py-3">
        <AnimatePresence mode="wait">
          {pisti.lastCapture && pisti.centerPileCount === 0 ? (
            <motion.div
              key={`cap-${pisti.lastCapture.timestamp}`}
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-6 py-4 text-center shadow-2xl ${
                pisti.lastCapture.isJackPisti || pisti.lastCapture.isPisti
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/80 shadow-[0_0_32px_rgba(243,220,138,0.45)]'
                  : 'border-[#d4af37]/40 bg-black/65'
              }`}
            >
              {(pisti.lastCapture.isPisti || pisti.lastCapture.isJackPisti) && (
                <div className="flex items-center gap-1.5 font-display text-lg font-black tracking-widest text-gold-gradient">
                  <Sparkles className="h-5 w-5 text-[#f3dc8a]" />
                  {pisti.lastCapture.isJackPisti ? 'VALE İLE PİŞTİ! (+20)' : 'PİŞTİ! (+10)'}
                </div>
              )}
              <div className="text-xs text-[#efe3ce]">
                <strong className="text-[#f3dc8a]">{pisti.lastCapture.playerName}</strong>{' '}
                yerdeki <strong>{pisti.lastCapture.cardsCaptured}</strong> kartı topladı.
              </div>
              <div className="text-[11px] text-[#c7b89e]">
                Masa boş — sıradaki oyuncu yeni kart bırakabilir.
              </div>
            </motion.div>
          ) : (
            <motion.div
              key={`pile-${pisti.centerPileCount}-${topCard?.id ?? 'empty'}`}
              initial={{ opacity: 0.8, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="relative flex items-center justify-center">
                {pisti.centerPileCount > 1 && (
                  <div className="relative mr-[-42px] -rotate-6 opacity-90 sm:mr-[-50px]">
                    <PlayingCard faceDown size="md" />
                  </div>
                )}
                {topCard ? (
                  <motion.div
                    initial={{ y: -24, rotate: -6, opacity: 0 }}
                    animate={{ y: 0, rotate: 0, opacity: 1 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 26 }}
                  >
                    <PlayingCard
                      card={topCard}
                      size="lg"
                      highlight={pisti.centerPileCount === 1 ? 'target' : 'none'}
                    />
                  </motion.div>
                ) : (
                  <div className="flex h-36 w-24 items-center justify-center rounded-xl border border-dashed border-[#d4af37]/40 bg-black/30 text-center text-[11px] text-[#b9aa92]">
                    Masa Boş
                  </div>
                )}
              </div>

              <div className="rounded-full border border-[#d4af37]/35 bg-black/60 px-4 py-1 text-xs text-[#dfd2bc]">
                Ortadaki kart sayısı:{' '}
                <strong className="text-[#f3dc8a]">{pisti.centerPileCount}</strong>
                {pisti.centerPileCount === 1 && topCard && (
                  <span className="ml-2 font-semibold text-emerald-300">
                    (Pişti fırsatı!)
                  </span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Oyuncu Eli */}
      <div className="casino-panel mx-auto flex w-full max-w-3xl flex-col items-center gap-2 rounded-2xl p-3 sm:p-4">
        <div className="flex w-full items-center justify-between text-[11px]">
          <span className="font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            Elin ({pisti.myHand.length} Kart)
          </span>
          <span
            className={`font-semibold ${
              isMyTurn ? 'text-[#f3dc8a]' : 'text-[#9e907b]'
            }`}
          >
            {isMyTurn
              ? 'Sıra sende — bir kart seçerek oyna'
              : 'Diğer oyuncunun hamlesi bekleniyor…'}
          </span>
        </div>

        <div className="flex items-end justify-center gap-2 pt-2 sm:gap-3.5">
          {pisti.myHand.map((card) => {
            const canCapture =
              !!topCard && (card.rank === topCard.rank || card.rank === 'J');
            return (
              <PlayingCard
                key={card.id}
                card={card}
                size="md"
                disabled={!isMyTurn}
                highlight={isMyTurn && canCapture ? 'valid' : 'none'}
                onClick={() => {
                  if (!isMyTurn) return;
                  audio.cardPlace();
                  onPlayCard(card.id);
                }}
                className="sm:w-20 sm:h-28"
              />
            );
          })}
          {pisti.myHand.length === 0 && (
            <div className="py-6 text-xs text-[#a5967e]">Elindeki kartlar bitti.</div>
          )}
        </div>
      </div>
    </div>
  );
};
