import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildStandard52Deck,
  createPistiState,
  playPistiCard,
  scorePistiRound,
  toPistiPublicState,
} from '../pistiEngine';

test('Pişti destesi tam 52 karttır ve joker içermez', () => {
  const deck = buildStandard52Deck();
  assert.equal(deck.length, 52);
  assert.equal(deck.filter((c) => c.rank === 'JOKER').length, 0);
  const ids = new Set(deck.map((c) => c.id));
  assert.equal(ids.size, 52);
});

test('Pişti 2 oyunculu başlangıç, gizli el ve Vale/Normal Pişti puanlaması', () => {
  const state = createPistiState([
    { id: 'p1', nickname: 'Ali' },
    { id: 'p2', nickname: 'Veli' },
  ]);

  assert.equal(state.isTeamMode, false);
  assert.equal(state.centerPile.length, 4);
  assert.equal(state.hands.p1.length, 4);
  assert.equal(state.hands.p2.length, 4);
  assert.equal(state.deck.length, 40);

  // Gizli el kontrolü: p2 sadece kendi elini görür
  const p2View = toPistiPublicState(state, 'p2');
  assert.equal(p2View.myHand.length, 4);
  assert.equal('hands' in (p2View as object), false);

  // Normal Pişti (masada 1 kart, aynı değer) -> +10 puan
  state.centerPile = [{ id: 't1', rank: '7', suit: 'hearts' }];
  state.hands.p1 = [{ id: 'h1', rank: '7', suit: 'spades' }];
  const r1 = playPistiCard(state, 'p1', 'Ali', 'h1');
  assert.equal(r1.ok, true);
  if (r1.ok) {
    assert.equal(r1.captured, true);
    assert.equal(r1.isPisti, true);
    assert.equal(r1.isJackPisti, false);
  }

  // Vale ile Pişti (masada 1 Vale, üzerine Vale) -> +20 puan
  state.centerPile = [{ id: 't2', rank: 'J', suit: 'clubs' }];
  state.hands.p2 = [{ id: 'h2', rank: 'J', suit: 'diamonds' }];
  const r2 = playPistiCard(state, 'p2', 'Veli', 'h2');
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.isJackPisti, true);
  }

  assert.equal(state.sides[0].pistiCount, 1);
  assert.equal(state.sides[1].jackPistiCount, 1);
});

test('Pişti 4 oyunculu eşli takım yapısı ve özel kart puanlaması', () => {
  const state = createPistiState([
    { id: 'p1', nickname: 'A' },
    { id: 'p2', nickname: 'B' },
    { id: 'p3', nickname: 'C' },
    { id: 'p4', nickname: 'D' },
  ]);

  assert.equal(state.isTeamMode, true);
  assert.equal(state.sides.length, 2);
  // Karşılıklı oturanlar takım: (0,2) ve (1,3)
  assert.deepEqual(state.sides[0].memberIds, ['p1', 'p3']);
  assert.deepEqual(state.sides[1].memberIds, ['p2', 'p4']);

  // Takım 0: As(1) + Vale(1) + Sinek 2(2) + Karo 10(3) + 1 normal Pişti(10) + en çok kart(3) = 20
  state.sides[0].capturedCards = [
    { id: 'c1', rank: 'A', suit: 'spades' },
    { id: 'c2', rank: 'J', suit: 'hearts' },
    { id: 'c3', rank: '2', suit: 'clubs' },
    { id: 'c4', rank: '10', suit: 'diamonds' },
  ];
  state.sides[0].pistiCount = 1;
  state.sides[1].capturedCards = [
    { id: 'c5', rank: '5', suit: 'hearts' },
    { id: 'c6', rank: '6', suit: 'spades' },
  ];

  scorePistiRound(state);
  assert.equal(state.sides[0].lastRoundScore?.roundTotal, 20);
  assert.equal(state.sides[1].lastRoundScore?.roundTotal, 0);
});

test('Pişti deste yeniden dağıtma ve el sonunda kalan kartların son toplayana geçmesi', () => {
  const state = createPistiState([
    { id: 'p1', nickname: 'Ali' },
    { id: 'p2', nickname: 'Veli' },
  ]);

  // Son 2 kartı elde bırakıp desteyi sıfırla
  state.deck = [];
  state.centerPile = [{ id: 'c0', rank: '9', suit: 'spades' }];
  state.lastCapturerId = 'p1';
  state.hands.p1 = [{ id: 'h1', rank: '3', suit: 'hearts' }];
  state.hands.p2 = [{ id: 'h2', rank: '4', suit: 'clubs' }];

  const r1 = playPistiCard(state, 'p1', 'Ali', 'h1');
  assert.equal(r1.ok, true);
  const r2 = playPistiCard(state, 'p2', 'Veli', 'h2');
  assert.equal(r2.ok, true);
  if (r2.ok) {
    assert.equal(r2.roundEnded, true);
  }
  assert.equal(state.centerPile.length, 0);
  // Son toplayan p1, kalan 3 kartı aldı
  assert.equal(state.sides[0].capturedCards.length, 3);
});
