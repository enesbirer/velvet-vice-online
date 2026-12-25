import {
  Card,
  CardRank,
  CardSuit,
  PokerAction,
  PokerEvaluatedHand,
  PokerHandCategory,
  PokerPlayerView,
  PokerPublicState,
  PokerSidePotView,
  PokerStreet,
} from '@velvet-vice/shared';
import { generateId, secureShuffle } from './crypto';

const RANKS: CardRank[] = ['2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A'];
const SUITS: CardSuit[] = ['spades', 'hearts', 'diamonds', 'clubs'];

export const POKER_STARTING_CHIPS = 1000;
export const POKER_SMALL_BLIND = 10;
export const POKER_BIG_BLIND = 20;

const RANK_VALUES: Record<string, number> = {
  '2': 2, '3': 3, '4': 4, '5': 5, '6': 6, '7': 7, '8': 8, '9': 9, '10': 10,
  J: 11, Q: 12, K: 13, A: 14,
};

function buildPokerDeck(): Card[] {
  const deck: Card[] = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({ id: generateId('pk'), rank, suit });
    }
  }
  return secureShuffle(deck);
}

// -----------------------------------------------------------------------------
// Exact 5-of-7 Texas Hold'em Hand Evaluator
// -----------------------------------------------------------------------------

function detectStraightHigh(sortedDescValues: number[]): number | null {
  const unique = Array.from(new Set(sortedDescValues));
  if (unique.length < 5) return null;
  for (let i = 0; i <= unique.length - 5; i++) {
    if (unique[i] - unique[i + 4] === 4) {
      return unique[i];
    }
  }
  // Wheel straight: A-5-4-3-2
  if (
    unique.includes(14) &&
    unique.includes(5) &&
    unique.includes(4) &&
    unique.includes(3) &&
    unique.includes(2)
  ) {
    return 5;
  }
  return null;
}

export function evaluateFiveCards(cards: Card[]): PokerEvaluatedHand {
  const vals = cards.map((c) => RANK_VALUES[c.rank]).sort((a, b) => b - a);
  const suits = cards.map((c) => c.suit);
  const isFlush = suits.every((s) => s === suits[0]);
  const straightHigh = detectStraightHigh(vals);

  // Frequency map
  const counts = new Map<number, number>();
  for (const v of vals) {
    counts.set(v, (counts.get(v) || 0) + 1);
  }
  const groups = Array.from(counts.entries()).sort((a, b) => {
    if (b[1] !== a[1]) return b[1] - a[1]; // higher count first
    return b[0] - a[0]; // higher rank first
  });

  const make = (
    category: PokerHandCategory,
    rank: number,
    label: string,
    tiebreakers: number[],
  ): PokerEvaluatedHand => ({
    category,
    rank,
    label,
    tiebreakers,
    bestFive: cards.map((c) => ({ ...c })),
  });

  if (isFlush && straightHigh !== null) {
    if (straightHigh === 14) {
      return make('royal_flush', 10, 'Royal Flush', [14]);
    }
    return make('straight_flush', 9, 'Straight Flush', [straightHigh]);
  }
  if (groups[0][1] === 4) {
    return make('four_of_a_kind', 8, 'Kare (Four of a Kind)', [groups[0][0], groups[1][0]]);
  }
  if (groups[0][1] === 3 && groups[1][1] === 2) {
    return make('full_house', 7, 'Full House', [groups[0][0], groups[1][0]]);
  }
  if (isFlush) {
    return make('flush', 6, 'Renk (Flush)', vals);
  }
  if (straightHigh !== null) {
    return make('straight', 5, 'Sıralı (Straight)', [straightHigh]);
  }
  if (groups[0][1] === 3) {
    const kickers = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return make('three_of_a_kind', 4, 'Üçlü (Three of a Kind)', [groups[0][0], ...kickers]);
  }
  if (groups[0][1] === 2 && groups[1][1] === 2) {
    const highPair = Math.max(groups[0][0], groups[1][0]);
    const lowPair = Math.min(groups[0][0], groups[1][0]);
    const kicker = groups[2][0];
    return make('two_pair', 3, 'İki Çift (Two Pair)', [highPair, lowPair, kicker]);
  }
  if (groups[0][1] === 2) {
    const kickers = groups.slice(1).map((g) => g[0]).sort((a, b) => b - a);
    return make('one_pair', 2, 'Tek Çift (One Pair)', [groups[0][0], ...kickers]);
  }
  return make('high_card', 1, 'Yüksek Kart', vals);
}

