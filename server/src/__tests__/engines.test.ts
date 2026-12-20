import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildDeck,
  createDeckState,
  playCards,
  resolveDeckChallenge,
  startNextDeckCycle,
  toDeckPublicState,
} from '../deckEngine';
import {
  countMatchingDice,
  createDiceState,
  placeDiceBid,
  resolveDiceChallenge,
  toDicePublicState,
} from '../diceEngine';
import { isValidHigherBid } from '@velvet-vice/shared';

test('buildDeck creates exactly 54 cards with 4K, 4Q, 4A, 2 Jokers, and 40 other cards', () => {
  const deck = buildDeck();
  assert.equal(deck.length, 54);
  assert.equal(deck.filter((c) => c.rank === 'K').length, 4);
  assert.equal(deck.filter((c) => c.rank === 'Q').length, 4);
  assert.equal(deck.filter((c) => c.rank === 'A').length, 4);
  assert.equal(deck.filter((c) => c.rank === 'JOKER').length, 2);
  assert.equal(
    deck.filter((c) => !['K', 'Q', 'A', 'JOKER'].includes(c.rank)).length,
    40,
  );
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 54);
});

test('Liar\'s Deck keeps hands and active claim private in public state', () => {
  const state = createDeckState(['p1', 'p2', 'p3', 'p4']);
  assert.equal(state.hands.p1.length, 5);
  assert.equal(state.hands.p2.length, 5);
  assert.equal(state.drawPile.length, 34);

  const playRes = playCards(state, 'p1', 'Alice', [state.hands.p1[0].id, state.hands.p1[1].id], 1);
  assert.equal(playRes.ok, true);
  assert.equal(state.hands.p1.length, 5, 'hand should refill to 5');

  const p2View = toDeckPublicState(state, 'p2');
  assert.equal(p2View.myHand.length, 5);
  assert.equal(p2View.currentClaim?.count, 2);
  assert.equal('cards' in (p2View.currentClaim as object), false, 'claim card values must not leak');
  assert.equal('hands' in (p2View as object), false, 'all hands map must not leak');
});

test('Liar\'s Deck challenge correctly identifies truthful (including Joker) vs bluff claims', () => {
  const state = createDeckState(['p1', 'p2']);
  state.targetRank = 'Q';

  // Truthful with Joker wild
  state.hands.p1 = [
    { id: 'c1', rank: 'Q', suit: 'hearts' },
    { id: 'c2', rank: 'JOKER', suit: 'wild' },
    { id: 'c3', rank: '2', suit: 'clubs' },
  ];
  assert.equal(playCards(state, 'p1', 'Alice', ['c1', 'c2'], 1).ok, true);
  const truthChallenge = resolveDeckChallenge(state, 'p2', 'Bob');
  assert.equal(truthChallenge.wasBluff, false);
  assert.equal(truthChallenge.penalizedPlayerId, 'p2');

  // Bluff claim
  state.hands.p1 = [
    { id: 'c4', rank: 'Q', suit: 'spades' },
    { id: 'c5', rank: '9', suit: 'diamonds' },
  ];
  assert.equal(playCards(state, 'p1', 'Alice', ['c4', 'c5'], 2).ok, true);
  const bluffChallenge = resolveDeckChallenge(state, 'p2', 'Bob');
  assert.equal(bluffChallenge.wasBluff, true);
  assert.equal(bluffChallenge.penalizedPlayerId, 'p1');
});

test('Liar\'s Deck recycles discard pile without recycling current claim', () => {
  const state = createDeckState(['p1', 'p2']);
  state.drawPile = [];
  state.discardPile = [
    { id: 'd1', rank: '2', suit: 'clubs' },
    { id: 'd2', rank: '3', suit: 'clubs' },
    { id: 'd3', rank: '4', suit: 'clubs' },
  ];
  const claimCard = state.hands.p1[0];
  playCards(state, 'p1', 'Alice', [claimCard.id], 1);
  assert.equal(state.currentClaim?.cards[0].id, claimCard.id);
  assert.equal(state.discardPile.some((c) => c.id === claimCard.id), false);

  startNextDeckCycle(state, ['p1', 'p2'], null);
  assert.equal(state.currentClaim, null);
  assert.equal(state.cycleNumber, 2);
});

test('Liar\'s Dice bid ordering and wild 1s calculation', () => {
  assert.equal(isValidHigherBid(null, { quantity: 1, face: 2 }, 10), true);
  assert.equal(isValidHigherBid({ quantity: 2, face: 3 }, { quantity: 2, face: 4 }, 10), true);
  assert.equal(isValidHigherBid({ quantity: 2, face: 3 }, { quantity: 3, face: 1 }, 10), true);
  assert.equal(isValidHigherBid({ quantity: 2, face: 3 }, { quantity: 2, face: 3 }, 10), false);
  assert.equal(isValidHigherBid({ quantity: 2, face: 3 }, { quantity: 1, face: 6 }, 10), false);

  const count = countMatchingDice(
    { p1: [1, 1, 3, 4, 5], p2: [3, 6, 2, 2, 1] },
    ['p1', 'p2'],
    3,
  );
  // Two 3s + three wild 1s = 5
  assert.equal(count, 5);

  // Bidding directly on 1s counts only 1s
  const onesCount = countMatchingDice(
    { p1: [1, 1, 3, 4, 5], p2: [3, 6, 2, 2, 1] },
    ['p1', 'p2'],
    1,
  );
  assert.equal(onesCount, 3);
});

test('Liar\'s Dice hides opponents dice and resolves challenge accurately', () => {
  const state = createDiceState(['p1', 'p2']);
  state.diceByPlayer = {
    p1: [1, 4, 4, 2, 6],
    p2: [4, 5, 5, 3, 2],
  };

  const p2View = toDicePublicState(state, ['p1', 'p2'], 'p2');
  assert.deepEqual(p2View.myDice, [4, 5, 5, 3, 2]);
  assert.equal('diceByPlayer' in (p2View as object), false);

  // Valid bid: 4x Fours (three 4s + one wild 1 = 4)
  assert.equal(placeDiceBid(state, ['p1', 'p2'], 'p1', 'Alice', 4, 4).ok, true);
  const res1 = resolveDiceChallenge(state, ['p1', 'p2'], 'p2', 'Bob');
  assert.equal(res1.wasValid, true);
  assert.equal(res1.result.actualCount, 4);
  assert.equal(res1.penalizedPlayerId, 'p2');

  // Overbid: 5x Fours (only 4 exist)
  assert.equal(placeDiceBid(state, ['p1', 'p2'], 'p2', 'Bob', 5, 4).ok, true);
  const res2 = resolveDiceChallenge(state, ['p1', 'p2'], 'p1', 'Alice');
  assert.equal(res2.wasValid, false);
  assert.equal(res2.result.actualCount, 4);
  assert.equal(res2.penalizedPlayerId, 'p2');
});
