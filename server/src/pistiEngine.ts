import {
  Card,
  CardRank,
  CardSuit,
  PistiLastCapture,
  PistiPublicState,
  PistiScoreBreakdown,
  PistiSideView,
} from '@velvet-vice/shared';
import { generateId, secureShuffle } from './crypto';

const RANKS: CardRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export interface PistiInternalSide {
  id: string;
  label: string;
  memberIds: string[];
  capturedCards: Card[];
  pistiCount: number;
  jackPistiCount: number;
  matchScore: number;
  lastRoundScore: PistiScoreBreakdown | null;
}

export interface PistiState {
  roundNumber: number;
  targetScore: number;
  isTeamMode: boolean;
  playerOrder: string[]; // ordered by seatIndex
  deck: Card[];
  centerPile: Card[]; // bottom -> top
  hands: Record<string, Card[]>;
  sides: PistiInternalSide[];
  playerToSide: Record<string, string>;
  lastCapturerId: string | null;
  lastCapture: PistiLastCapture | null;
  winningSideId: string | null;
}

/**
 * Standart 52 kartlık deste (Joker yok).
 */
export function buildStandard52Deck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: generateId('p52'), rank, suit });
    }
  }
  return secureShuffle(deck);
}

export function createPistiState(
  orderedPlayers: Array<{ id: string; nickname: string }>,
  targetScore = 101,
): PistiState {
  const isTeamMode = orderedPlayers.length === 4;
  const playerOrder = orderedPlayers.map((p) => p.id);
  const sides: PistiInternalSide[] = [];
  const playerToSide: Record<string, string> = {};

  if (isTeamMode) {
    // Karşılıklı oturan oyuncular takım: (0, 2) ve (1, 3)
    const team0: PistiInternalSide = {
      id: 'team_0',
      label: `Takım A (${orderedPlayers[0].nickname} & ${orderedPlayers[2].nickname})`,
      memberIds: [orderedPlayers[0].id, orderedPlayers[2].id],
      capturedCards: [],
      pistiCount: 0,
      jackPistiCount: 0,
      matchScore: 0,
      lastRoundScore: null,
    };
    const team1: PistiInternalSide = {
      id: 'team_1',
      label: `Takım B (${orderedPlayers[1].nickname} & ${orderedPlayers[3].nickname})`,
      memberIds: [orderedPlayers[1].id, orderedPlayers[3].id],
      capturedCards: [],
      pistiCount: 0,
      jackPistiCount: 0,
      matchScore: 0,
      lastRoundScore: null,
    };
    sides.push(team0, team1);
    playerToSide[orderedPlayers[0].id] = team0.id;
    playerToSide[orderedPlayers[2].id] = team0.id;
    playerToSide[orderedPlayers[1].id] = team1.id;
    playerToSide[orderedPlayers[3].id] = team1.id;
  } else {
    for (const p of orderedPlayers) {
      sides.push({
        id: p.id,
        label: p.nickname,
        memberIds: [p.id],
        capturedCards: [],
        pistiCount: 0,
        jackPistiCount: 0,
        matchScore: 0,
        lastRoundScore: null,
      });
      playerToSide[p.id] = p.id;
    }
  }

  const state: PistiState = {
    roundNumber: 0,
    targetScore,
    isTeamMode,
    playerOrder,
    deck: [],
    centerPile: [],
    hands: {},
    sides,
    playerToSide,
    lastCapturerId: null,
    lastCapture: null,
    winningSideId: null,
  };

  startPistiRound(state);
  return state;
}

export function startPistiRound(state: PistiState): void {
  state.roundNumber += 1;
  state.deck = buildStandard52Deck();
  state.centerPile = [];
  state.lastCapturerId = null;
  state.lastCapture = null;

  for (const pid of state.playerOrder) {
    state.hands[pid] = [];
  }
  for (const side of state.sides) {
    side.capturedCards = [];
    side.pistiCount = 0;
    side.jackPistiCount = 0;
  }

  // Standart Pişti başlangıcı: ortaya 4 kart (en üstteki açık görünür)
  for (let i = 0; i < 4; i++) {
    const c = state.deck.pop();
    if (c) state.centerPile.push(c);
  }

  dealPistiHands(state);
}

export function dealPistiHands(state: PistiState): number {
  let dealt = 0;
  for (let round = 0; round < 4; round++) {
    for (const pid of state.playerOrder) {
      const card = state.deck.pop();
      if (card) {
        state.hands[pid].push(card);
        dealt += 1;
      }
    }
  }
  return dealt;
}

export interface PistiPlayResult {
  ok: true;
  captured: boolean;
  cardsCaptured: number;
  isPisti: boolean;
  isJackPisti: boolean;
  playedCard: Card;
  dealtNewHands: boolean;
  roundEnded: boolean;
  matchEnded: boolean;
  winningSideId: string | null;
}

