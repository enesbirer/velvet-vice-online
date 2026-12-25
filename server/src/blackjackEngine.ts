import {
  BlackjackAction,
  BlackjackHandOutcome,
  BlackjackHandView,
  BlackjackPhase,
  BlackjackPlayerView,
  BlackjackPublicState,
  Card,
  CardRank,
  CardSuit,
} from '@velvet-vice/shared';
import { generateId, secureShuffle } from './crypto';

const RANKS: CardRank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const BLACKJACK_STARTING_CHIPS = 1000;
export const BLACKJACK_MIN_BET = 10;
export const BLACKJACK_SHOE_DECKS = 6;

export interface InternalBJHand {
  id: string;
  cards: Card[];
  bet: number;
  isStanding: boolean;
  isBust: boolean;
  isBlackjack: boolean;
  isDoubled: boolean;
  isSplitAce: boolean;
  isFromSplit: boolean;
  outcome: BlackjackHandOutcome;
  payout: number;
}

export interface InternalBJPlayer {
  playerId: string;
  chips: number;
  bet: number;
  hasPlacedBet: boolean;
  isEliminated: boolean;
  hands: InternalBJHand[];
  activeHandIndex: number;
  roundNet: number;
}

export interface BlackjackState {
  roundNumber: number;
  bjPhase: BlackjackPhase;
  minBet: number;
  shoe: Card[];
  playerOrder: string[];
  players: Record<string, InternalBJPlayer>;
  dealerCards: Card[];
  dealerHoleHidden: boolean;
  activePlayerId: string | null;
  activeHandIndex: number;
}

/**
 * Standart 52 kartlık çoklu deste (shoe).
 */
export function buildShoe(deckCount = BLACKJACK_SHOE_DECKS): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < deckCount; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        shoe.push({ id: generateId('bj'), rank, suit });
      }
    }
  }
  return secureShuffle(shoe);
}

export function cardPointValue(card: Card): number {
  if (card.rank === 'A') return 11;
  if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J') return 10;
  return Number(card.rank) || 0;
}

export function evaluateBlackjackHand(cards: Card[]): { value: number; isSoft: boolean } {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardPointValue(c);
    if (c.rank === 'A') aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  return { value: total, isSoft: aces > 0 };
}

export function isNaturalBlackjack(cards: Card[], isFromSplit = false): boolean {
  if (isFromSplit || cards.length !== 2) return false;
  return evaluateBlackjackHand(cards).value === 21;
}

export function canSplitHand(hand: InternalBJHand, playerChips: number, totalHands: number): boolean {
  if (totalHands >= 4) return false;
  if (hand.cards.length !== 2) return false;
  if (hand.isStanding || hand.isBust || hand.isBlackjack) return false;
  if (playerChips < hand.bet) return false;
  return cardPointValue(hand.cards[0]) === cardPointValue(hand.cards[1]);
}

export function canDoubleHand(hand: InternalBJHand, playerChips: number): boolean {
  if (hand.cards.length !== 2) return false;
  if (hand.isStanding || hand.isBust || hand.isBlackjack || hand.isSplitAce) return false;
  return playerChips >= hand.bet;
}

function drawFromShoe(state: BlackjackState): Card {
  if (state.shoe.length < 24) {
    state.shoe = buildShoe(BLACKJACK_SHOE_DECKS);
  }
  return state.shoe.pop()!;
}

export function createBlackjackState(playerIds: string[]): BlackjackState {
  const players: Record<string, InternalBJPlayer> = {};
  for (const pid of playerIds) {
    players[pid] = {
      playerId: pid,
      chips: BLACKJACK_STARTING_CHIPS,
      bet: BLACKJACK_MIN_BET,
      hasPlacedBet: false,
      isEliminated: false,
      hands: [],
      activeHandIndex: 0,
      roundNet: 0,
    };
  }

  return {
    roundNumber: 1,
    bjPhase: 'betting',
    minBet: BLACKJACK_MIN_BET,
    shoe: buildShoe(BLACKJACK_SHOE_DECKS),
    playerOrder: [...playerIds],
    players,
    dealerCards: [],
    dealerHoleHidden: true,
    activePlayerId: null,
    activeHandIndex: 0,
  };
}

