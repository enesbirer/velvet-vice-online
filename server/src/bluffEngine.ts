import {
  BluffChallengeResult,
  BluffPublicState,
  BluffRank,
  Card,
  CardSuit,
} from '@velvet-vice/shared';
import { generateId, secureShuffle } from './crypto';

export const BLUFF_RANK_CYCLE: BluffRank[] = [
  'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K',
];

const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export interface BluffInternalClaim {
  playerId: string;
  playerName: string;
  cards: Card[];
  declaredRank: BluffRank;
  turnNumber: number;
}

export interface BluffState {
  rankIndex: number;
  pile: Card[];
  currentClaim: BluffInternalClaim | null;
  hands: Record<string, Card[]>;
  playerOrder: string[];
  lastChallenge: BluffChallengeResult | null;
  winnerId: string | null;
}

/**
 * Standart 52 kartlık deste (Joker yok).
 */
export function buildBluffDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of BLUFF_RANK_CYCLE) {
      deck.push({ id: generateId('bf'), rank, suit });
    }
  }
  return secureShuffle(deck);
}

export function createBluffState(playerIds: string[]): BluffState {
  const deck = buildBluffDeck();
  const hands: Record<string, Card[]> = {};
  for (const pid of playerIds) {
    hands[pid] = [];
  }

  // 52 kartı oyunculara mümkün olduğunca eşit dağıt
  let idx = 0;
  while (deck.length > 0) {
    const pid = playerIds[idx % playerIds.length];
    hands[pid].push(deck.pop()!);
    idx += 1;
  }

  return {
    rankIndex: 0, // As (A) ile başlar
    pile: [],
    currentClaim: null,
    hands,
    playerOrder: [...playerIds],
    lastChallenge: null,
    winnerId: null,
  };
}

export function getCurrentBluffRank(state: BluffState): BluffRank {
  return BLUFF_RANK_CYCLE[state.rankIndex % BLUFF_RANK_CYCLE.length];
}

export function playBluffCards(
  state: BluffState,
  playerId: string,
  playerName: string,
  cardIds: string[],
  turnNumber: number,
):
  | { ok: true; count: number; declaredRank: BluffRank; winnerId: string | null }
  | { ok: false; error: string } {
  if (state.winnerId) {
    return { ok: false, error: 'Oyun zaten sona erdi.' };
  }

  // Önceki oyuncu son kartını attıysa ve sıradaki oyuncu itiraz etmeyip oynamayı seçtiyse,
  // önceki oyuncu oyunu kazanır!
  if (
    state.currentClaim &&
    state.currentClaim.playerId !== playerId &&
    (state.hands[state.currentClaim.playerId]?.length ?? 0) === 0
  ) {
    state.winnerId = state.currentClaim.playerId;
    return {
      ok: true,
      count: 0,
      declaredRank: getCurrentBluffRank(state),
      winnerId: state.winnerId,
    };
  }

  const hand = state.hands[playerId];
  if (!hand || hand.length === 0) {
    return { ok: false, error: 'Elinde oynayacak kart kalmadı.' };
  }

  const uniqueIds = Array.from(new Set(cardIds));
  if (uniqueIds.length < 1 || uniqueIds.length > hand.length) {
    return { ok: false, error: 'En az 1 kart seçmelisiniz.' };
  }

  const playedCards: Card[] = [];
  for (const id of uniqueIds) {
    const found = hand.find((c) => c.id === id);
    if (!found) {
      return { ok: false, error: 'Seçilen kartlardan bazıları elinde yok.' };
    }
    playedCards.push(found);
  }

  const declaredRank = getCurrentBluffRank(state);
  state.hands[playerId] = hand.filter((c) => !uniqueIds.includes(c.id));
  state.pile.push(...playedCards);

  state.currentClaim = {
    playerId,
    playerName,
    cards: playedCards,
    declaredRank,
    turnNumber,
  };

  // Sıradaki değer (A -> 2 -> ... -> K -> A)
  state.rankIndex = (state.rankIndex + 1) % BLUFF_RANK_CYCLE.length;

  return {
    ok: true,
    count: playedCards.length,
    declaredRank,
    winnerId: null,
  };
}

export function resolveBluffChallenge(
  state: BluffState,
  challengerId: string,
  challengerName: string,
): {
  result: BluffChallengeResult;
  wasBluff: boolean;
  pickupPlayerId: string;
  winnerId: string | null;
} {
  if (!state.currentClaim) {
    throw new Error('İtiraz edilecek bir hamle bulunmuyor.');
  }

  const claim = state.currentClaim;
  // Yalnızca itiraz edilen son kartlar kontrol edilir
  const cardValidity = claim.cards.map((c) => c.rank === claim.declaredRank);
  const wasBluff = cardValidity.some((v) => !v);

  const pickupPlayerId = wasBluff ? claim.playerId : challengerId;
  const pickupPlayerName = wasBluff ? claim.playerName : challengerName;
  const pileSize = state.pile.length;

  // Tüm orta yığını kartları alan oyuncunun eline ekle
  state.hands[pickupPlayerId] = [...(state.hands[pickupPlayerId] || []), ...state.pile];
  state.pile = [];

  const result: BluffChallengeResult = {
    challengerId,
    challengerName,
    accusedId: claim.playerId,
    accusedName: claim.playerName,
    declaredRank: claim.declaredRank,
    revealedCards: claim.cards.map((c) => ({ ...c })),
    cardValidity,
    wasBluff,
    pickupPlayerId,
    pickupPlayerName,
    pileSize,
    timestamp: Date.now(),
  };

  state.currentClaim = null;
  state.lastChallenge = result;

  // Doğru çıkan son kart sahibi oyunu kazanır
  let winnerId: string | null = null;
  if (!wasBluff && (state.hands[claim.playerId]?.length ?? 0) === 0) {
    winnerId = claim.playerId;
    state.winnerId = winnerId;
  }

  return { result, wasBluff, pickupPlayerId, winnerId };
}

export function toBluffPublicState(state: BluffState, recipientPlayerId: string): BluffPublicState {
  const handCounts: Record<string, number> = {};
  for (const pid of state.playerOrder) {
    handCounts[pid] = state.hands[pid]?.length ?? 0;
  }

  return {
    currentRequiredRank: getCurrentBluffRank(state),
    pileCount: state.pile.length,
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
    winnerId: state.winnerId,
  };
}