export function playPistiCard(
  state: PistiState,
  playerId: string,
  playerName: string,
  cardId: string,
): PistiPlayResult | { ok: false; error: string } {
  const hand = state.hands[playerId];
  if (!hand || hand.length === 0) {
    return { ok: false, error: 'Elinde oynayacak kart kalmadı.' };
  }

  const idx = hand.findIndex((c) => c.id === cardId);
  if (idx === -1) {
    return { ok: false, error: 'Seçilen kart elinde bulunmuyor.' };
  }

  const [playedCard] = hand.splice(idx, 1);
  const topCard = state.centerPile.length > 0 ? state.centerPile[state.centerPile.length - 1] : null;
  const sideId = state.playerToSide[playerId];
  const side = state.sides.find((s) => s.id === sideId);
  if (!side) {
    return { ok: false, error: 'Oyuncu takımı bulunamadı.' };
  }

  let captured = false;
  let isPisti = false;
  let isJackPisti = false;
  let cardsCaptured = 0;

  if (topCard && (playedCard.rank === topCard.rank || playedCard.rank === 'J')) {
    captured = true;
    const isSingleOnTable = state.centerPile.length === 1;
    if (isSingleOnTable && playedCard.rank === topCard.rank) {
      if (playedCard.rank === 'J') {
        isJackPisti = true;
        side.jackPistiCount += 1;
      } else {
        isPisti = true;
        side.pistiCount += 1;
      }
    }

    const pileCards = [...state.centerPile, playedCard];
    side.capturedCards.push(...pileCards);
    cardsCaptured = pileCards.length;
    state.centerPile = [];
    state.lastCapturerId = playerId;
    state.lastCapture = {
      playerId,
      playerName,
      sideId: side.id,
      cardsCaptured,
      triggerCard: playedCard,
      isPisti,
      isJackPisti,
      timestamp: Date.now(),
    };
  } else {
    state.centerPile.push(playedCard);
  }

  // Tüm oyuncuların eli bittiyse kontrol et
  const allHandsEmpty = state.playerOrder.every((pid) => (state.hands[pid]?.length ?? 0) === 0);
  let dealtNewHands = false;
  let roundEnded = false;
  let matchEnded = false;

  if (allHandsEmpty) {
    if (state.deck.length > 0) {
      dealPistiHands(state);
      dealtNewHands = true;
    } else {
      roundEnded = true;
      // Son toplayan, yerde kalan kartları alır
      if (state.centerPile.length > 0) {
        const receiverId = state.lastCapturerId ?? playerId;
        const receiverSideId = state.playerToSide[receiverId] ?? side.id;
        const receiverSide = state.sides.find((s) => s.id === receiverSideId) ?? side;
        receiverSide.capturedCards.push(...state.centerPile);
        state.centerPile = [];
      }

      scorePistiRound(state);

      // 101+ puana ulaşan en yüksek taraf kazanır
      const leaders = state.sides
        .filter((s) => s.matchScore >= state.targetScore)
        .sort((a, b) => b.matchScore - a.matchScore);

      if (leaders.length > 0) {
        // Beraberlik yoksa kazananı belirle
        if (leaders.length === 1 || leaders[0].matchScore > leaders[1].matchScore) {
          matchEnded = true;
          state.winningSideId = leaders[0].id;
        }
      }
    }
  }

  return {
    ok: true,
    captured,
    cardsCaptured,
    isPisti,
    isJackPisti,
    playedCard,
    dealtNewHands,
    roundEnded,
    matchEnded,
    winningSideId: state.winningSideId,
  };
}

/**
 * Standart Türk Pişti puanlaması:
 * - As: 1, Vale: 1, Sinek 2: 2, Karo 10: 3
 * - En fazla kart toplayan: 3 (eşitlikte kimseye verilmez)
 * - Normal Pişti: 10, Vale Pişti: 20
 */
export function scorePistiRound(state: PistiState): void {
  const counts = state.sides.map((s) => s.capturedCards.length);
  const maxCount = Math.max(...counts);
  const winnersForCount = state.sides.filter((s) => s.capturedCards.length === maxCount);
  const mostCardsSideId = winnersForCount.length === 1 && maxCount > 0 ? winnersForCount[0].id : null;

  for (const side of state.sides) {
    let aces = 0;
    let jacks = 0;
    let clubTwo = 0;
    let diamondTen = 0;

    for (const c of side.capturedCards) {
      if (c.rank === 'A') aces += 1;
      if (c.rank === 'J') jacks += 1;
      if (c.suit === 'clubs' && c.rank === '2') clubTwo = 2;
      if (c.suit === 'diamonds' && c.rank === '10') diamondTen = 3;
    }

    const mostCards = side.id === mostCardsSideId ? 3 : 0;
    const normalPisti = side.pistiCount * 10;
    const jackPisti = side.jackPistiCount * 20;
    const roundTotal = aces + jacks + clubTwo + diamondTen + mostCards + normalPisti + jackPisti;

    side.matchScore += roundTotal;
    side.lastRoundScore = {
      aces,
      jacks,
      clubTwo,
      diamondTen,
      mostCards,
      normalPisti,
      jackPisti,
      cardCount: side.capturedCards.length,
      roundTotal,
      matchTotal: side.matchScore,
    };
  }
}

export function toPistiPublicState(state: PistiState, recipientPlayerId: string): PistiPublicState {
  const handCounts: Record<string, number> = {};
  for (const pid of state.playerOrder) {
    handCounts[pid] = state.hands[pid]?.length ?? 0;
  }

  const sides: PistiSideView[] = state.sides.map((s) => ({
    id: s.id,
    label: s.label,
    memberIds: [...s.memberIds],
    capturedCount: s.capturedCards.length,
    pistiCount: s.pistiCount,
    jackPistiCount: s.jackPistiCount,
    matchScore: s.matchScore,
    lastRoundScore: s.lastRoundScore ? { ...s.lastRoundScore } : null,
  }));

  const top = state.centerPile.length > 0 ? state.centerPile[state.centerPile.length - 1] : null;

  return {
    roundNumber: state.roundNumber,
    targetScore: state.targetScore,
    isTeamMode: state.isTeamMode,
    deckCount: state.deck.length,
    centerPileCount: state.centerPile.length,
    centerTopCard: top ? { ...top } : null,
    lastCapturerId: state.lastCapturerId,
    lastCapture: state.lastCapture ? { ...state.lastCapture } : null,
    handCounts,
    myHand: (state.hands[recipientPlayerId] || []).map((c) => ({ ...c })),
    sides,
    winningSideId: state.winningSideId,
  };
}
