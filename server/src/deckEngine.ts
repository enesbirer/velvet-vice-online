import {
  Card,
  CardRank,
  CardSuit,
  DeckChallengeResult,
  DeckPublicState,
  TargetRank,
} from '@velvet-vice/shared';
import { generateId, secureRandomInt, secureShuffle } from './crypto';

const TARGET_RANKS: TargetRank[] = ['K', 'Q', 'A'];
const OTHER_RANKS: CardRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J'];
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export interface InternalClaim {
  playerId: string;
  playerName: string;
  cards: Card[];
  declaredRank: TargetRank;
  turnNumber: number;
}

export interface DeckState {
  targetRank: TargetRank;
  cycleNumber: number;
  drawPile: Card[];
  discardPile: Card[];
  currentClaim: InternalClaim | null;
  hands: Record<string, Card[]>;
  lastChallenge: DeckChallengeResult | null;
  tablePileCount: number;
}

/**
 * Builds the custom 54-card Liar's Deck:
 * - 4 Kings, 4 Queens, 4 Aces
 * - 2 Jokers (wild)
 * - 40 bluff cards (4x each of 2,3,4,5,6,7,8,9,10,J)
 */
export function buildDeck(): Card[] {
  const deck: Card[] = [];

  for (const rank of TARGET_RANKS) {
    for (const suit of SUITS) {
      deck.push({ id: generateId('c'), rank, suit });
    }
  }

  for (let i = 0; i < 2; i++) {
    deck.push({ id: generateId('j'), rank: 'JOKER', suit: 'wild' });
  }

  for (const rank of OTHER_RANKS) {
    for (const suit of SUITS) {
      deck.push({ id: generateId('c'), rank, suit });
    }
  }

  return secureShuffle(deck);
}

export function pickRandomTargetRank(): TargetRank {
  return TARGET_RANKS[secureRandomInt(TARGET_RANKS.length)];
}

export function createDeckState(activePlayerIds: string[]): DeckState {
  const drawPile = buildDeck();
  const hands: Record<string, Card[]> = {};

  for (const pid of activePlayerIds) {
    hands[pid] = [];
  }

  // Deal 5 cards to each active player
  for (let i = 0; i < 5; i++) {
    for (const pid of activePlayerIds) {
      const card = drawPile.pop();
      if (card) hands[pid].push(card);
    }
  }

  return {
    targetRank: pickRandomTargetRank(),
    cycleNumber: 1,
    drawPile,
    discardPile: [],
    currentClaim: null,
    hands,
    lastChallenge: null,
    tablePileCount: 0,
  };
}

/**
 * Refills draw pile from discard pile if needed.
 * IMPORTANT: currentClaim cards are never in discardPile, so they are never recycled prematurely.
 */
export function ensureDrawCards(state: DeckState, needed: number): void {
  if (state.drawPile.length >= needed) return;
  if (state.discardPile.length === 0) return;

  const recycled = secureShuffle(state.discardPile);
  state.discardPile = [];
  // Append recycled cards to bottom of draw pile
  state.drawPile = [...recycled, ...state.drawPile];
}

export function refillHand(state: DeckState, playerId: string, targetSize = 5): void {
  const hand = state.hands[playerId];
  if (!hand) return;
  const deficit = targetSize - hand.length;
  if (deficit <= 0) return;

  ensureDrawCards(state, deficit);
  for (let i = 0; i < deficit; i++) {
    const card = state.drawPile.pop();
    if (!card) break;
    hand.push(card);
  }
}

export function isCardMatchingTarget(card: Card, targetRank: TargetRank): boolean {
  return card.rank === targetRank || card.rank === 'JOKER';
}