export function comparePokerHands(a: PokerEvaluatedHand, b: PokerEvaluatedHand): number {
  if (a.rank !== b.rank) return a.rank - b.rank;
  const len = Math.max(a.tiebreakers.length, b.tiebreakers.length);
  for (let i = 0; i < len; i++) {
    const diff = (a.tiebreakers[i] ?? 0) - (b.tiebreakers[i] ?? 0);
    if (diff !== 0) return diff;
  }
  return 0;
}

export function evaluateBestPokerHand(cards: Card[]): PokerEvaluatedHand {
  if (cards.length < 5) {
    throw new Error('En iyi el hesabı için en az 5 kart gerekli.');
  }
  let best: PokerEvaluatedHand | null = null;
  const n = cards.length;
  for (let a = 0; a < n - 4; a++) {
    for (let b = a + 1; b < n - 3; b++) {
      for (let c = b + 1; c < n - 2; c++) {
        for (let d = c + 1; d < n - 1; d++) {
          for (let e = d + 1; e < n; e++) {
            const candidate = evaluateFiveCards([cards[a], cards[b], cards[c], cards[d], cards[e]]);
            if (!best || comparePokerHands(candidate, best) > 0) {
              best = candidate;
            }
          }
        }
      }
    }
  }
  return best!;
}

// -----------------------------------------------------------------------------
// Engine State & Side Pots
// -----------------------------------------------------------------------------

export interface InternalPokerPlayer {
  playerId: string;
  nickname: string;
  chips: number;
  streetBet: number;
  totalBet: number;
  folded: boolean;
  allIn: boolean;
  isEliminated: boolean;
  holeCards: Card[];
  lastActionLabel: string | null;
  evaluatedHand: PokerEvaluatedHand | null;
  roundWon: number;
  actedThisStreet: boolean;
}

export interface PokerState {
  handNumber: number;
  street: PokerStreet;
  smallBlind: number;
  bigBlind: number;
  deck: Card[];
  communityCards: Card[];
  playerOrder: string[];
  players: Record<string, InternalPokerPlayer>;
  dealerIndex: number;
  smallBlindId: string | null;
  bigBlindId: string | null;
  currentBet: number;
  minRaise: number;
  activePlayerId: string | null;
  sidePots: PokerSidePotView[];
  winnerSummary: string | null;
}

export function buildSidePots(players: InternalPokerPlayer[]): PokerSidePotView[] {
  const levels = Array.from(
    new Set(players.filter((p) => p.totalBet > 0).map((p) => p.totalBet)),
  ).sort((a, b) => a - b);

  const pots: PokerSidePotView[] = [];
  let prev = 0;
  for (const level of levels) {
    const delta = level - prev;
    if (delta <= 0) continue;
    let amount = 0;
    const eligible: string[] = [];
    for (const p of players) {
      const contrib = Math.min(Math.max(0, p.totalBet - prev), delta);
      amount += contrib;
      if (contrib > 0 && !p.folded && p.totalBet >= level) {
        eligible.push(p.playerId);
      }
    }
    if (amount > 0) {
      pots.push({ amount, eligiblePlayerIds: eligible });
    }
    prev = level;
  }
  return pots;
}

function getLivingPlayers(state: PokerState): InternalPokerPlayer[] {
  return state.playerOrder
    .map((pid) => state.players[pid])
    .filter((p) => p && !p.isEliminated);
}

function getInHandPlayers(state: PokerState): InternalPokerPlayer[] {
  return getLivingPlayers(state).filter((p) => !p.folded);
}

function postChips(player: InternalPokerPlayer, amount: number): number {
  const actual = Math.max(0, Math.min(amount, player.chips));
  player.chips -= actual;
  player.streetBet += actual;
  player.totalBet += actual;
  if (player.chips === 0) {
    player.allIn = true;
  }
  return actual;
}

