import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BLACKJACK_MIN_BET,
  BLACKJACK_STARTING_CHIPS,
  createBlackjackState,
  evaluateBlackjackHand,
  performBlackjackAction,
  placeBlackjackBet,
  runDealerAndSettle,
  startNextBlackjackRound,
  toBlackjackPublicState,
} from '../blackjackEngine';

test('Blackjack el değeri hesaplama (As 1/11 ve Soft el)', () => {
  assert.deepEqual(
    evaluateBlackjackHand([
      { id: '1', rank: 'A', suit: 'spades' },
      { id: '2', rank: 'K', suit: 'hearts' },
    ]),
    { value: 21, isSoft: true },
  );
  assert.deepEqual(
    evaluateBlackjackHand([
      { id: '1', rank: 'A', suit: 'spades' },
      { id: '2', rank: '9', suit: 'hearts' },
      { id: '3', rank: '5', suit: 'clubs' },
    ]),
    { value: 15, isSoft: false },
  );
});

test('Blackjack başlangıç bakiyesi, bahis doğrulama ve kapalı dealer kart gizliliği', () => {
  const state = createBlackjackState(['p1', 'p2']);
  assert.equal(state.players.p1.chips, BLACKJACK_STARTING_CHIPS);
  assert.equal(state.players.p2.chips, BLACKJACK_STARTING_CHIPS);

  // Min bahis altı reddedilir
  assert.equal(placeBlackjackBet(state, 'p1', BLACKJACK_MIN_BET - 1).ok, false);
  // Bakiye üstü reddedilir
  assert.equal(placeBlackjackBet(state, 'p1', BLACKJACK_STARTING_CHIPS + 100).ok, false);

  assert.equal(placeBlackjackBet(state, 'p1', 100).ok, true);
  assert.equal(state.players.p1.chips, 900);
  const b2 = placeBlackjackBet(state, 'p2', 100);
  assert.equal(b2.ok, true);
  if (b2.ok) assert.equal(b2.roundStarted, true);

  // Dealer'ın ikinci kartı istemciye gönderilmemeli
  const p1View = toBlackjackPublicState(state, 'p1');
  if (p1View.dealerHoleHidden) {
    assert.equal(p1View.dealerCards.length, 1);
  }
});

