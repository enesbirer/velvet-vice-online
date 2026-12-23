import React, { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  GamePublicState,
  formatBidLabel,
  isValidHigherBid,
} from '@velvet-vice/shared';
import { AlertTriangle, CheckCircle2, Dices, Minus, Plus, Skull } from 'lucide-react';
import { DieFace } from './DiceView';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlaceBid: (quantity: number, face: 1 | 2 | 3 | 4 | 5 | 6) => void;
  onChallenge: () => void;
}

export const DiceTable: React.FC<Props> = ({
  state,
  myPlayerId,
  onPlaceBid,
  onChallenge,
}) => {
  const dice = state.dice;
  const [quantity, setQuantity] = useState(1);
  const [face, setFace] = useState<1 | 2 | 3 | 4 | 5 | 6>(2);

  const isMyTurn = state.phase === 'playing' && state.currentTurnPlayerId === myPlayerId;
  const canChallenge =
    isMyTurn && !!dice?.currentBid && dice.currentBid.playerId !== myPlayerId;

  // Keep bid stepper defaulted to the lowest valid raise
  useEffect(() => {
    if (!dice) return;
    if (!dice.currentBid) {
      setQuantity(1);
      setFace(2);
      return;
    }
    const { quantity: cq, face: cf } = dice.currentBid;
    if (cf < 6) {
      setQuantity(cq);
      setFace((cf + 1) as 1 | 2 | 3 | 4 | 5 | 6);
    } else {
      setQuantity(Math.min(dice.totalDiceInPlay, cq + 1));
      setFace(1);
    }
  }, [dice?.currentBid?.quantity, dice?.currentBid?.face, dice?.totalDiceInPlay]);

  if (!dice) return null;

  const isBidValid = isValidHigherBid(
    dice.currentBid,
    { quantity, face },
    dice.totalDiceInPlay,
  );
  const isRevealing = state.phase === 'revealing' && dice.lastChallenge;

  return (
    <div className="flex h-full w-full flex-col justify-between gap-3">
      {/* Center Felt Area */}
      <div className="relative flex flex-1 flex-col items-center justify-center px-2 py-2">
        <div className="mb-3 flex flex-wrap items-center justify-center gap-2.5">
          <div className="flex items-center gap-2 rounded-full border border-[#d4af37]/45 bg-black/60 px-4 py-1.5 text-xs">
            <Dices className="h-4 w-4 text-[#f3dc8a]" />
            <span className="text-[#cbbba0]">Tur #{dice.roundNumber}</span>
            <span className="text-[#d4af37]">•</span>
            <span className="font-semibold text-white">Masada {dice.totalDiceInPlay} Zar</span>
          </div>
          <div className="rounded-full border border-[#f3dc8a]/35 bg-[#3a121b]/60 px-3 py-1.5 text-[11px] font-semibold text-[#f3dc8a]">
            ★ Birler (1) Jokerdir
          </div>
        </div>

        <AnimatePresence mode="wait">
          {isRevealing && dice.lastChallenge ? (
            <motion.div
              key={`dice-reveal-${dice.lastChallenge.timestamp}`}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.92 }}
              className="flex max-h-[42vh] w-full max-w-2xl flex-col items-center gap-3 overflow-y-auto rounded-2xl border border-[#f3dc8a]/60 bg-black/80 px-5 py-4 shadow-2xl"
            >
              <div
                className={`flex items-center gap-2 font-display text-lg font-black tracking-widest ${
                  dice.lastChallenge.wasValid ? 'text-emerald-400' : 'text-red-400'
                }`}
              >
                {dice.lastChallenge.wasValid ? (
                  <>
                    <CheckCircle2 className="h-5 w-5" />
                    TEKLİF TUTTU! ({dice.lastChallenge.actualCount} adet)
                  </>
                ) : (
                  <>
                    <Skull className="h-5 w-5" />
                    AŞIRI TEKLİF! (Yalnızca {dice.lastChallenge.actualCount} adet)
                  </>
                )}
              </div>

              <div className="grid w-full grid-cols-1 gap-2 sm:grid-cols-2">
                {Object.entries(dice.lastChallenge.revealedDice).map(([pid, vals]) => {
                  const p = state.players.find((pl) => pl.id === pid);
                  const targetFace = dice.lastChallenge!.bid.face;
                  return (
                    <div
                      key={pid}
                      className="flex flex-col items-center gap-1.5 rounded-xl border border-[#d4af37]/25 bg-black/50 p-2.5"
                    >
                      <div className="text-[11px] font-semibold text-[#f3dc8a]">
                        {p?.nickname ?? 'Player'}
                      </div>
                      <div className="flex items-center gap-1.5">
                        {vals.map((v, idx) => (
                          <DieFace
                            key={idx}
                            value={v}
                            size="xs"
                            highlight={
                              v === targetFace
                                ? 'match'
                                : targetFace !== 1 && v === 1
                                  ? 'wild'
                                  : 'none'
                            }
                          />
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="text-center text-xs text-[#e5d8c2]">
                Teklif:{' '}
                <strong className="text-[#f3dc8a]">
                  {formatBidLabel(dice.lastChallenge.bid.quantity, dice.lastChallenge.bid.face)}
                </strong>{' '}
                — <strong className="text-red-300">{dice.lastChallenge.penalizedPlayerName}</strong>{' '}
                1 ceza aldı!
              </div>
            </motion.div>
          ) : dice.currentBid ? (
            <motion.div
              key={`bid-${dice.currentBid.quantity}-${dice.currentBid.face}`}
              initial={{ opacity: 0, scale: 0.88 }}
              animate={{ opacity: 1, scale: 1 }}
              className="flex flex-col items-center gap-2 rounded-2xl border border-[#d4af37]/45 bg-black/65 px-7 py-5 text-center shadow-xl"
            >
              <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#cbbba0]">
                Güncel Teklif — <span className="text-[#f3dc8a]">{dice.currentBid.playerName}</span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-display text-4xl font-black text-gold-gradient">
                  {dice.currentBid.quantity}×
                </span>
                <DieFace value={dice.currentBid.face} size="lg" highlight="match" />
              </div>
            </motion.div>
          ) : (
            <div className="font-serif-luxury text-lg italic text-[#e3d6c0]/85">
              Turu başlatmak için ilk teklifi ver.
            </div>
          )}
        </AnimatePresence>
      </div>

      {/* Player Dice Cup & Bid Controls */}
      <div className="casino-panel mx-auto flex w-full max-w-4xl flex-col items-center gap-3 rounded-2xl p-3 sm:flex-row sm:justify-between sm:p-4">
        {/* My Dice */}
        <div className="flex flex-col items-center gap-1.5 sm:items-start">
          <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#cbbba0]">
            Gizli Zarların
          </div>
          <div className="flex items-center gap-2">
            {dice.myDice.map((v, i) => (
              <DieFace
                key={`${dice.roundNumber}-${i}`}
                value={v}
                size="md"
                rolling={state.phase === 'playing'}
                delay={i * 0.05}
              />
            ))}
          </div>
        </div>

        {/* Controls */}
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:items-center">
          {/* Quantity & Face Picker */}
          <div className="flex items-center justify-center gap-2 rounded-xl border border-[#d4af37]/30 bg-black/50 px-3 py-2">
            <button
              type="button"
              disabled={!isMyTurn || quantity <= 1}
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              className="btn-obsidian flex h-8 w-8 items-center justify-center rounded-lg text-[#f3dc8a] disabled:opacity-35"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <div className="min-w-[2.4rem] text-center font-display text-lg font-bold text-white">
              {quantity}×
            </div>
            <button
              type="button"
              disabled={!isMyTurn || quantity >= dice.totalDiceInPlay}
              onClick={() => setQuantity((q) => Math.min(dice.totalDiceInPlay, q + 1))}
              className="btn-obsidian flex h-8 w-8 items-center justify-center rounded-lg text-[#f3dc8a] disabled:opacity-35"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>

            <div className="mx-1 h-6 w-[1px] bg-[#d4af37]/25" />

            <div className="flex items-center gap-1">
              {([1, 2, 3, 4, 5, 6] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  disabled={!isMyTurn}
                  onClick={() => setFace(f)}
                  className={`flex h-8 w-8 items-center justify-center rounded-lg border text-xs font-bold transition ${
                    face === f
                      ? 'border-[#f3dc8a] bg-[#7d142a] text-white'
                      : 'border-[#d4af37]/20 bg-black/40 text-[#cbbba0]'
                  } disabled:opacity-40`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex gap-2">
            <button
              type="button"
              disabled={!isMyTurn || !isBidValid}
              onClick={() => {
                audio.chipClink();
                onPlaceBid(quantity, face);
              }}
              className="btn-gold flex-1 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest disabled:opacity-35"
            >
              Teklif {quantity}×{face}
            </button>

            <button
              type="button"
              disabled={!canChallenge}
              onClick={() => {
                audio.challenge();
                onChallenge();
              }}
              className="btn-crimson flex flex-1 items-center justify-center gap-1.5 rounded-xl px-5 py-3 text-xs font-bold uppercase tracking-widest text-white disabled:opacity-35"
            >
              <AlertTriangle className="h-4 w-4" />
              İtiraz Et!
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