export function playCards(
  state: DeckState,
  playerId: string,
  playerName: string,
  cardIds: string[],
  turnNumber: number,
): { ok: true; count: number } | { ok: false; error: string } {
  const hand = state.hands[playerId];
  if (!hand || hand.length === 0) {
    return { ok: false, error: 'You have no cards to play.' };
  }

  const uniqueIds = Array.from(new Set(cardIds));
  if (uniqueIds.length < 1 || uniqueIds.length > 3) {
    return { ok: false, error: 'Select between 1 and 3 cards to play.' };
  }

  const playedCards: Card[] = [];
  for (const id of uniqueIds) {
    const found = hand.find((c) => c.id === id);
    if (!found) {
      return { ok: false, error: 'One or more selected cards are not in your hand.' };
    }
    playedCards.push(found);
  }

  // Previous claim is now accepted and moves to discard pile
  if (state.currentClaim) {
    state.discardPile.push(...state.currentClaim.cards);
  }

  // Remove played cards from hand
  state.hands[playerId] = hand.filter((c) => !uniqueIds.includes(c.id));

  // Set new challengeable claim
  state.currentClaim = {
    playerId,
    playerName,
    cards: playedCards,
    declaredRank: state.targetRank,
    turnNumber,
  };
  state.tablePileCount += playedCards.length;

  // Refill player's hand up to 5 when possible
  refillHand(state, playerId, 5);

  return { ok: true, count: playedCards.length };
}

export function resolveDeckChallenge(
  state: DeckState,
  challengerId: string,
  challengerName: string,
): {
  result: DeckChallengeResult;
  wasBluff: boolean;
  penalizedPlayerId: string;
  accusedPlayerId: string;
} {
  if (!state.currentClaim) {
    throw new Error('Cannot challenge when there is no active claim.');
  }

  const claim = state.currentClaim;
  const cardValidity = claim.cards.map((c) => isCardMatchingTarget(c, state.targetRank));
  const wasBluff = cardValidity.some((v) => !v);
  const penalizedPlayerId = wasBluff ? claim.playerId : challengerId;
  const penalizedPlayerName = wasBluff ? claim.playerName : challengerName;

  const result: DeckChallengeResult = {
    challengerId,
    challengerName,
    accusedId: claim.playerId,
    accusedName: claim.playerName,
    targetRank: state.targetRank,
    revealedCards: claim.cards.map((c) => ({ ...c })),
    cardValidity,
    wasBluff,
    penalizedPlayerId,
    penalizedPlayerName,
    eliminatedPlayerId: null, // filled by RoomManager
    timestamp: Date.now(),
  };

  // Collect resolved challenge cards into discard pile
  state.discardPile.push(...claim.cards);
  state.currentClaim = null;
  state.lastChallenge = result;
  state.tablePileCount = 0;

  return {
    result,
    wasBluff,
    penalizedPlayerId,
    accusedPlayerId: claim.playerId,
  };
}

/**
 * Starts a fresh challenge cycle after a reveal resolves.
 * Discards eliminated players' cards, refills active players' hands, picks a new target rank.
 */
export function startNextDeckCycle(
  state: DeckState,
  activePlayerIds: string[],
  eliminatedPlayerId: string | null,
): void {
  if (eliminatedPlayerId && state.hands[eliminatedPlayerId]) {
    state.discardPile.push(...state.hands[eliminatedPlayerId]);
    delete state.hands[eliminatedPlayerId];
  }

  for (const pid of activePlayerIds) {
    refillHand(state, pid, 5);
  }

  state.targetRank = pickRandomTargetRank();
  state.cycleNumber += 1;
  state.currentClaim = null;
  state.tablePileCount = 0;
}

/**
 * Produces a strictly sanitized public state for a single recipient.
 * NEVER leaks other players' hands or the hidden currentClaim card values.
 */
export function toDeckPublicState(state: DeckState, recipientPlayerId: string): DeckPublicState {
  const handCounts: Record<string, number> = {};
  for (const [pid, cards] of Object.entries(state.hands)) {
    handCounts[pid] = cards.length;
  }

  return {
    targetRank: state.targetRank,
    cycleNumber: state.cycleNumber,
    drawPileCount: state.drawPile.length,
    discardPileCount: state.discardPile.length,
    tablePileCount: state.tablePileCount,
    currentClaim: state.currentClaim
      ? {
          playerId: state.currentClaim.playerId,
          playerName: state.currentClaim.playerName,
          count: state.currentClaim.cards.length,
          declaredRank: state.currentClaim.declaredRank,
          turnNumber: state.currentClaim.turnNumber,
        }
      : null,
    lastChallenge: state.lastChallenge,
    handCounts,
    myHand: (state.hands[recipientPlayerId] || []).map((c) => ({ ...c })),
  };
}