test('Blackjack 3:2 doğal Blackjack, Push, Bust ve Dealer Soft 17 durma kuralı', () => {
  const state = createBlackjackState(['p1', 'p2', 'p3']);
  state.bjPhase = 'playing';

  state.players.p1 = {
    playerId: 'p1',
    chips: 900,
    bet: 100,
    hasPlacedBet: true,
    isEliminated: false,
    hands: [
      {
        id: 'h1',
        cards: [
          { id: 'a1', rank: 'A', suit: 'spades' },
          { id: 'k1', rank: 'K', suit: 'hearts' },
        ],
        bet: 100,
        isStanding: true,
        isBust: false,
        isBlackjack: true,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ],
    activeHandIndex: 0,
    roundNet: -100,
  };

  state.players.p2 = {
    playerId: 'p2',
    chips: 900,
    bet: 100,
    hasPlacedBet: true,
    isEliminated: false,
    hands: [
      {
        id: 'h2',
        cards: [
          { id: 't1', rank: '10', suit: 'clubs' },
          { id: 's1', rank: '7', suit: 'diamonds' },
        ],
        bet: 100,
        isStanding: true,
        isBust: false,
        isBlackjack: false,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ],
    activeHandIndex: 0,
    roundNet: -100,
  };

  state.players.p3 = {
    playerId: 'p3',
    chips: 900,
    bet: 100,
    hasPlacedBet: true,
    isEliminated: false,
    hands: [
      {
        id: 'h3',
        cards: [
          { id: 'q1', rank: 'Q', suit: 'spades' },
          { id: 'j1', rank: 'J', suit: 'hearts' },
          { id: 'f1', rank: '5', suit: 'clubs' },
        ],
        bet: 100,
        isStanding: true,
        isBust: true,
        isBlackjack: false,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ],
    activeHandIndex: 0,
    roundNet: -100,
  };

  // Dealer Soft 17 -> durmalı (kart çekmemeli)
  state.dealerCards = [
    { id: 'd1', rank: 'A', suit: 'diamonds' },
    { id: 'd2', rank: '6', suit: 'clubs' },
  ];

  runDealerAndSettle(state);
  assert.equal(state.dealerCards.length, 2, 'Dealer Soft 17 durumunda durmalıdır');
  assert.equal(state.players.p1.hands[0].outcome, 'blackjack');
  assert.equal(state.players.p1.hands[0].payout, 250); // 100 + 150 (3:2)
  assert.equal(state.players.p1.chips, 1150);

  assert.equal(state.players.p2.hands[0].outcome, 'push');
  assert.equal(state.players.p2.hands[0].payout, 100);
  assert.equal(state.players.p2.chips, 1000);

  assert.equal(state.players.p3.hands[0].outcome, 'bust');
  assert.equal(state.players.p3.chips, 900);
});

test('Blackjack Split (As bölme dahil) ve sırası olmayan hamle engelleme', () => {
  const state = createBlackjackState(['p1', 'p2']);
  state.bjPhase = 'playing';
  state.activePlayerId = 'p1';
  state.activeHandIndex = 0;

  state.players.p1 = {
    playerId: 'p1',
    chips: 900,
    bet: 100,
    hasPlacedBet: true,
    isEliminated: false,
    hands: [
      {
        id: 'hs1',
        cards: [
          { id: 'aa1', rank: 'A', suit: 'spades' },
          { id: 'aa2', rank: 'A', suit: 'hearts' },
        ],
        bet: 100,
        isStanding: false,
        isBust: false,
        isBlackjack: false,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ],
    activeHandIndex: 0,
    roundNet: -100,
  };

  state.players.p2 = {
    playerId: 'p2',
    chips: 900,
    bet: 100,
    hasPlacedBet: true,
    isEliminated: false,
    hands: [
      {
        id: 'hp2',
        cards: [
          { id: 'c2', rank: '9', suit: 'clubs' },
          { id: 'c3', rank: '8', suit: 'diamonds' },
        ],
        bet: 100,
        isStanding: false,
        isBust: false,
        isBlackjack: false,
        isDoubled: false,
        isSplitAce: false,
        isFromSplit: false,
        outcome: 'pending',
        payout: 0,
      },
    ],
    activeHandIndex: 0,
    roundNet: -100,
  };

  // Sırası olmayan p2 hamle yapamaz
  assert.equal(performBlackjackAction(state, 'p2', 'hit').ok, false);

  // p1 As çiftini böler -> iki el oluşur, bahis düşer, her iki As eli otomatik kapanır, sıra p2'ye geçer
  const splitRes = performBlackjackAction(state, 'p1', 'split');
  assert.equal(splitRes.ok, true);
  assert.equal(state.players.p1.hands.length, 2);
  assert.equal(state.players.p1.chips, 800);
  assert.equal(state.players.p1.hands[0].isSplitAce, true);
  assert.equal(state.players.p1.hands[1].isSplitAce, true);
  assert.equal(state.players.p1.hands[0].isStanding, true);
  assert.equal(state.players.p1.hands[1].isStanding, true);
  assert.equal(state.activePlayerId, 'p2');
});

test('Blackjack 1000 fiş bahis ve sıfır bakiyede kalıcı elenme (bedava fiş verilmez)', () => {
  const state = createBlackjackState(['p1', 'p2']);
  // p1 tüm 1000 fişiyle bahis koyabilir
  assert.equal(placeBlackjackBet(state, 'p1', 1000).ok, true);
  assert.equal(state.players.p1.chips, 0);
  assert.equal(placeBlackjackBet(state, 'p2', 50).ok, true);

  // p1 elini kaybetmiş gibi sonuçlandır
  state.players.p1.hands[0].isBust = true;
  runDealerAndSettle(state);
  assert.equal(state.players.p1.chips, 0);
  assert.equal(state.players.p1.isEliminated, true);

  // Yeni el başladığında p1'e otomatik 1000 fiş VERİLMEZ
  const next = startNextBlackjackRound(state);
  assert.equal(next.ok, true);
  assert.equal(state.players.p1.chips, 0);
  assert.equal(state.players.p1.isEliminated, true);

  // Elenen p1 bahis koyamaz
  assert.equal(placeBlackjackBet(state, 'p1', 10).ok, false);
});
