import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  BlackjackAction,
  BlackjackHandOutcome,
  GamePublicState,
} from '@velvet-vice/shared';
import { Coins, Hand, Plus, RotateCcw, SplitSquareHorizontal, Zap } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onPlaceBet: (amount: number) => void;
  onAction: (action: BlackjackAction) => void;
  onNextRound: () => void;
}

const CHIP_PRESETS = [10, 25, 50, 100, 250, 1000];

const OUTCOME_LABELS: Record<BlackjackHandOutcome, { text: string; cls: string }> = {
  pending: { text: '', cls: '' },
  blackjack: { text: 'BLACKJACK! (3:2)', cls: 'bg-[#d4af37]/25 text-[#fff3c4] border-[#f3dc8a]' },
  win: { text: 'KAZANDI', cls: 'bg-emerald-900/70 text-emerald-200 border-emerald-400/60' },
  push: { text: 'BERABERE (PUSH)', cls: 'bg-amber-900/60 text-amber-200 border-amber-400/50' },
  lose: { text: 'KAYBETTİ', cls: 'bg-red-950/75 text-red-200 border-red-500/50' },
  bust: { text: 'BUST (21+)', cls: 'bg-red-950/85 text-red-300 border-red-500/60' },
};

export const BlackjackTable: React.FC<Props> = ({
  state,
  myPlayerId,
  onPlaceBet,
  onAction,
  onNextRound,
}) => {
  const bj = state.blackjack;
  const mePlayer = state.players.find((p) => p.id === myPlayerId);
  const myBj = bj?.players[myPlayerId];
  const [betAmount, setBetAmount] = useState<number>(myBj?.bet || 25);

  if (!bj) return null;

  const isHost = !!mePlayer?.isHost;
  const effectiveBet = Math.max(bj.minBet, Math.min(betAmount, myBj?.chips ?? bj.minBet));

  return (
    <div className="flex h-full w-full flex-col justify-between gap-3">
      {/* Krupiye (Dealer) Alanı */}
      <div className="flex flex-col items-center gap-2 pt-1">
        <div className="flex items-center gap-2 rounded-full border border-[#d4af37]/45 bg-black/60 px-4 py-1 text-xs">
          <span className="font-display font-bold tracking-widest text-gold-gradient">
            KRUPİYE (DEALER)
          </span>
          {bj.dealerCards.length > 0 && (
            <span
              className={`rounded px-2 py-0.5 font-bold ${
                bj.dealerIsBust
                  ? 'bg-red-900/70 text-red-200'
                  : 'bg-[#d4af37]/20 text-[#fff3d6]'
              }`}
            >
              {bj.dealerHoleHidden ? `${bj.dealerValue}+?` : bj.dealerValue}
              {bj.dealerIsBust ? ' BUST' : ''}
            </span>
          )}
          <span className="hidden text-[10px] text-[#b9aa92] sm:inline">
            • Soft 17&apos;de Durur • Deste: {bj.shoeRemaining}
          </span>
        </div>

        <div className="flex min-h-[84px] items-center justify-center gap-2">
          {bj.dealerCards.map((card, i) => (
            <motion.div
              key={card.id}
              initial={{ y: -24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: i * 0.1 }}
            >
              <PlayingCard card={card} size="sm" />
            </motion.div>
          ))}
          {bj.dealerHoleHidden && bj.dealerCards.length === 1 && (
            <PlayingCard faceDown size="sm" />
          )}
          {bj.dealerCards.length === 0 && (
            <div className="font-serif-luxury text-base italic text-[#dfd2bc]/75">
              Bahisler tamamlandığında kartlar dağıtılır.
            </div>
          )}
        </div>
      </div>

      {/* Tüm Oyuncu Koltukları */}
      <div className="grid flex-1 grid-cols-1 items-center gap-2.5 px-1 sm:grid-cols-2 lg:grid-cols-4">
        {state.players.map((p) => {
          const bp = bj.players[p.id];
          if (!bp) return null;
          const isMe = p.id === myPlayerId;
          const isPlayerActive = bj.bjPhase === 'playing' && bj.activePlayerId === p.id;

          return (
            <div
              key={p.id}
              className={`flex flex-col items-center gap-2 rounded-2xl border p-2.5 transition ${
                isPlayerActive
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/45 shadow-[0_0_20px_rgba(243,220,138,0.28)]'
                  : isMe
                    ? 'border-[#d4af37]/50 bg-black/50'
                    : 'border-[#d4af37]/20 bg-black/35'
              }`}
            >
              <div className="flex w-full items-center justify-between text-xs">
                <span className="truncate font-display font-bold text-[#fff3de]">
                  {p.nickname} {isMe ? '(Sen)' : ''}
                </span>
                <span className="flex items-center gap-1 rounded-full bg-black/55 px-2 py-0.5 text-[11px] font-semibold text-[#f3dc8a]">
                  <Coins className="h-3 w-3" />
                  {bp.chips}
                </span>
              </div>

              {bp.isEliminated ? (
                <div className="py-4 text-center">
                  <span className="rounded-full border border-red-500/50 bg-red-950/75 px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-red-200">
                    ELENDİ (İzleyici)
                  </span>
                </div>
              ) : bj.bjPhase === 'betting' ? (
                <div className="py-4 text-center text-[11px]">
                  {bp.hasPlacedBet ? (
                    <span className="rounded-full border border-emerald-400/40 bg-emerald-900/50 px-3 py-1 font-semibold text-emerald-200">
                      Bahis: {bp.bet} fiş
                    </span>
                  ) : (
                    <span className="text-[#b9aa92]">Bahis bekleniyor…</span>
                  )}
                </div>
              ) : (
                <div className="flex flex-wrap items-center justify-center gap-2">
                  {bp.hands.map((hand, hIdx) => {
                    const isActiveHand = isPlayerActive && bj.activeHandIndex === hIdx;
                    const out = OUTCOME_LABELS[hand.outcome];
                    return (
                      <div
                        key={hand.id}
                        className={`flex flex-col items-center gap-1 rounded-xl border p-1.5 ${
                          isActiveHand
                            ? 'border-[#f3dc8a] bg-black/55'
                            : 'border-white/10 bg-black/30'
                        }`}
                      >
                        <div className="flex -space-x-4">
                          {hand.cards.map((c) => (
                            <PlayingCard key={c.id} card={c} size="xs" />
                          ))}
                        </div>
                        <div className="flex items-center gap-1.5 text-[10px]">
                          <span className="font-bold text-white">
                            {hand.value}
                            {hand.isSoft && !hand.isBust && hand.value <= 21 ? 's' : ''}
                          </span>
                          <span className="text-[#d4af37]">{hand.bet} fiş</span>
                        </div>
                        {hand.outcome !== 'pending' && (
                          <span
                            className={`rounded-full border px-2 py-0.5 text-[9px] font-bold ${out.cls}`}
                          >
                            {out.text}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {bj.bjPhase === 'round_over' && (
                <div
                  className={`text-[11px] font-bold ${
                    bp.roundNet > 0
                      ? 'text-emerald-300'
                      : bp.roundNet < 0
                        ? 'text-red-300'
                        : 'text-amber-200'
                  }`}
                >
                  Net: {bp.roundNet > 0 ? `+${bp.roundNet}` : bp.roundNet} fiş
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Alt Kontrol Paneli */}
      <div className="casino-panel mx-auto flex w-full max-w-4xl flex-col items-center justify-center gap-3 rounded-2xl p-3 sm:flex-row sm:justify-between sm:p-4">
        <div className="flex items-center gap-2 text-xs text-[#dfd2bc]">
          <Coins className="h-4 w-4 text-[#f3dc8a]" />
          <span>
            Bakiyen:{' '}
            <strong className="font-display text-base text-[#f3dc8a]">
              {myBj?.chips ?? 0}
            </strong>{' '}
            sanal fiş
          </span>
          <span className="hidden text-[10px] text-[#9e907b] sm:inline">
            • Gerçek para içermez • El #{bj.roundNumber}
          </span>
        </div>

        {myBj?.isEliminated ? (
          <div className="rounded-xl border border-red-500/45 bg-red-950/60 px-4 py-2 text-xs font-semibold text-red-200">
            Bakiyeniz tükendiği için elendiniz — masayı izleyici olarak takip edebilirsiniz.
          </div>
        ) : bj.bjPhase === 'betting' && myBj && !myBj.hasPlacedBet && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            {CHIP_PRESETS.map((val) => (
              <button
                key={val}
                type="button"
                disabled={val > myBj.chips}
                onClick={() => {
                  audio.chipClink();
                  setBetAmount(val);
                }}
                className={`h-9 min-w-[3rem] rounded-full border px-2.5 text-xs font-bold transition ${
                  effectiveBet === val
                    ? 'border-[#f3dc8a] bg-[#d4af37] text-[#1a1104]'
                    : 'border-[#d4af37]/40 bg-black/55 text-[#f3dc8a] hover:border-[#f3dc8a]'
                } disabled:opacity-35`}
              >
                {val}
              </button>
            ))}
            <button
              type="button"
              disabled={myBj.chips < bj.minBet}
              onClick={() => {
                audio.chipClink();
                onPlaceBet(effectiveBet);
              }}
              className="btn-gold rounded-xl px-5 py-2.5 text-xs font-bold uppercase tracking-widest disabled:opacity-40"
            >
              Bahis Koy ({effectiveBet})
            </button>
          </div>
        )}

        {bj.bjPhase === 'betting' && myBj?.hasPlacedBet && (
          <div className="text-xs font-semibold text-emerald-300">
            Bahsiniz alındı — diğer oyuncular bekleniyor…
          </div>
        )}

        {bj.bjPhase === 'playing' && (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={!bj.canHit}
              onClick={() => {
                audio.cardPlace();
                onAction('hit');
              }}
              className="btn-gold flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider disabled:opacity-35"
            >
              <Plus className="h-4 w-4" />
              Kart Çek (Hit)
            </button>
            <button
              type="button"
              disabled={!bj.canStand}
              onClick={() => {
                audio.click();
                onAction('stand');
              }}
              className="btn-crimson flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-white disabled:opacity-35"
            >
              <Hand className="h-4 w-4" />
              Dur (Stand)
            </button>
            <button
              type="button"
              disabled={!bj.canDouble}
              onClick={() => {
                audio.chipClink();
                onAction('double');
              }}
              className="btn-obsidian flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#f3dc8a] disabled:opacity-35"
            >
              <Zap className="h-4 w-4" />
              İkiye Katla
            </button>
            <button
              type="button"
              disabled={!bj.canSplit}
              onClick={() => {
                audio.chipClink();
                onAction('split');
              }}
              className="btn-obsidian flex items-center gap-1.5 rounded-xl px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-[#f3dc8a] disabled:opacity-35"
            >
              <SplitSquareHorizontal className="h-4 w-4" />
              Böl (Split)
            </button>
          </div>
        )}

        {bj.bjPhase === 'round_over' && (
          <div>
            {isHost ? (
              <button
                type="button"
                onClick={() => {
                  audio.cardShuffle();
                  onNextRound();
                }}
                className="btn-gold flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold uppercase tracking-widest"
              >
                <RotateCcw className="h-4 w-4" />
                Yeni El Dağıt
              </button>
            ) : (
              <span className="text-xs text-[#c7b89e]">
                Oda kurucusunun yeni eli başlatması bekleniyor…
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
