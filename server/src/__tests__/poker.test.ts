import test from 'node:test';
import assert from 'node:assert/strict';
import { Card } from '@velvet-vice/shared';
import {
  buildSidePots,
  comparePokerHands,
  createPokerState,
  evaluateBestPokerHand,
  performPokerAction,
  toPokerPublicState,
} from '../pokerEngine';

const c = (rank: Card['rank'], suit: Card['suit'], id = `${rank}${suit}`): Card => ({
  id,
  rank,
  suit,
});

test('Poker 5-kart en iyi el sıralaması (Royal Flush → Yüksek Kart)', () => {
  const royal = evaluateBestPokerHand([
    c('A', 'spades'), c('K', 'spades'), c('Q', 'spades'),
    c('J', 'spades'), c('10', 'spades'), c('2', 'hearts'), c('3', 'clubs'),
  ]);
  assert.equal(royal.category, 'royal_flush');

  const wheel = evaluateBestPokerHand([
    c('A', 'hearts'), c('2', 'hearts'), c('3', 'hearts'),
    c('4', 'hearts'), c('5', 'hearts'), c('9', 'clubs'), c('K', 'diamonds'),
  ]);
  assert.equal(wheel.category, 'straight_flush');
  assert.equal(wheel.tiebreakers[0], 5);

  const quads = evaluateBestPokerHand([
    c('9', 'spades'), c('9', 'hearts'), c('9', 'diamonds'),
    c('9', 'clubs'), c('A', 'spades'), c('2', 'clubs'), c('3', 'diamonds'),
  ]);
  assert.equal(quads.category, 'four_of_a_kind');

  const fullHouse = evaluateBestPokerHand([
    c('K', 'spades'), c('K', 'hearts'), c('K', 'clubs'),
    c('Q', 'diamonds'), c('Q', 'hearts'), c('2', 'spades'), c('4', 'clubs'),
  ]);
  assert.equal(fullHouse.category, 'full_house');

  assert.ok(comparePokerHands(royal, wheel) > 0);
  assert.ok(comparePokerHands(wheel, quads) > 0);
  assert.ok(comparePokerHands(quads, fullHouse) > 0);
});

test('Poker All-in Side Pot hesaplaması', () => {
  const state = createPokerState([
    { id: 'p1', nickname: 'A' },
    { id: 'p2', nickname: 'B' },
    { id: 'p3', nickname: 'C' },
  ]);
  state.players.p1.totalBet = 100;
  state.players.p1.allIn = true;
  state.players.p2.totalBet = 300;
  state.players.p2.allIn = true;
  state.players.p3.totalBet = 300;

  const pots = buildSidePots(Object.values(state.players));
  assert.equal(pots.length, 2);
  assert.equal(pots[0].amount, 300); // 100 * 3
  assert.deepEqual(pots[0].eligiblePlayerIds.sort(), ['p1', 'p2', 'p3']);
  assert.equal(pots[1].amount, 400); // 200 * 2
  assert.deepEqual(pots[1].eligiblePlayerIds.sort(), ['p2', 'p3']);
});

test('Poker gizli kart koruması ve sırası olmayan hamle engelleme', () => {
  const state = createPokerState([
    { id: 'p1', nickname: 'Ali' },
    { id: 'p2', nickname: 'Veli' },
  ]);

  const p1View = toPokerPublicState(state, 'p1');
  assert.equal(p1View.players.p1.holeCards.length, 2);
  assert.equal(p1View.players.p2.holeCards.length, 0, 'Rakip kapalı kartları gizli kalmalı');

  const wrongActor = state.activePlayerId === 'p1' ? 'p2' : 'p1';
  assert.equal(performPokerAction(state, wrongActor, 'call').ok, false);

  // Call -> check -> flop açılır
  const first = state.activePlayerId!;
  assert.equal(performPokerAction(state, first, 'call').ok, true);
  const second = state.activePlayerId!;
  assert.equal(performPokerAction(state, second, 'check').ok, true);
  assert.equal(state.street, 'flop');
  assert.equal(state.communityCards.length, 3);
});
