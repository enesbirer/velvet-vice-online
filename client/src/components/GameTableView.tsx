import React, { useEffect, useState } from 'react';
import { GamePublicState } from '@velvet-vice/shared';
import {
  Clock,
  LogOut,
  ScrollText,
  Settings,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { CharacterAvatar } from './CharacterAvatar';
import { DeckTable } from './DeckTable';
import { DiceTable } from './DiceTable';
import { DiceCupBadge } from './DiceView';

interface Props {
  state: GamePublicState;
  myPlayerId: string;
  muted: boolean;
  onToggleMute: () => void;
  onOpenSettings: () => void;
  onLeave: () => void;
  onDeckPlay: (cardIds: string[]) => void;
  onDeckChallenge: () => void;
  onDiceBid: (quantity: number, face: 1 | 2 | 3 | 4 | 5 | 6) => void;
  onDiceChallenge: () => void;
  error: string | null;
}

export const GameTableView: React.FC<Props> = ({
  state,
  myPlayerId,
  muted,
  onToggleMute,
  onOpenSettings,
  onLeave,
  onDeckPlay,
  onDeckChallenge,
  onDiceBid,
  onDiceChallenge,
  error,
}) => {
  const [secondsLeft, setSecondsLeft] = useState<number>(state.settings.turnTimerSeconds);
  const [showLog, setShowLog] = useState(false);

  useEffect(() => {
    if (!state.turnEndsAt || state.phase !== 'playing') {
      setSecondsLeft(0);
      return;
    }
    const tick = () => {
      const rem = Math.max(0, Math.ceil((state.turnEndsAt! - Date.now()) / 1000));
      setSecondsLeft(rem);
    };
    tick();
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [state.turnEndsAt, state.phase]);

  const opponents = state.players.filter((p) => p.id !== myPlayerId);
  const me = state.players.find((p) => p.id === myPlayerId);
  const activePlayer = state.players.find((p) => p.id === state.currentTurnPlayerId);
  const isMyTurn = state.phase === 'playing' && state.currentTurnPlayerId === myPlayerId;

  return (
    <div className="relative z-10 flex min-h-screen w-full flex-col px-2 py-2 sm:px-4 sm:py-3">
      {/* Top HUD */}
      <header className="mb-2 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="rounded-full border border-[#d4af37]/35 bg-black/60 px-3 py-1.5 text-xs">
            <span className="font-display font-bold tracking-wider text-gold-gradient">
              {state.settings.gameMode === 'deck' ? "LIAR'S DECK" : "LIAR'S DICE"}
            </span>
            <span className="mx-2 text-[#d4af37]/40">|</span>
            <span className="text-[#cbbba0]">{state.roomCode}</span>
          </div>

          {state.phase === 'playing' && activePlayer && (
            <div
              className={`flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                isMyTurn
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/75 text-[#fff4d6] shadow-[0_0_16px_rgba(243,220,138,0.35)]'
                  : 'border-[#d4af37]/25 bg-black/55 text-[#d8cbb5]'
              }`}
            >
              <Clock className={`h-3.5 w-3.5 ${secondsLeft <= 6 ? 'text-red-400 animate-pulse' : 'text-[#f3dc8a]'}`} />
              <span className="hidden sm:inline">
                {isMyTurn ? 'Your Turn' : `${activePlayer.nickname}'s Turn`}
              </span>
              <span className="font-display font-bold">{secondsLeft}s</span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setShowLog((v) => !v)}
            className="btn-obsidian flex h-9 items-center gap-1.5 rounded-full px-3 text-xs text-[#f3dc8a]"
          >
            <ScrollText className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Log</span>
          </button>
          <button
            type="button"
            onClick={onToggleMute}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            {muted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-[#f3dc8a]"
          >
            <Settings className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onLeave}
            className="btn-obsidian flex h-9 w-9 items-center justify-center rounded-full text-red-300"
            title="Leave Table"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </header>

      {/* Opponents Row */}
      <div className="mb-2 flex flex-wrap items-center justify-center gap-2 sm:gap-4">
        {opponents.map((op) => {
          const isTurn = state.phase === 'playing' && state.currentTurnPlayerId === op.id;
          const itemCount =
            state.settings.gameMode === 'deck'
              ? state.deck?.handCounts[op.id] ?? 0
              : state.dice?.diceCounts[op.id] ?? 0;

          return (
            <div
              key={op.id}
              className={`flex items-center gap-2.5 rounded-2xl border px-3 py-2 transition ${
                isTurn
                  ? 'border-[#f3dc8a] bg-[#5e0d1e]/45 shadow-[0_0_20px_rgba(243,220,138,0.28)]'
                  : 'border-[#d4af37]/25 bg-black/55'
              } ${op.isEliminated ? 'opacity-50' : ''}`}
            >
              <CharacterAvatar
                characterId={op.characterId}
                expression={op.expression}
                size="sm"
                active={isTurn}
                eliminated={op.isEliminated}
              />
              <div>
                <div className="flex items-center gap-1.5">
                  <span className="font-display text-xs font-bold text-[#fff3de] sm:text-sm">
                    {op.nickname}
                  </span>
                  {!op.isConnected && <WifiOff className="h-3 w-3 text-red-400" />}
                </div>
                <div className="mt-1 flex items-center gap-2">
                  {/* Strike pips */}
                  <div className="flex items-center gap-1" title="Strikes">
                    {Array.from({ length: state.settings.strikesToEliminate }).map((_, idx) => (
                      <span
                        key={idx}
                        className={`h-2.5 w-2.5 rounded-full border ${
                          idx < op.strikes
                            ? 'border-red-300 bg-red-600 shadow-[0_0_6px_rgba(239,68,68,0.9)]'
                            : 'border-[#d4af37]/40 bg-black/60'
                        }`}
                      />
                    ))}
                  </div>

                  {state.settings.gameMode === 'deck' ? (
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[#e5d8c2]">
                      {itemCount} cards
                    </span>
                  ) : (
                    <DiceCupBadge count={itemCount} />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Oval Poker Table Centerpiece */}
      <div className="wood-rail relative mx-auto flex w-full max-w-6xl flex-1 flex-col rounded-[2.2rem] p-2 sm:rounded-[3.5rem] sm:p-3">
        <div className="felt-surface relative flex flex-1 flex-col justify-between overflow-hidden rounded-[1.8rem] p-3 sm:rounded-[3rem] sm:p-5">
          {/* Subtle gold felt border */}
          <div className="pointer-events-none absolute inset-3 rounded-[1.5rem] border border-[#d4af37]/20 sm:inset-5 sm:rounded-[2.6rem]" />

          {/* Self status pill in corner of table */}
          {me && (
            <div className="relative z-10 mb-1 flex items-center justify-between">
              <div className="flex items-center gap-2 rounded-full border border-[#d4af37]/30 bg-black/50 px-2.5 py-1">
                <CharacterAvatar
                  characterId={me.characterId}
                  expression={me.expression}
                  size="xs"
                  active={isMyTurn}
                  eliminated={me.isEliminated}
                />
                <span className="font-display text-xs font-bold text-[#fff3de]">
                  {me.nickname}
                </span>
                <div className="ml-1 flex items-center gap-1" title="Your Strikes">
                  {Array.from({ length: state.settings.strikesToEliminate }).map((_, idx) => (
                    <span
                      key={idx}
                      className={`h-2.5 w-2.5 rounded-full border ${
                        idx < me.strikes
                          ? 'border-red-300 bg-red-600 shadow-[0_0_6px_rgba(239,68,68,0.9)]'
                          : 'border-[#d4af37]/40 bg-black/60'
                      }`}
                    />
                  ))}
                </div>
              </div>

              {error && (
                <div className="rounded-lg border border-red-400/50 bg-red-950/85 px-3 py-1 text-xs text-red-100">
                  {error}
                </div>
              )}
            </div>
          )}

          {/* Mode Table */}
          <div className="relative z-10 flex flex-1 flex-col">
            {state.settings.gameMode === 'deck' ? (
              <DeckTable
                state={state}
                myPlayerId={myPlayerId}
                onPlayCards={onDeckPlay}
                onChallenge={onDeckChallenge}
              />
            ) : (
              <DiceTable
                state={state}
                myPlayerId={myPlayerId}
                onPlaceBid={onDiceBid}
                onChallenge={onDiceChallenge}
              />
            )}
          </div>
        </div>
      </div>

      {/* Match Log Drawer */}
      {showLog && (
        <div className="casino-panel fixed bottom-4 right-4 z-40 flex max-h-72 w-80 flex-col rounded-2xl p-3">
          <div className="mb-2 flex items-center justify-between border-b border-[#d4af37]/20 pb-2">
            <span className="font-display text-xs font-bold tracking-widest text-[#f3dc8a]">
              TABLE LOG
            </span>
            <button
              type="button"
              onClick={() => setShowLog(false)}
              className="text-[#cbbba0] hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="flex-1 space-y-1.5 overflow-y-auto text-[11px]">
            {state.log
              .slice()
              .reverse()
              .map((entry) => (
                <div
                  key={entry.id}
                  className={`rounded-lg px-2 py-1 ${
                    entry.tone === 'bluff' || entry.tone === 'elimination'
                      ? 'bg-red-950/55 text-red-200'
                      : entry.tone === 'truth' || entry.tone === 'victory'
                        ? 'bg-emerald-950/55 text-emerald-200'
                        : entry.tone === 'challenge'
                          ? 'bg-amber-950/55 text-amber-200'
                          : 'bg-white/5 text-[#d9ccb5]'
                  }`}
                >
                  {entry.text}
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  );
};
