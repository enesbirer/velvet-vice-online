import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBluffDeck,
  createBluffState,
  getCurrentBluffRank,
  playBluffCards,
  resolveBluffChallenge,
  toBluffPublicState,
} from '../bluffEngine';

test('Blöf destesi 52 karttır, joker içermez ve oyunculara eşit dağıtılır', () => {
  const deck = buildBluffDeck();
  assert.equal(deck.length, 52);
  assert.equal(deck.filter((c) => c.rank === 'JOKER').length, 0);

  const state = createBluffState(['p1', 'p2', 'p3', 'p4']);
  assert.equal(state.hands.p1.length, 13);
  assert.equal(state.hands.p2.length, 13);
  assert.equal(state.hands.p3.length, 13);
  assert.equal(state.hands.p4.length, 13);

  const p1View = toBluffPublicState(state, 'p1');
  assert.equal(p1View.myHand.length, 13);
  assert.equal('hands' in (p1View as object), false);
});

test('Blöf doğru beyan, yanlış beyan ve yığın toplama kuralları', () => {
  const state = createBluffState(['p1', 'p2']);
  state.hands.p1 = [
    { id: 'c1', rank: 'A', suit: 'spades' },
    { id: 'c2', rank: '5', suit: 'hearts' },
    { id: 'c3', rank: 'K', suit: 'clubs' },
  ];
  state.hands.p2 = [
    { id: 'c4', rank: '2', suit: 'diamonds' },
    { id: 'c5', rank: '7', suit: 'spades' },
  ];

  // p1 doğru As atar, p2 itiraz eder -> p2 yığını alır
  assert.equal(getCurrentBluffRank(state), 'A');
  assert.equal(playBluffCards(state, 'p1', 'Ali', ['c1'], 1).ok, true);
  assert.equal(getCurrentBluffRank(state), '2');

  const truth = resolveBluffChallenge(state, 'p2', 'Veli');
  assert.equal(truth.wasBluff, false);
  assert.equal(truth.pickupPlayerId, 'p2');
  assert.equal(state.hands.p2.length, 3);
  assert.equal(state.pile.length, 0);

  // p1 blöf yapar (2 yerine K atar), p2 yakalar -> p1 yığını alır
  assert.equal(playBluffCards(state, 'p1', 'Ali', ['c3'], 2).ok, true);
  const bluff = resolveBluffChallenge(state, 'p2', 'Veli');
  assert.equal(bluff.wasBluff, true);
  assert.equal(bluff.pickupPlayerId, 'p1');
  assert.equal(state.hands.p1.length, 2);
});

test('Blöf kazanma koşulu: son kart doğru çıkarsa oyuncu kazanır', () => {
  const state = createBluffState(['p1', 'p2']);
  state.hands.p1 = [{ id: 'lastA', rank: 'A', suit: 'hearts' }];
  state.hands.p2 = [{ id: 'other', rank: '9', suit: 'spades' }];

  assert.equal(playBluffCards(state, 'p1', 'Ali', ['lastA'], 1).ok, true);
  assert.equal(state.winnerId, null, 'İtiraz şansı varken oyun hemen bitmemeli');

  const res = resolveBluffChallenge(state, 'p2', 'Veli');
  assert.equal(res.wasBluff, false);
  assert.equal(res.winnerId, 'p1');
  assert.equal(state.winnerId, 'p1');
});
