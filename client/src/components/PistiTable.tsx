import React, { useEffect, useState } from 'react';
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
  const [pendingCardId, setPendingCardId] = useState<string | null>(null);
  const [showPistiFlash, setShowPistiFlash] = useState(false);

  // Sunucu yeni tur/hamle gönderdiğinde animasyon kilidini aç
  useEffect(() => {
    setPendingCardId(null);
  }, [state.turnSequence]);

  // Pişti / Vale Pişti yapıldığında kısa ve zarif görsel geri bildirim
  useEffect(() => {
    const cap = pisti?.lastCapture;
    if (!cap || (!cap.isPisti && !cap.isJackPisti)) return;
    setShowPistiFlash(true);
    const t = window.setTimeout(() => setShowPistiFlash(false), 1800);
    return () => window.clearTimeout(t);
  }, [pisti?.lastCapture?.timestamp]);

  if (!pisti) return null;

  const isMyTurn =
    state.phase === 'playing' &&
    state.currentTurnPlayerId === myPlayerId &&
    pendingCardId === null;
  const topCard = pisti.centerTopCard;

  const handleCardPlay = (cardId: string) => {
    if (!isMyTurn) return;
    setPendingCardId(cardId);
    audio.cardPlace();
    onPlayCard(cardId);
  };

  return (
    <div className="relative flex h-full w-full flex-col justify-between gap-3">
      {/* Pişti anlık altın parlama çerçevesi (abartısız, kısa) */}
      <AnimatePresence>
        {showPistiFlash && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="pointer-events-none absolute inset-0 z-20 rounded-3xl ring-2 ring-[#f3dc8a]/70 shadow-[inset_0_0_50px_rgba(212,175,55,0.22)]"
          />
        )}
      </AnimatePresence>

      {/* Üst Skor & Deste Şeridi */}
      <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-3">
        {pisti.sides.map((side) => {
          const isMine = side.memberIds.includes(myPlayerId);
          return (
            <motion.div
              key={side.id}
              layout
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
                ({side.capturedCount} kart
                {side.pistiCount + side.jackPistiCount > 0
                  ? ` · ${side.pistiCount + side.jackPistiCount} Pişti`
                  : ''}
                )
              </span>
            </motion.div>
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
              initial={{ opacity: 0, scale: 0.88, y: 12 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.92, y: -14 }}
              transition={{ type: 'spring', stiffness: 320, damping: 24 }}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border px-6 py-4 text-center shadow-2xl ${
                pisti.lastCapture.isJackPisti || pisti.lastCapture.isPisti
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/85 shadow-[0_0_32px_rgba(243,220,138,0.4)]'
                  : 'border-[#d4af37]/40 bg-black/65'
              }`}
            >
              {(pisti.lastCapture.isPisti || pisti.lastCapture.isJackPisti) && (
                <motion.div
                  initial={{ scale: 0.8 }}
                  animate={{ scale: [0.95, 1.08, 1] }}
                  transition={{ duration: 0.45 }}
                  className="flex items-center gap-1.5 font-display text-lg font-black tracking-widest text-gold-gradient"
                >
                  <Sparkles className="h-5 w-5 text-[#f3dc8a]" />
                  {pisti.lastCapture.isJackPisti ? 'VALE İLE PİŞTİ! (+20)' : 'PİŞTİ! (+10)'}
                </motion.div>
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
              key={`pile-${pisti.roundNumber}-${pisti.centerPileCount}`}
              initial={{ opacity: 0.85, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.86, y: -18 }}
              transition={{ duration: 0.22 }}
              className="flex flex-col items-center gap-2.5"
            >
              <div className="relative flex items-center justify-center">
                {pisti.centerPileCount > 1 && (
                  <motion.div
                    initial={{ opacity: 0, x: -16 }}
                    animate={{ opacity: 0.92, x: 0 }}
                    className="relative mr-[-44px] -rotate-6 sm:mr-[-52px]"
                  >
                    <PlayingCard faceDown size="md" />
                  </motion.div>
                )}
                {topCard ? (
                  <motion.div
                    key={topCard.id}
                    initial={{ y: -36, rotate: -10, scale: 0.9, opacity: 0 }}
                    animate={{ y: 0, rotate: 0, scale: 1, opacity: 1 }}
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
                  <span className="ml-2 font-semibold text-emerald-300">(Pişti fırsatı!)</span>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Önceki el puan özeti (varsa kısa rozet) */}
        {pisti.roundNumber > 1 && (
          <div className="flex flex-wrap items-center justify-center gap-2 text-[10px] text-[#c7b89e]">
            {pisti.sides
              .filter((s) => s.lastRoundScore)
              .map((s) => (
                <span
                  key={`prev-${s.id}`}
                  className="rounded-full border border-[#d4af37]/20 bg-black/45 px-2.5 py-0.5"
                >
                  Son el ({s.label}):{' '}
                  <strong className="text-[#f3dc8a]">+{s.lastRoundScore!.roundTotal}</strong>
                </span>
              ))}
          </div>
        )}
      </div>

      {/* Oyuncu Eli (yumuşak dağıtım animasyonu + çift tıklama koruması) */}
      <div className="casino-panel mx-auto flex w-full max-w-3xl flex-col items-center gap-2 rounded-2xl p-3 sm:p-4">
        <div className="flex w-full items-center justify-between text-[11px]">
          <span className="font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            Elin ({pisti.myHand.length} Kart)
          </span>
          <span className={`font-semibold ${isMyTurn ? 'text-[#f3dc8a]' : 'text-[#9e907b]'}`}>
            {pendingCardId
              ? 'Kart oynanıyor…'
              : isMyTurn
                ? 'Sıra sende — bir kart seçerek oyna'
                : 'Diğer oyuncunun hamlesi bekleniyor…'}
          </span>
        </div>

        <div className="flex items-end justify-center gap-2 pt-2 sm:gap-3.5">
          <AnimatePresence>
            {pisti.myHand.map((card, i) => {
              const canCapture =
                !!topCard && (card.rank === topCard.rank || card.rank === 'J');
              const isFlying = pendingCardId === card.id;
              return (
                <motion.div
                  key={card.id}
                  layout
                  initial={{ y: 24, opacity: 0, rotate: (i - 1.5) * 4 }}
                  animate={
                    isFlying
                      ? { y: -80, scale: 0.9, opacity: 0 }
                      : { y: 0, scale: 1, opacity: 1, rotate: 0 }
                  }
                  exit={{ y: -70, scale: 0.85, opacity: 0 }}
                  transition={{ duration: 0.24, delay: isFlying ? 0 : i * 0.04 }}
                >
                  <PlayingCard
                    card={card}
                    size="md"
                    disabled={!isMyTurn}
                    highlight={isMyTurn && canCapture ? 'valid' : 'none'}
                    onClick={() => handleCardPlay(card.id)}
                    className="sm:w-20 sm:h-28"
                  />
                </motion.div>
              );
            })}
          </AnimatePresence>
          {pisti.myHand.length === 0 && (
            <div className="py-6 text-xs text-[#a5967e]">Elindeki kartlar bitti.</div>
          )}
        </div>
      </div>
    </div>
  );
};