export function createPokerState(
  orderedPlayers: Array<{ id: string; nickname: string }>,
  startingChips = POKER_STARTING_CHIPS,
  smallBlind = POKER_SMALL_BLIND,
  bigBlind = POKER_BIG_BLIND,
): PokerState {
  const players: Record<string, InternalPokerPlayer> = {};
  for (const p of orderedPlayers) {
    players[p.id] = {
      playerId: p.id,
      nickname: p.nickname,
      chips: startingChips,
      streetBet: 0,
      totalBet: 0,
      folded: false,
      allIn: false,
      isEliminated: false,
      holeCards: [],
      lastActionLabel: null,
      evaluatedHand: null,
      roundWon: 0,
      actedThisStreet: false,
    };
  }

  const state: PokerState = {
    handNumber: 0,
    street: 'preflop',
    smallBlind,
    bigBlind,
    deck: [],
    communityCards: [],
    playerOrder: orderedPlayers.map((p) => p.id),
    players,
    dealerIndex: -1,
    smallBlindId: null,
    bigBlindId: null,
    currentBet: 0,
    minRaise: bigBlind,
    activePlayerId: null,
    sidePots: [],
    winnerSummary: null,
  };

  startNextPokerHand(state);
  return state;
}

export function startNextPokerHand(state: PokerState): { ok: boolean; error?: string } {
  const living = getLivingPlayers(state);
  if (living.length < 2) {
    return { ok: false, error: 'El başlatmak için en az 2 aktif oyuncu gerekli.' };
  }

  state.handNumber += 1;
  state.street = 'preflop';
  state.deck = buildPokerDeck();
  state.communityCards = [];
  state.currentBet = 0;
  state.minRaise = state.bigBlind;
  state.sidePots = [];
  state.winnerSummary = null;

  for (const p of Object.values(state.players)) {
    p.streetBet = 0;
    p.totalBet = 0;
    p.folded = p.isEliminated;
    p.allIn = false;
    p.holeCards = [];
    p.lastActionLabel = null;
    p.evaluatedHand = null;
    p.roundWon = 0;
    p.actedThisStreet = false;
  }

  // Dealer pozisyonunu ilerlet
  for (let i = 1; i <= state.playerOrder.length; i++) {
    const idx = (state.dealerIndex + i + state.playerOrder.length) % state.playerOrder.length;
    const p = state.players[state.playerOrder[idx]];
    if (p && !p.isEliminated) {
      state.dealerIndex = idx;
      break;
    }
  }

  const findNextLivingIndex = (fromIdx: number): number => {
    for (let i = 1; i <= state.playerOrder.length; i++) {
      const idx = (fromIdx + i) % state.playerOrder.length;
      const p = state.players[state.playerOrder[idx]];
      if (p && !p.isEliminated) return idx;
    }
    return fromIdx;
  };

  // Heads-up kuralı: 2 kişiyle dealer SB olur, diğeri BB
  const sbIdx = living.length === 2 ? state.dealerIndex : findNextLivingIndex(state.dealerIndex);
  const bbIdx = findNextLivingIndex(sbIdx);

  const sbPlayer = state.players[state.playerOrder[sbIdx]];
  const bbPlayer = state.players[state.playerOrder[bbIdx]];
  state.smallBlindId = sbPlayer.playerId;
  state.bigBlindId = bbPlayer.playerId;

  postChips(sbPlayer, state.smallBlind);
  sbPlayer.lastActionLabel = `SB ${sbPlayer.streetBet}`;
  postChips(bbPlayer, state.bigBlind);
  bbPlayer.lastActionLabel = `BB ${bbPlayer.streetBet}`;
  state.currentBet = Math.max(sbPlayer.streetBet, bbPlayer.streetBet);

  // Her aktif oyuncuya 2 kapalı kart dağıt
  for (let r = 0; r < 2; r++) {
    for (const p of living) {
      p.holeCards.push(state.deck.pop()!);
    }
  }

  // Pre-flop ilk konuşan BB sonrası oyuncu
  const firstIdx = findNextLivingIndex(bbIdx);
  const first = state.players[state.playerOrder[firstIdx]];
  state.activePlayerId = first && !first.allIn ? first.playerId : findNextActor(state, first.playerId);
  state.sidePots = buildSidePots(living);

  if (!state.activePlayerId) {
    runOutToShowdown(state);
  }
  return { ok: true };
}

