import React, { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { GamePublicState, PokerAction } from '@velvet-vice/shared';
import { Coins, RotateCcw, Sparkles } from 'lucide-react';
import { PlayingCard } from './PlayingCard';
import { CharacterAvatar } from './CharacterAvatar';
import { audio } from '../lib/audio';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  onAction: (action: PokerAction, amount?: number) => void;
  onNextHand: () => void;
}

const STREET_LABELS = {
  preflop: 'PRE-FLOP',
  flop: 'FLOP',
  turn: 'TURN',
  river: 'RIVER',
  showdown: 'SHOWDOWN',
};

export const PokerTable: React.FC<Props> = ({ state, myPlayerId, onAction, onNextHand }) => {
  const pk = state.poker;
  const [raiseAmount, setRaiseAmount] = useState(0);

  useEffect(() => {
    if (!pk) return;
    setRaiseAmount(pk.minBetTo || pk.bigBlind);
  }, [pk?.minBetTo, pk?.street, pk?.activePlayerId]);

  if (!pk) return null;

  const me = state.players.find((p) => p.id === myPlayerId);
  const myPk = pk.players[myPlayerId];
  const isHost = !!me?.isHost;

  const act = (action: PokerAction, amount?: number) => {
    if (action === 'bet' || action === 'raise' || action === 'all_in' || action === 'call') {
      audio.chipClink();
    } else {
      audio.cardPlace();
    }
    onAction(action, amount);
  };

  return (
    <div className="flex h-full w-full flex-col justify-between gap-2.5">
      {/* Üst Pot & Tur Bilgisi */}
      <div className="flex flex-wrap items-center justify-center gap-2">
        <div className="flex items-center gap-2 rounded-full border border-[#f3dc8a]/50 bg-black/65 px-4 py-1 text-xs">
          <span className="font-display font-bold tracking-widest text-gold-gradient">
            {STREET_LABELS[pk.street]}
          </span>
          <span className="text-[#d4af37]/40">•</span>
          <span className="flex items-center gap-1 font-bold text-white">
            <Coins className="h-3.5 w-3.5 text-[#f3dc8a]" />
            Pot: {pk.pot}
          </span>
          <span className="hidden text-[10px] text-[#b9aa92] sm:inline">
            • Blind: {pk.smallBlind}/{pk.bigBlind} • El #{pk.handNumber}
          </span>
        </div>

        {pk.sidePots.length > 1 && (
          <div className="flex items-center gap-1.5 rounded-full border border-[#d4af37]/30 bg-black/50 px-3 py-1 text-[10px] text-[#e5d8c2]">
            {pk.sidePots.map((sp, i) => (
              <span key={i}>
                {i === 0 ? 'Ana' : `Yan ${i}`}: <strong className="text-[#f3dc8a]">{sp.amount}</strong>
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Ortak Kartlar (Community Cards) */}
      <div className="flex flex-col items-center gap-2 py-2">
        <div className="flex items-center justify-center gap-1.5 sm:gap-2.5">
          {Array.from({ length: 5 }).map((_, i) => {
            const card = pk.communityCards[i];
            if (!card) {
              return (
                <div
                  key={`slot-${i}`}
                  className="flex h-20 w-14 items-center justify-center rounded-lg border border-dashed border-[#d4af37]/25 bg-black/25 sm:h-28 sm:w-20"
                />
              );
            }
            return (
              <motion.div
                key={card.id}
                initial={{ rotateY: 90, opacity: 0, y: -12 }}
                animate={{ rotateY: 0, opacity: 1, y: 0 }}
                transition={{ delay: i * 0.06, duration: 0.28 }}
              >
                <PlayingCard card={card} size="sm" className="sm:h-28 sm:w-20" />
              </motion.div>
            );
          })}
        </div>

        {pk.winnerSummary && (
          <div className="flex items-center gap-1.5 rounded-full border border-[#f3dc8a]/60 bg-[#5e0d1e]/85 px-4 py-1 text-xs font-semibold text-[#fff4d6] shadow-lg">
            <Sparkles className="h-3.5 w-3.5 text-[#f3dc8a]" />
            {pk.winnerSummary}
          </div>
        )}
      </div>

      {/* Oyuncular */}
      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        {state.players.map((p) => {
          const pp = pk.players[p.id];
          if (!pp) return null;
          const isTurn = pk.street !== 'showdown' && pk.activePlayerId === p.id;
          const isMe = p.id === myPlayerId;
          return (
            <div
              key={p.id}
              className={`flex flex-col items-center gap-1.5 rounded-2xl border p-2 transition ${
                isTurn
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/45 shadow-[0_0_18px_rgba(243,220,138,0.3)]'
                  : isMe
                    ? 'border-[#d4af37]/50 bg-black/50'
                    : 'border-[#d4af37]/20 bg-black/35'
              } ${pp.folded || pp.isEliminated ? 'opacity-55' : ''}`}
            >
              <div className="flex w-full items-center justify-between gap-1 text-[11px]">
                <div className="flex min-w-0 items-center gap-1.5">
                  <CharacterAvatar characterId={p.characterId} expression={p.expression} size="xs" active={isTurn} />
                  <div className="min-w-0">
                    <div className="truncate font-display font-bold text-[#fff3de]">
                      {p.nickname}
                    </div>
                    <div className="flex items-center gap-1 text-[10px] text-[#f3dc8a]">
                      <Coins className="h-2.5 w-2.5" />
                      {pp.chips}
                      {pp.isDealer && <span className="rounded bg-[#d4af37] px-1 text-[9px] font-bold text-black">D</span>}
                      {pp.isSmallBlind && <span className="rounded bg-white/15 px-1 text-[9px]">SB</span>}
                      {pp.isBigBlind && <span className="rounded bg-white/15 px-1 text-[9px]">BB</span>}
                    </div>
                  </div>
                </div>
                {pp.streetBet > 0 && (
                  <span className="rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-bold text-emerald-300">
                    {pp.streetBet}
                  </span>
                )}
              </div>

              <div className="flex items-center justify-center gap-1">
                {pp.holeCards.length > 0
                  ? pp.holeCards.map((c) => <PlayingCard key={c.id} card={c} size="xs" />)
                  : !pp.isEliminated && !pp.folded
                    ? [0, 1].map((idx) => <PlayingCard key={idx} faceDown size="xs" />)
                    : null}
              </div>

              <div className="min-h-[14px] text-center text-[10px] text-[#dfd2bc]">
                {pp.isEliminated ? (
                  <span className="font-bold text-red-300">ELENDİ</span>
                ) : pp.evaluatedHand ? (
                  <span className="font-bold text-[#f3dc8a]">{pp.evaluatedHand.label}</span>
                ) : (
                  pp.lastActionLabel || (pp.allIn ? 'All-in' : '')
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Alt Kontrol Paneli */}
      <div className="casino-panel mx-auto flex w-full max-w-4xl flex-col items-center justify-between gap-2.5 rounded-2xl p-3 sm:flex-row sm:p-4">
        <div className="flex items-center gap-2 text-xs text-[#dfd2bc]">
          <Coins className="h-4 w-4 text-[#f3dc8a]" />
          <span>
            Bakiyen:{' '}
            <strong className="font-display text-base text-[#f3dc8a]">{myPk?.chips ?? 0}</strong>{' '}
            fiş
          </span>
        </div>

        {pk.street === 'showdown' ? (
          isHost ? (
            <button
              type="button"
              onClick={() => {
                audio.cardShuffle();
                onNextHand();
              }}
              className="btn-gold flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-bold uppercase tracking-widest"
            >
              <RotateCcw className="h-4 w-4" />
              Yeni El Dağıt
            </button>
          ) : (
            <span className="text-xs text-[#c7b89e]">Oda kurucusunun yeni eli başlatması bekleniyor…</span>
          )
        ) : (
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              disabled={!pk.canFold}
              onClick={() => act('fold')}
              className="btn-obsidian rounded-xl px-3.5 py-2 text-xs font-bold uppercase text-red-300 disabled:opacity-35"
            >
              Fold
            </button>
            <button
              type="button"
              disabled={!pk.canCheck}
              onClick={() => act('check')}
              className="btn-obsidian rounded-xl px-3.5 py-2 text-xs font-bold uppercase text-[#fff3de] disabled:opacity-35"
            >
              Check
            </button>
            <button
              type="button"
              disabled={!pk.canCall}
              onClick={() => act('call')}
              className="btn-gold rounded-xl px-3.5 py-2 text-xs font-bold uppercase disabled:opacity-35"
            >
              Call {pk.callAmount > 0 ? `(${pk.callAmount})` : ''}
            </button>

            {(pk.canBet || pk.canRaise) && (
              <div className="flex items-center gap-1.5 rounded-xl border border-[#d4af37]/30 bg-black/50 px-2 py-1">
                <input
                  type="range"
                  min={pk.minBetTo}
                  max={pk.maxBetTo}
                  step={pk.smallBlind}
                  value={Math.max(pk.minBetTo, Math.min(raiseAmount, pk.maxBetTo))}
                  onChange={(e) => setRaiseAmount(Number(e.target.value))}
                  className="w-20 accent-[#d4af37] sm:w-28"
                />
                <button
                  type="button"
                  onClick={() => act(pk.canBet ? 'bet' : 'raise', raiseAmount)}
                  className="btn-crimson rounded-lg px-3 py-1.5 text-[11px] font-bold uppercase text-white"
                >
                  {pk.canBet ? 'Bet' : 'Raise'} {raiseAmount}
                </button>
              </div>
            )}

            <button
              type="button"
              disabled={!pk.canAllIn}
              onClick={() => act('all_in')}
              className="btn-crimson rounded-xl px-3.5 py-2 text-xs font-bold uppercase text-[#fff3c4] disabled:opacity-35"
            >
              All-in
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