export function placeBlackjackBet(
  state: BlackjackState,
  playerId: string,
  amount: number,
): { ok: true; roundStarted: boolean } | { ok: false; error: string } {
  if (state.bjPhase !== 'betting') {
    return { ok: false, error: 'Bahis aşaması sona erdi.' };
  }
  const player = state.players[playerId];
  if (!player) return { ok: false, error: 'Oyuncu masada bulunamadı.' };
  if (player.isEliminated || player.chips < state.minBet) {
    player.isEliminated = true;
    return { ok: false, error: 'Yetersiz bakiye nedeniyle elendiniz (izleyici modundasınız).' };
  }
  if (player.hasPlacedBet) {
    return { ok: false, error: 'Bu tur için bahsiniz zaten alındı.' };
  }
  const bet = Math.floor(Number(amount));
  if (!Number.isFinite(bet) || bet < state.minBet) {
    return { ok: false, error: `Minimum bahis ${state.minBet} sanal fiştir.` };
  }
  if (bet > player.chips) {
    return { ok: false, error: 'Yetersiz sanal fiş bakiyesi.' };
  }

  player.bet = bet;
  player.chips -= bet;
  player.hasPlacedBet = true;
  player.roundNet = -bet;

  // Tüm aktif (elenmemiş) oyuncular bahis koyduysa dağıtıma geç
  const activePlayers = state.playerOrder
    .map((pid) => state.players[pid])
    .filter((p) => p && !p.isEliminated);
  const everyoneBet =
    activePlayers.length > 0 && activePlayers.every((p) => p.hasPlacedBet);
  if (everyoneBet) {
    dealInitialRound(state);
    return { ok: true, roundStarted: true };
  }
  return { ok: true, roundStarted: false };
}

