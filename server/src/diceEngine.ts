import {
  DiceBid,
  DiceChallengeResult,
  DicePublicState,
  isValidHigherBid,
} from '@velvet-vice/shared';
import { rollSecureDie } from './crypto';

export interface DiceState {
  roundNumber: number;
  diceByPlayer: Record<string, number[]>;
  currentBid: DiceBid | null;
  lastChallenge: DiceChallengeResult | null;
  isRolling: boolean;
}

export function rollPlayerDice(count = 5): number[] {
  const dice: number[] = [];
  for (let i = 0; i < count; i++) {
    dice.push(rollSecureDie());
  }
  dice.sort((a, b) => a - b);
  return dice;
}

export function createDiceState(activePlayerIds: string[]): DiceState {
  const diceByPlayer: Record<string, number[]> = {};
  for (const pid of activePlayerIds) {
    diceByPlayer[pid] = rollPlayerDice(5);
  }
  return {
    roundNumber: 1,
    diceByPlayer,
    currentBid: null,
    lastChallenge: null,
    isRolling: false,
  };
}

export function getTotalDiceInPlay(state: DiceState, activePlayerIds: string[]): number {
  let total = 0;
  for (const pid of activePlayerIds) {
    total += state.diceByPlayer[pid]?.length ?? 0;
  }
  return total;
}

export function placeDiceBid(
  state: DiceState,
  activePlayerIds: string[],
  playerId: string,
  playerName: string,
  quantity: number,
  face: 1 | 2 | 3 | 4 | 5 | 6,
): { ok: true; bid: DiceBid } | { ok: false; error: string } {
  const totalDice = getTotalDiceInPlay(state, activePlayerIds);
  if (!isValidHigherBid(state.currentBid, { quantity, face }, totalDice)) {
    return {
      ok: false,
      error: state.currentBid
        ? 'Your bid must raise the quantity or face value.'
        : 'Choose a valid quantity and face value (1–6).',
    };
  }

  const bid: DiceBid = {
    quantity,
    face,
    playerId,
    playerName,
  };
  state.currentBid = bid;
  return { ok: true, bid };
}

export function countMatchingDice(
  diceByPlayer: Record<string, number[]>,
  activePlayerIds: string[],
  face: 1 | 2 | 3 | 4 | 5 | 6,
): number {
  let total = 0;
  for (const pid of activePlayerIds) {
    const dice = diceByPlayer[pid] || [];
    for (const value of dice) {
      if (value === face || (face !== 1 && value === 1)) {
        total += 1;
      }
    }
  }
  return total;
}

export function resolveDiceChallenge(
  state: DiceState,
  activePlayerIds: string[],
  challengerId: string,
  challengerName: string,
): {
  result: DiceChallengeResult;
  wasValid: boolean;
  penalizedPlayerId: string;
  bidderId: string;
} {
  if (!state.currentBid) {
    throw new Error('Cannot challenge before a bid has been placed.');
  }

  const bid = state.currentBid;
  const actualCount = countMatchingDice(state.diceByPlayer, activePlayerIds, bid.face);
  const wasValid = actualCount >= bid.quantity;
  const penalizedPlayerId = wasValid ? challengerId : bid.playerId;
  const penalizedPlayerName = wasValid ? challengerName : bid.playerName;

  const revealedDice: Record<string, number[]> = {};
  for (const pid of activePlayerIds) {
    revealedDice[pid] = [...(state.diceByPlayer[pid] || [])];
  }

  const result: DiceChallengeResult = {
    challengerId,
    challengerName,
    bidderId: bid.playerId,
    bidderName: bid.playerName,
    bid: { ...bid },
    revealedDice,
    actualCount,
    wasValid,
    penalizedPlayerId,
    penalizedPlayerName,
    eliminatedPlayerId: null, // filled by RoomManager
    timestamp: Date.now(),
  };

  state.lastChallenge = result;
  state.currentBid = null;

  return {
    result,
    wasValid,
    penalizedPlayerId,
    bidderId: bid.playerId,
  };
}

export function startNextDiceRound(
  state: DiceState,
  activePlayerIds: string[],
  eliminatedPlayerId: string | null,
): void {
  if (eliminatedPlayerId && state.diceByPlayer[eliminatedPlayerId]) {
    delete state.diceByPlayer[eliminatedPlayerId];
  }

  for (const pid of activePlayerIds) {
    state.diceByPlayer[pid] = rollPlayerDice(5);
  }
  state.roundNumber += 1;
  state.currentBid = null;
}

/**
 * Produces a strictly sanitized public state for a single recipient.
 * NEVER leaks opponents' dice values before a reveal.
 */
export function toDicePublicState(
  state: DiceState,
  activePlayerIds: string[],
  recipientPlayerId: string,
): DicePublicState {
  const diceCounts: Record<string, number> = {};
  for (const pid of activePlayerIds) {
    diceCounts[pid] = state.diceByPlayer[pid]?.length ?? 0;
  }

  return {
    roundNumber: state.roundNumber,
    totalDiceInPlay: getTotalDiceInPlay(state, activePlayerIds),
    currentBid: state.currentBid ? { ...state.currentBid } : null,
    lastChallenge: state.lastChallenge,
    diceCounts,
    myDice: [...(state.diceByPlayer[recipientPlayerId] || [])],
    isRolling: state.isRolling,
  };
}