function findNextActor(state: PokerState, fromPlayerId: string): string | null {
  const startIdx = state.playerOrder.indexOf(fromPlayerId);
  for (let i = 1; i <= state.playerOrder.length; i++) {
    const idx = (startIdx + i) % state.playerOrder.length;
    const p = state.players[state.playerOrder[idx]];
    if (p && !p.isEliminated && !p.folded && !p.allIn) {
      return p.playerId;
    }
  }
  return null;
}

function isBettingRoundComplete(state: PokerState): boolean {
  const inHand = getInHandPlayers(state);
  if (inHand.length <= 1) return true;
  const canAct = inHand.filter((p) => !p.allIn);
  if (canAct.length === 0) return true;
  return canAct.every((p) => p.actedThisStreet && p.streetBet === state.currentBet);
}

function advanceStreetOrShowdown(state: PokerState): void {
  const inHand = getInHandPlayers(state);
  if (inHand.length === 1) {
    settleFoldWin(state, inHand[0]);
    return;
  }

  for (const p of Object.values(state.players)) {
    p.streetBet = 0;
    p.actedThisStreet = false;
  }
  state.currentBet = 0;
  state.minRaise = state.bigBlind;

  if (state.street === 'preflop') {
    state.street = 'flop';
    state.communityCards.push(state.deck.pop()!, state.deck.pop()!, state.deck.pop()!);
  } else if (state.street === 'flop') {
    state.street = 'turn';
    state.communityCards.push(state.deck.pop()!);
  } else if (state.street === 'turn') {
    state.street = 'river';
    state.communityCards.push(state.deck.pop()!);
  } else {
    settleShowdown(state);
    return;
  }

  const canAct = getInHandPlayers(state).filter((p) => !p.allIn);
  if (canAct.length <= 1) {
    runOutToShowdown(state);
    return;
  }

  // Flop/Turn/River ilk konuşan dealer'dan sonraki aktif oyuncu
  const dealerPid = state.playerOrder[state.dealerIndex];
  state.activePlayerId = findNextActor(state, dealerPid);
}

function runOutToShowdown(state: PokerState): void {
  while (state.communityCards.length < 5) {
    state.communityCards.push(state.deck.pop()!);
  }
  settleShowdown(state);
}

function settleFoldWin(state: PokerState, winner: InternalPokerPlayer): void {
  const totalPot = Object.values(state.players).reduce((s, p) => s + p.totalBet, 0);
  winner.chips += totalPot;
  winner.roundWon = totalPot;
  state.street = 'showdown';
  state.activePlayerId = null;
  state.winnerSummary = `${winner.nickname} ${totalPot} fişlik potu kazandı (diğerleri çekildi).`;
  markBustedPlayers(state);
}

function settleShowdown(state: PokerState): void {
  const living = getLivingPlayers(state);
  const inHand = getInHandPlayers(state);
  for (const p of inHand) {
    p.evaluatedHand = evaluateBestPokerHand([...p.holeCards, ...state.communityCards]);
  }

  const pots = buildSidePots(living);
  const summaries: string[] = [];

  for (const pot of pots) {
    const contenders = pot.eligiblePlayerIds
      .map((pid) => state.players[pid])
      .filter((p) => p && !p.folded && p.evaluatedHand);

    if (contenders.length === 0) continue;

    let best = contenders[0].evaluatedHand!;
    for (const c of contenders) {
      if (comparePokerHands(c.evaluatedHand!, best) > 0) {
        best = c.evaluatedHand!;
      }
    }

    const winners = contenders.filter((c) => comparePokerHands(c.evaluatedHand!, best) === 0);
    pot.winnerIds = winners.map((w) => w.playerId);

    const share = Math.floor(pot.amount / winners.length);
    const remainder = pot.amount - share * winners.length;
    winners.forEach((w, idx) => {
      const award = share + (idx === 0 ? remainder : 0);
      w.chips += award;
      w.roundWon += award;
    });

    if (winners.length === 1) {
      summaries.push(`${winners[0].nickname} (${best.label}) +${pot.amount}`);
    } else {
      summaries.push(
        `Beraberlik: ${winners.map((w) => w.nickname).join(', ')} (${best.label})`,
      );
    }
  }

  state.sidePots = pots;
  state.street = 'showdown';
  state.activePlayerId = null;
  state.winnerSummary = summaries.join(' · ');
  markBustedPlayers(state);
}