export function dealInitialRound(state: BlackjackState): void {
  state.dealerCards = [];
  state.dealerHoleHidden = true;

  for (const pid of state.playerOrder) {
    const p = state.players[pid];
    if (!p || p.isEliminated) {
      if (p) p.hands = [];
      continue;
    }
    p.hands = [
      {
        id: generateId('hand'),
        cards: [],
        bet: p.bet,
        isStanding: false,
        isBust: false,
        isBlackjack: false,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ];
    p.activeHandIndex = 0;
  }

  // Sırayla 2'şer kart dağıt (yalnızca elenmemiş oyunculara)
  for (let r = 0; r < 2; r++) {
    for (const pid of state.playerOrder) {
      const p = state.players[pid];
      if (!p || p.isEliminated || p.hands.length === 0) continue;
      p.hands[0].cards.push(drawFromShoe(state));
    }
    state.dealerCards.push(drawFromShoe(state));
  }

  // Doğal Blackjack kontrolü
  for (const pid of state.playerOrder) {
    const p = state.players[pid];
    if (!p || p.isEliminated || p.hands.length === 0) continue;
    const hand = p.hands[0];
    if (isNaturalBlackjack(hand.cards, false)) {
      hand.isBlackjack = true;
      hand.isStanding = true;
    }
  }

  state.bjPhase = 'playing';
  advanceToNextPlayableHand(state, 0, 0);
}

function advanceToNextPlayableHand(
  state: BlackjackState,
  startPlayerIdx: number,
  startHandIdx: number,
): void {
  for (let pIdx = startPlayerIdx; pIdx < state.playerOrder.length; pIdx++) {
    const pid = state.playerOrder[pIdx];
    const p = state.players[pid];
    if (!p) continue;
    const hStart = pIdx === startPlayerIdx ? startHandIdx : 0;
    for (let hIdx = hStart; hIdx < p.hands.length; hIdx++) {
      const h = p.hands[hIdx];
      if (!h.isStanding && !h.isBust && !h.isBlackjack) {
        p.activeHandIndex = hIdx;
        state.activePlayerId = pid;
        state.activeHandIndex = hIdx;
        return;
      }
    }
  }

  // Herkes bitti -> Dealer oynar ve tur sonuçlanır
  state.activePlayerId = null;
  state.activeHandIndex = 0;
  runDealerAndSettle(state);
}

export function performBlackjackAction(
  state: BlackjackState,
  playerId: string,
  action: BlackjackAction,
): { ok: true; roundEnded: boolean } | { ok: false; error: string } {
  if (state.bjPhase !== 'playing') {
    return { ok: false, error: 'Şu anda hamle yapılamaz.' };
  }
  if (state.activePlayerId !== playerId) {
    return { ok: false, error: 'Sıra sizde değil.' };
  }

  const player = state.players[playerId];
  if (!player) return { ok: false, error: 'Oyuncu bulunamadı.' };
  const pIdx = state.playerOrder.indexOf(playerId);
  const hIdx = state.activeHandIndex;
  const hand = player.hands[hIdx];
  if (!hand || hand.isStanding || hand.isBust || hand.isBlackjack) {
    return { ok: false, error: 'Bu elde hamle yapılamaz.' };
  }

  if (action === 'hit') {
    if (hand.isSplitAce) {
      return { ok: false, error: 'Bölünen As eline yalnızca bir kart çekilebilir.' };
    }
    hand.cards.push(drawFromShoe(state));
    const evalRes = evaluateBlackjackHand(hand.cards);
    if (evalRes.value > 21) {
      hand.isBust = true;
      hand.isStanding = true;
      advanceToNextPlayableHand(state, pIdx, hIdx + 1);
    } else if (evalRes.value === 21) {
      hand.isStanding = true;
      advanceToNextPlayableHand(state, pIdx, hIdx + 1);
    }
  } else if (action === 'stand') {
    hand.isStanding = true;
    advanceToNextPlayableHand(state, pIdx, hIdx + 1);
  } else if (action === 'double') {
    if (!canDoubleHand(hand, player.chips)) {
      return { ok: false, error: 'Double Down için yeterli fiş yok veya geçerli değil.' };
    }
    player.chips -= hand.bet;
    player.roundNet -= hand.bet;
    hand.bet *= 2;
    hand.isDoubled = true;
    hand.cards.push(drawFromShoe(state));
    const evalRes = evaluateBlackjackHand(hand.cards);
    if (evalRes.value > 21) {
      hand.isBust = true;
    }
    hand.isStanding = true;
    advanceToNextPlayableHand(state, pIdx, hIdx + 1);
  } else if (action === 'split') {
    if (!canSplitHand(hand, player.chips, player.hands.length)) {
      return { ok: false, error: 'Bu el bölünemez veya yeterli fiş yok.' };
    }
    const splitAce = hand.cards[0].rank === 'A';
    player.chips -= hand.bet;
    player.roundNet -= hand.bet;

    const secondCard = hand.cards.pop()!;
    const newHand: InternalBJHand = {
      id: generateId('hand'),
      cards: [secondCard],
      bet: hand.bet,
      isStanding: false,
      isBust: false,
      isBlackjack: false,
      isDoubled: false,
      isSplitAce: splitAce,
      isFromSplit: true,
      outcome: 'pending',
      payout: 0,
    };

    hand.isFromSplit = true;
    hand.isSplitAce = splitAce;

    // İki ele de birer kart çek
    hand.cards.push(drawFromShoe(state));
    newHand.cards.push(drawFromShoe(state));

    player.hands.splice(hIdx + 1, 0, newHand);

    if (splitAce) {
      // Standart kural: Bölünen Aslara yalnızca 1'er kart verilir ve eller otomatik kapanır
      hand.isStanding = true;
      newHand.isStanding = true;
      advanceToNextPlayableHand(state, pIdx, hIdx + 2);
    } else {
      if (evaluateBlackjackHand(hand.cards).value === 21) {
        hand.isStanding = true;
        advanceToNextPlayableHand(state, pIdx, hIdx + 1);
      }
    }
  } else {
    return { ok: false, error: 'Geçersiz hamle.' };
  }

  return { ok: true, roundEnded: (state.bjPhase as BlackjackPhase) === 'round_over' };
}

/**
 * Dealer 17 ve üzerinde (Soft 17 dahil) durur.
 */
export function runDealerAndSettle(state: BlackjackState): void {
  state.dealerHoleHidden = false;
  state.bjPhase = 'dealer';

  const anyLiveHand = state.playerOrder.some((pid) =>
    state.players[pid].hands.some((h) => !h.isBust && !h.isBlackjack),
  );

  if (anyLiveHand) {
    while (evaluateBlackjackHand(state.dealerCards).value < 17) {
      state.dealerCards.push(drawFromShoe(state));
    }
  }

  const dealerEval = evaluateBlackjackHand(state.dealerCards);
  const dealerBust = dealerEval.value > 21;
  const dealerNaturalBJ = isNaturalBlackjack(state.dealerCards, false);

  for (const pid of state.playerOrder) {
    const player = state.players[pid];
    let totalReturned = 0;

    for (const hand of player.hands) {
      const hVal = evaluateBlackjackHand(hand.cards).value;
      if (hand.isBust) {
        hand.outcome = 'bust';
        hand.payout = 0;
      } else if (hand.isBlackjack) {
        if (dealerNaturalBJ) {
          hand.outcome = 'push';
          hand.payout = hand.bet;
        } else {
          // Standart 3:2 doğal Blackjack ödemesi
          hand.outcome = 'blackjack';
          hand.payout = Math.round(hand.bet * 2.5);
        }
      } else if (dealerNaturalBJ) {
        hand.outcome = 'lose';
        hand.payout = 0;
      } else if (dealerBust || hVal > dealerEval.value) {
        hand.outcome = 'win';
        hand.payout = hand.bet * 2;
      } else if (hVal === dealerEval.value) {
        hand.outcome = 'push';
        hand.payout = hand.bet;
      } else {
        hand.outcome = 'lose';
        hand.payout = 0;
      }
      totalReturned += hand.payout;
    }

    player.chips += totalReturned;
    player.roundNet += totalReturned;
    // Bakiye minimum bahsin altına düşerse oyuncu elenir; asla bedava fiş verilmez.
    if (player.chips < state.minBet) {
      player.isEliminated = true;
    }
  }

  state.bjPhase = 'round_over';
}

export function startNextBlackjackRound(state: BlackjackState): { ok: boolean; error?: string } {
  const survivors = state.playerOrder
    .map((pid) => state.players[pid])
    .filter((p) => p && !p.isEliminated && p.chips >= state.minBet);

  if (survivors.length === 0) {
    return { ok: false, error: 'Bakiyesi kalan aktif oyuncu kalmadı. Maç sona erdi.' };
  }

  state.roundNumber += 1;
  state.bjPhase = 'betting';
  state.dealerCards = [];
  state.dealerHoleHidden = true;
  state.activePlayerId = null;
  state.activeHandIndex = 0;

  for (const pid of state.playerOrder) {
    const p = state.players[pid];
    if (p.chips < state.minBet) {
      p.isEliminated = true;
      p.hasPlacedBet = false;
      p.hands = [];
      p.activeHandIndex = 0;
      p.roundNet = 0;
      continue;
    }
    p.bet = Math.min(p.bet || state.minBet, p.chips);
    if (p.bet < state.minBet) p.bet = state.minBet;
    p.hasPlacedBet = false;
    p.hands = [];
    p.activeHandIndex = 0;
    p.roundNet = 0;
  }
  return { ok: true };
}

export function toBlackjackPublicState(
  state: BlackjackState,
  recipientPlayerId: string,
): BlackjackPublicState {
  const players: Record<string, BlackjackPlayerView> = {};
  for (const pid of state.playerOrder) {
    const p = state.players[pid];
    const hands: BlackjackHandView[] = p.hands.map((h) => {
      const ev = evaluateBlackjackHand(h.cards);
      return {
        id: h.id,
        cards: h.cards.map((c) => ({ ...c })),
        value: ev.value,
        isSoft: ev.isSoft,
        bet: h.bet,
        isStanding: h.isStanding,
        isBust: h.isBust,
        isBlackjack: h.isBlackjack,
        isDoubled: h.isDoubled,
        isSplitAce: h.isSplitAce,
        outcome: h.outcome,
        payout: h.payout,
      };
    });

    players[pid] = {
      playerId: p.playerId,
      chips: p.chips,
      bet: p.bet,
      hasPlacedBet: p.hasPlacedBet,
      isEliminated: p.isEliminated,
      hands,
      activeHandIndex: p.activeHandIndex,
      roundNet: p.roundNet,
    };
  }

  let visibleDealerCards: Card[] = [];
  let dealerValue = 0;
  if (state.dealerHoleHidden && state.dealerCards.length >= 2) {
    visibleDealerCards = [{ ...state.dealerCards[0] }]; // İkinci (kapalı) kart istemciye ASLA gönderilmez
    dealerValue = cardPointValue(state.dealerCards[0]);
  } else {
    visibleDealerCards = state.dealerCards.map((c) => ({ ...c }));
    dealerValue = evaluateBlackjackHand(state.dealerCards).value;
  }

  const isMyTurn = state.bjPhase === 'playing' && state.activePlayerId === recipientPlayerId;
  const me = state.players[recipientPlayerId];
  const myActiveHand = isMyTurn && me ? me.hands[state.activeHandIndex] : null;

  return {
    roundNumber: state.roundNumber,
    bjPhase: state.bjPhase,
    minBet: state.minBet,
    shoeRemaining: state.shoe.length,
    dealerCards: visibleDealerCards,
    dealerHoleHidden: state.dealerHoleHidden,
    dealerValue,
    dealerIsBust: !state.dealerHoleHidden && evaluateBlackjackHand(state.dealerCards).value > 21,
    players,
    activePlayerId: state.activePlayerId,
    activeHandIndex: state.activeHandIndex,
    canHit: !!myActiveHand && !myActiveHand.isSplitAce && !myActiveHand.isStanding && !myActiveHand.isBust,
    canStand: !!myActiveHand && !myActiveHand.isStanding && !myActiveHand.isBust,
    canDouble: !!myActiveHand && !!me && canDoubleHand(myActiveHand, me.chips),
    canSplit: !!myActiveHand && !!me && canSplitHand(myActiveHand, me.chips, me.hands.length),
  };
}