function markBustedPlayers(state: PokerState): void {
  for (const p of Object.values(state.players)) {
    if (p.chips <= 0) {
      p.chips = 0;
      p.isEliminated = true;
    }
  }
}

export function performPokerAction(
  state: PokerState,
  playerId: string,
  action: PokerAction,
  amount?: number,
): { ok: true; handEnded: boolean } | { ok: false; error: string } {
  if (state.street === 'showdown') {
    return { ok: false, error: 'El tamamlandı.' };
  }
  if (state.activePlayerId !== playerId) {
    return { ok: false, error: 'Sıra sizde değil.' };
  }
  const p = state.players[playerId];
  if (!p || p.folded || p.allIn || p.isEliminated) {
    return { ok: false, error: 'Bu durumda hamle yapamazsınız.' };
  }

  const callAmount = Math.max(0, state.currentBet - p.streetBet);

  if (action === 'fold') {
    p.folded = true;
    p.actedThisStreet = true;
    p.lastActionLabel = 'Fold';
  } else if (action === 'check') {
    if (callAmount > 0) {
      return { ok: false, error: 'Bahis varken Check yapamazsınız.' };
    }
    p.actedThisStreet = true;
    p.lastActionLabel = 'Check';
  } else if (action === 'call') {
    if (callAmount <= 0) {
      return { ok: false, error: 'Görülmesi gereken bir bahis yok; Check yapın.' };
    }
    const paid = postChips(p, callAmount);
    p.actedThisStreet = true;
    p.lastActionLabel = p.allIn ? `All-in (${paid})` : `Call ${paid}`;
  } else if (action === 'bet') {
    if (state.currentBet > 0) {
      return { ok: false, error: 'Bahis zaten var; Raise kullanın.' };
    }
    const target = Math.floor(Number(amount ?? 0));
    if (!Number.isFinite(target) || target < state.bigBlind || target > p.chips) {
      return { ok: false, error: `Bahis ${state.bigBlind} ile ${p.chips} arasında olmalıdır.` };
    }
    postChips(p, target);
    state.currentBet = p.streetBet;
    state.minRaise = target;
    p.actedThisStreet = true;
    p.lastActionLabel = p.allIn ? `All-in (${p.streetBet})` : `Bet ${p.streetBet}`;
    resetOtherActed(state, p.playerId);
  } else if (action === 'raise') {
    if (state.currentBet === 0) {
      return { ok: false, error: 'Henüz bahis yok; Bet kullanın.' };
    }
    const target = Math.floor(Number(amount ?? 0));
    const maxTo = p.streetBet + p.chips;
    const minTo = state.currentBet + state.minRaise;
    if (!Number.isFinite(target) || target > maxTo || (target < minTo && target !== maxTo)) {
      return {
        ok: false,
        error: `Raise en az ${Math.min(minTo, maxTo)} ve en fazla ${maxTo} olmalıdır.`,
      };
    }
    const prevBet = state.currentBet;
    const diff = target - p.streetBet;
    postChips(p, diff);
    if (p.streetBet > prevBet) {
      const raiseDelta = p.streetBet - prevBet;
      if (raiseDelta >= state.minRaise) state.minRaise = raiseDelta;
      state.currentBet = p.streetBet;
      resetOtherActed(state, p.playerId);
    }
    p.actedThisStreet = true;
    p.lastActionLabel = p.allIn ? `All-in (${p.streetBet})` : `Raise ${p.streetBet}`;
  } else if (action === 'all_in') {
    if (p.chips <= 0) {
      return { ok: false, error: 'Fişiniz kalmadı.' };
    }
    const prevBet = state.currentBet;
    postChips(p, p.chips);
    if (p.streetBet > prevBet) {
      const raiseDelta = p.streetBet - prevBet;
      if (raiseDelta >= state.minRaise) state.minRaise = raiseDelta;
      state.currentBet = p.streetBet;
      resetOtherActed(state, p.playerId);
    }
    p.actedThisStreet = true;
    p.lastActionLabel = `All-in (${p.streetBet})`;
  } else {
    return { ok: false, error: 'Geçersiz poker hamlesi.' };
  }

  state.sidePots = buildSidePots(getLivingPlayers(state));

  const inHand = getInHandPlayers(state);
  if (inHand.length <= 1) {
    settleFoldWin(state, inHand[0]);
    return { ok: true, handEnded: true };
  }

  if (isBettingRoundComplete(state)) {
    advanceStreetOrShowdown(state);
  } else {
    state.activePlayerId = findNextActor(state, p.playerId);
    if (!state.activePlayerId) {
      advanceStreetOrShowdown(state);
    }
  }

  return { ok: true, handEnded: (state.street as PokerStreet) === 'showdown' };
}

function resetOtherActed(state: PokerState, actorId: string): void {
  for (const p of Object.values(state.players)) {
    if (p.playerId !== actorId && !p.folded && !p.allIn && !p.isEliminated) {
      p.actedThisStreet = false;
    }
  }
}

export function toPokerPublicState(
  state: PokerState,
  recipientPlayerId: string,
): PokerPublicState {
  const players: Record<string, PokerPlayerView> = {};
  const dealerPid = state.playerOrder[state.dealerIndex];
  const isShowdown = state.street === 'showdown';

  for (const pid of state.playerOrder) {
    const p = state.players[pid];
    const showHole = pid === recipientPlayerId || (isShowdown && !p.folded);
    players[pid] = {
      playerId: p.playerId,
      chips: p.chips,
      streetBet: p.streetBet,
      totalBet: p.totalBet,
      folded: p.folded,
      allIn: p.allIn,
      isEliminated: p.isEliminated,
      isDealer: pid === dealerPid,
      isSmallBlind: pid === state.smallBlindId,
      isBigBlind: pid === state.bigBlindId,
      holeCards: showHole ? p.holeCards.map((c) => ({ ...c })) : [],
      handCount: p.holeCards.length,
      lastActionLabel: p.lastActionLabel,
      evaluatedHand: isShowdown && !p.folded ? p.evaluatedHand : null,
      roundWon: p.roundWon,
    };
  }

  const me = state.players[recipientPlayerId];
  const isMyTurn =
    !isShowdown &&
    state.activePlayerId === recipientPlayerId &&
    !!me &&
    !me.folded &&
    !me.allIn &&
    !me.isEliminated;
  const callAmount = isMyTurn ? Math.max(0, state.currentBet - me.streetBet) : 0;
  const maxBetTo = isMyTurn ? me.streetBet + me.chips : 0;
  const minBetTo = isMyTurn
    ? state.currentBet === 0
      ? Math.min(state.bigBlind, maxBetTo)
      : Math.min(state.currentBet + state.minRaise, maxBetTo)
    : 0;

  return {
    handNumber: state.handNumber,
    street: state.street,
    smallBlind: state.smallBlind,
    bigBlind: state.bigBlind,
    pot: Object.values(state.players).reduce((s, p) => s + p.totalBet, 0),
    currentBet: state.currentBet,
    minRaise: state.minRaise,
    communityCards: state.communityCards.map((c) => ({ ...c })),
    sidePots: state.sidePots.map((sp) => ({ ...sp, eligiblePlayerIds: [...sp.eligiblePlayerIds] })),
    players,
    activePlayerId: state.activePlayerId,
    canCheck: isMyTurn && callAmount === 0,
    canCall: isMyTurn && callAmount > 0,
    callAmount,
    canBet: isMyTurn && state.currentBet === 0 && me.chips >= state.bigBlind,
    canRaise: isMyTurn && state.currentBet > 0 && maxBetTo > state.currentBet,
    minBetTo,
    maxBetTo,
    canFold: isMyTurn,
    canAllIn: isMyTurn && me.chips > 0,
    winnerSummary: state.winnerSummary,
  };
}
