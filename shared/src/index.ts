// =============================================================================
// VELVET VICE: THE LAST BLUFF — Shared Types & Constants
// =============================================================================

export type GameMode = 'deck' | 'dice' | 'pisti' | 'blackjack' | 'poker' | 'bluff';

export type CharacterId =
  | 'vesper'
  | 'dante'
  | 'ruby'
  | 'viktor'
  | 'celeste'
  | 'nico';

export type CharacterExpression =
  | 'idle'
  | 'confident'
  | 'nervous'
  | 'laughing'
  | 'angry'
  | 'surprised'
  | 'victory'
  | 'defeat'
  | 'challenged';

export interface CharacterProfile {
  id: CharacterId;
  name: string;
  title: string;
  description: string;
  accentColor: string;
  secondaryColor: string;
  signatureExpression: CharacterExpression;
  catchphrase: string;
}

export const CHARACTERS: CharacterProfile[] = [
  {
    id: 'vesper',
    name: 'Vesper Vale',
    title: 'Kadife Mimar',
    description:
      'Bordo takım elbiseli platin sarışın stratejist. Açığınızı siz fark etmeden önce okur.',
    accentColor: '#9f1d35',
    secondaryColor: '#d4af37',
    signatureExpression: 'confident',
    catchphrase: 'Bana hatırlanmaya değer bir yalan söyle.',
  },
  {
    id: 'dante',
    name: 'Dante Cross',
    title: 'Gece Yarısı Denetçisi',
    description:
      'Geriye taranmış saçlar ve keskin çizgili takım elbise. Baskı altında sakin, son hamlede acımasız.',
    accentColor: '#c0c7d1',
    secondaryColor: '#1f2937',
    signatureExpression: 'confident',
    catchphrase: 'Olasılıklar asla yalan söylemez. İnsanlar hep söyler.',
  },
  {
    id: 'ruby',
    name: 'Ruby Knox',
    title: 'Kızıl Kıvılcım',
    description:
      'Kısa kızıl saçlar, siyah deri ceket ve sıfır tereddüt. Masa gerildiğinde parlar.',
    accentColor: '#e11d48',
    secondaryColor: '#27272a',
    signatureExpression: 'laughing',
    catchphrase: 'İtiraz et tatlım. Bakalım neler yanacak.',
  },
  {
    id: 'viktor',
    name: 'Viktor Rook',
    title: 'Demir Defter',
    description:
      'Koyu zümrüt takım elbise içinde heybetli duruş. Az söz, ağır bakışlar ve çelik gibi sabır.',
    accentColor: '#10b981',
    secondaryColor: '#064e3b',
    signatureExpression: 'angry',
    catchphrase: 'Masayı oyna, sinirlerini değil.',
  },
  {
    id: 'celeste',
    name: 'Celeste Noir',
    title: 'Zümrüt Hayalet',
    description:
      'Zümrüt kadife elbise ve antik altın takılar. Sessiz, gözlemci ve köşeye sıkıştırılması imkânsız.',
    accentColor: '#059669',
    secondaryColor: '#e6c25b',
    signatureExpression: 'confident',
    catchphrase: 'Güzel bir blöf bile ışıkta çatlar.',
  },
  {
    id: 'nico',
    name: 'Nico Bell',
    title: 'Hızlı El',
    description:
      'Kıvırcık koyu saçlar, mavi yelek ve kıvrılmış kollar. Masum gülüşünün ardında şimşek gibi içgüdüler.',
    accentColor: '#3b82f6',
    secondaryColor: '#1e3a8a',
    signatureExpression: 'idle',
    catchphrase: 'Kim, ben mi? Asla yapmam.',
  },
];

export const CHARACTER_MAP: Record<CharacterId, CharacterProfile> = CHARACTERS.reduce(
  (acc, c) => {
    acc[c.id] = c;
    return acc;
  },
  {} as Record<CharacterId, CharacterProfile>,
);

// -----------------------------------------------------------------------------
// Card Mode (Liar's Deck) Types
// -----------------------------------------------------------------------------

export type TargetRank = 'K' | 'Q' | 'A';
export type CardRank = 'K' | 'Q' | 'A' | 'JOKER' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J';
export type CardSuit = 'spades' | 'hearts' | 'diamonds' | 'clubs' | 'wild';

export interface Card {
  id: string;
  rank: CardRank;
  suit: CardSuit;
}

export interface DeckClaimView {
  playerId: string;
  playerName: string;
  count: number; // 1..3
  declaredRank: TargetRank;
  turnNumber: number;
}

export interface DeckChallengeResult {
  challengerId: string;
  challengerName: string;
  accusedId: string;
  accusedName: string;
  targetRank: TargetRank;
  revealedCards: Card[];
  cardValidity: boolean[]; // parallel to revealedCards: true if matches targetRank or JOKER
  wasBluff: boolean;
  penalizedPlayerId: string;
  penalizedPlayerName: string;
  eliminatedPlayerId: string | null;
  timestamp: number;
}

export interface DeckPublicState {
  targetRank: TargetRank;
  cycleNumber: number;
  drawPileCount: number;
  discardPileCount: number;
  tablePileCount: number; // hidden cards in accepted pile + current claim
  currentClaim: DeckClaimView | null;
  lastChallenge: DeckChallengeResult | null;
  handCounts: Record<string, number>;
  myHand: Card[]; // ONLY populated for the receiving player
}

// -----------------------------------------------------------------------------
// Dice Mode (Liar's Dice) Types
// -----------------------------------------------------------------------------

export interface DiceBid {
  quantity: number;
  face: 1 | 2 | 3 | 4 | 5 | 6;
  playerId: string;
  playerName: string;
}

export interface DiceChallengeResult {
  challengerId: string;
  challengerName: string;
  bidderId: string;
  bidderName: string;
  bid: DiceBid;
  revealedDice: Record<string, number[]>; // all active players' dice on reveal
  actualCount: number; // matches bid.face + wild 1s (if bid.face !== 1)
  wasValid: boolean;
  penalizedPlayerId: string;
  penalizedPlayerName: string;
  eliminatedPlayerId: string | null;
  timestamp: number;
}

export interface DicePublicState {
  roundNumber: number;
  totalDiceInPlay: number;
  currentBid: DiceBid | null;
  lastChallenge: DiceChallengeResult | null;
  diceCounts: Record<string, number>;
  myDice: number[]; // ONLY populated for the receiving player
  isRolling: boolean;
}

// -----------------------------------------------------------------------------
// Pişti Mode Types
// -----------------------------------------------------------------------------

export interface PistiScoreBreakdown {
  aces: number;
  jacks: number;
  clubTwo: number;      // 2 puan (Sinek 2)
  diamondTen: number;   // 3 puan (Karo 10)
  mostCards: number;    // 3 puan (en çok kart)
  normalPisti: number;  // 10 * adet
  jackPisti: number;    // 20 * adet
  cardCount: number;
  roundTotal: number;
  matchTotal: number;
}

export interface PistiSideView {
  id: string; // playerId (2P) or 'team_0' / 'team_1' (4P)
  label: string;
  memberIds: string[];
  capturedCount: number;
  pistiCount: number;
  jackPistiCount: number;
  matchScore: number;
  lastRoundScore: PistiScoreBreakdown | null;
}

export interface PistiLastCapture {
  playerId: string;
  playerName: string;
  sideId: string;
  cardsCaptured: number;
  triggerCard: Card;
  isPisti: boolean;
  isJackPisti: boolean;
  timestamp: number;
}

export interface PistiPublicState {
  roundNumber: number;
  targetScore: number; // default 101
  isTeamMode: boolean; // true for 4 players
  deckCount: number;
  centerPileCount: number;
  centerTopCard: Card | null;
  lastCapturerId: string | null;
  lastCapture: PistiLastCapture | null;
  handCounts: Record<string, number>;
  myHand: Card[]; // ONLY populated for the receiving player
  sides: PistiSideView[];
  winningSideId: string | null;
}

// -----------------------------------------------------------------------------
// Blackjack (21) Mode Types
// -----------------------------------------------------------------------------

export type BlackjackPhase = 'betting' | 'playing' | 'dealer' | 'round_over';
export type BlackjackAction = 'hit' | 'stand' | 'double' | 'split';
export type BlackjackHandOutcome = 'pending' | 'blackjack' | 'win' | 'lose' | 'push' | 'bust';

export interface BlackjackHandView {
  id: string;
  cards: Card[];
  value: number;
  isSoft: boolean;
  bet: number;
  isStanding: boolean;
  isBust: boolean;
  isBlackjack: boolean;
  isDoubled: boolean;
  isSplitAce: boolean;
  outcome: BlackjackHandOutcome;
  payout: number; // total returned to balance (0 on loss, bet on push, 2x on win, 2.5x on BJ)
}

export interface BlackjackPlayerView {
  playerId: string;
  chips: number;
  bet: number; // initial/current round bet selected
  hasPlacedBet: boolean;
  isEliminated: boolean;
  hands: BlackjackHandView[];
  activeHandIndex: number;
  roundNet: number;
}

export interface BlackjackPublicState {
  roundNumber: number;
  bjPhase: BlackjackPhase;
  minBet: number; // 10
  shoeRemaining: number;
  dealerCards: Card[]; // second card hidden while dealerHoleHidden is true
  dealerHoleHidden: boolean;
  dealerValue: number; // visible value when hole card hidden, full value after reveal
  dealerIsBust: boolean;
  players: Record<string, BlackjackPlayerView>;
  activePlayerId: string | null;
  activeHandIndex: number;
  canHit: boolean;
  canStand: boolean;
  canDouble: boolean;
  canSplit: boolean;
}

// -----------------------------------------------------------------------------
// Poker (Texas Hold'em) Mode Types
// -----------------------------------------------------------------------------

export type PokerStreet = 'preflop' | 'flop' | 'turn' | 'river' | 'showdown';
export type PokerAction = 'check' | 'bet' | 'call' | 'raise' | 'fold' | 'all_in';

export type PokerHandCategory =
  | 'high_card'
  | 'one_pair'
  | 'two_pair'
  | 'three_of_a_kind'
  | 'straight'
  | 'flush'
  | 'full_house'
  | 'four_of_a_kind'
  | 'straight_flush'
  | 'royal_flush';

export interface PokerEvaluatedHand {
  category: PokerHandCategory;
  rank: number; // 1 (high card) .. 10 (royal flush)
  label: string; // Turkish display label
  tiebreakers: number[]; // descending values for exact comparison
  bestFive: Card[];
}

export interface PokerSidePotView {
  amount: number;
  eligiblePlayerIds: string[];
  winnerIds?: string[];
}

export interface PokerPlayerView {
  playerId: string;
  chips: number;
  streetBet: number;
  totalBet: number;
  folded: boolean;
  allIn: boolean;
  isEliminated: boolean;
  isDealer: boolean;
  isSmallBlind: boolean;
  isBigBlind: boolean;
  holeCards: Card[]; // populated ONLY for owner, or everyone at showdown (if not folded)
  handCount: number;
  lastActionLabel: string | null;
  evaluatedHand: PokerEvaluatedHand | null; // showdown only
  roundWon: number;
}

export interface PokerPublicState {
  handNumber: number;
  street: PokerStreet;
  smallBlind: number;
  bigBlind: number;
  pot: number;
  currentBet: number;
  minRaise: number;
  communityCards: Card[];
  sidePots: PokerSidePotView[];
  players: Record<string, PokerPlayerView>;
  activePlayerId: string | null;
  canCheck: boolean;
  canCall: boolean;
  callAmount: number;
  canBet: boolean;
  canRaise: boolean;
  minBetTo: number;
  maxBetTo: number;
  canFold: boolean;
  canAllIn: boolean;
  winnerSummary: string | null;
}

// -----------------------------------------------------------------------------
// Klasik Blöf Mode Types
// -----------------------------------------------------------------------------

export type BluffRank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export interface BluffClaimView {
  playerId: string;
  playerName: string;
  count: number;
  declaredRank: BluffRank;
  turnNumber: number;
}

export interface BluffChallengeResult {
  challengerId: string;
  challengerName: string;
  accusedId: string;
  accusedName: string;
  declaredRank: BluffRank;
  revealedCards: Card[];
  cardValidity: boolean[];
  wasBluff: boolean;
  pickupPlayerId: string;
  pickupPlayerName: string;
  pileSize: number;
  timestamp: number;
}

export interface BluffPublicState {
  currentRequiredRank: BluffRank;
  pileCount: number;
  currentClaim: BluffClaimView | null;
  lastChallenge: BluffChallengeResult | null;
  handCounts: Record<string, number>;
  myHand: Card[]; // ONLY populated for the receiving player
  winnerId: string | null;
}

// -----------------------------------------------------------------------------
// Room, Player & Match Types
// -----------------------------------------------------------------------------

export type RoomPhase = 'lobby' | 'playing' | 'revealing' | 'finished';

export interface RoomSettings {
  gameMode: GameMode;
  maxPlayers: 2 | 3 | 4;
  strikesToEliminate: 2 | 3;
  turnTimerSeconds: 15 | 25 | 35 | 45;
  isPublic: boolean;
}

export interface PlayerStats {
  successfulBluffs: number;
  failedBluffs: number;
  successfulChallenges: number;
  failedChallenges: number;
  strikesReceived: number;
  cardsPlayed: number;
  bidsMade: number;
}

export interface PlayerPublicView {
  id: string;
  nickname: string;
  characterId: CharacterId;
  isHost: boolean;
  isReady: boolean;
  isConnected: boolean;
  isEliminated: boolean;
  strikes: number;
  expression: CharacterExpression;
  stats: PlayerStats;
  seatIndex: number;
}

export interface MatchLogEntry {
  id: string;
  text: string;
  tone: 'info' | 'claim' | 'bid' | 'challenge' | 'truth' | 'bluff' | 'strike' | 'elimination' | 'victory';
  timestamp: number;
}

export interface GamePublicState {
  roomCode: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: PlayerPublicView[];
  currentTurnPlayerId: string | null;
  turnEndsAt: number | null; // epoch ms
  turnSequence: number; // increments every turn for deduplication
  winnerId: string | null;
  deck: DeckPublicState | null;
  dice: DicePublicState | null;
  pisti: PistiPublicState | null;
  blackjack: BlackjackPublicState | null;
  poker: PokerPublicState | null;
  bluff: BluffPublicState | null;
  log: MatchLogEntry[];
  revealEndsAt: number | null;
  createdAt: number;
  matchNumber: number;
}

export interface ClientSessionInfo {
  playerId: string;
  reconnectToken: string;
  roomCode: string;
}

export interface AckResult<T = unknown> {
  ok: boolean;
  error?: string;
  data?: T;
}

// -----------------------------------------------------------------------------
// Validation & Helper Utilities
// -----------------------------------------------------------------------------

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  gameMode: 'deck',
  maxPlayers: 4,
  strikesToEliminate: 2,
  turnTimerSeconds: 25,
  isPublic: false,
};

export const TARGET_RANK_LABELS: Record<TargetRank, string> = {
  K: 'Papaz',
  Q: 'Kız',
  A: 'As',
};

/**
 * Checks whether a proposed Liar's Dice bid strictly outranks the current bid.
 * Standard Liar's Dice order:
 *   - Higher quantity is always higher.
 *   - Equal quantity requires a higher face value (2 < 3 < 4 < 5 < 6, with 1 as wild/highest OR lowest face 1..6).
 * Here we use straightforward face order 1 < 2 < 3 < 4 < 5 < 6 for equal quantity,
 * and 1s are wild (count toward any bid face 2-6).
 */
export function isValidHigherBid(
  current: { quantity: number; face: number } | null,
  next: { quantity: number; face: number },
  totalDiceInPlay: number,
): boolean {
  if (!Number.isInteger(next.quantity) || !Number.isInteger(next.face)) return false;
  if (next.quantity < 1 || next.quantity > Math.max(1, totalDiceInPlay)) return false;
  if (next.face < 1 || next.face > 6) return false;
  if (!current) return true;
  if (next.quantity > current.quantity) return true;
  if (next.quantity === current.quantity && next.face > current.face) return true;
  return false;
}

export function formatBidLabel(quantity: number, face: number): string {
  const names = ['', 'Bir', 'İki', 'Üç', 'Dört', 'Beş', 'Altı'];
  const word = names[face] ?? String(face);
  return `${quantity}× ${word}`;
}

export function sanitizeNickname(raw: string): string {
  const cleaned = raw.replace(/[^\p{L}\p{N}\s._-]/gu, '').trim();
  return cleaned.slice(0, 18);
}

// -----------------------------------------------------------------------------
// Socket.IO Event Maps
// -----------------------------------------------------------------------------

export interface ServerToClientEvents {
  'room:state': (state: GamePublicState) => void;
  'room:closed': (reason: string) => void;
  'game:event': (event: {
    type:
      | 'card_played'
      | 'challenge_started'
      | 'challenge_resolved'
      | 'dice_rolled'
      | 'bid_placed'
      | 'player_eliminated'
      | 'match_started'
      | 'match_finished'
      | 'turn_timeout'
      | 'pisti_capture'
      | 'pisti_round_end'
      | 'blackjack_bet'
      | 'blackjack_action'
      | 'blackjack_round_end'
      | 'poker_action'
      | 'poker_hand_end'
      | 'bluff_play'
      | 'bluff_challenge';
    payload?: Record<string, unknown>;
  }) => void;
  'system:error': (message: string) => void;
  'matchmaking:status': (status: { searching: boolean; mode?: GameMode; playersWaiting?: number }) => void;
}

export interface ClientToServerEvents {
  'room:create': (
    payload: { nickname: string; characterId: CharacterId; settings?: Partial<RoomSettings> },
    cb: (res: AckResult<ClientSessionInfo>) => void,
  ) => void;
  'room:join': (
    payload: { roomCode: string; nickname: string; characterId: CharacterId },
    cb: (res: AckResult<ClientSessionInfo>) => void,
  ) => void;
  'room:reconnect': (
    payload: { roomCode: string; reconnectToken: string },
    cb: (res: AckResult<ClientSessionInfo>) => void,
  ) => void;
  'room:leave': (cb?: (res: AckResult) => void) => void;
  'room:update_character': (
    payload: { characterId: CharacterId },
    cb?: (res: AckResult) => void,
  ) => void;
  'room:toggle_ready': (cb?: (res: AckResult) => void) => void;
  'room:update_settings': (
    payload: { settings: Partial<RoomSettings> },
    cb?: (res: AckResult) => void,
  ) => void;
  'room:start_game': (cb?: (res: AckResult) => void) => void;
  'room:play_again': (cb?: (res: AckResult) => void) => void;
  'room:return_to_lobby': (cb?: (res: AckResult) => void) => void;
  'matchmaking:join': (
    payload: { nickname: string; characterId: CharacterId; gameMode: GameMode },
    cb: (res: AckResult<{ roomCode?: string; searching: boolean; session?: ClientSessionInfo }>) => void,
  ) => void;
  'matchmaking:leave': (cb?: (res: AckResult) => void) => void;
  'deck:play_cards': (
    payload: { cardIds: string[]; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'deck:challenge': (
    payload: { turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'dice:place_bid': (
    payload: { quantity: number; face: 1 | 2 | 3 | 4 | 5 | 6; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'dice:challenge': (
    payload: { turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'pisti:play_card': (
    payload: { cardId: string; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'blackjack:place_bet': (
    payload: { amount: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'blackjack:action': (
    payload: { action: BlackjackAction; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'blackjack:next_round': (cb?: (res: AckResult) => void) => void;
  'poker:action': (
    payload: { action: PokerAction; amount?: number; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'poker:next_hand': (cb?: (res: AckResult) => void) => void;
  'bluff:play_cards': (
    payload: { cardIds: string[]; turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
  'bluff:challenge': (
    payload: { turnSequence: number },
    cb?: (res: AckResult) => void,
  ) => void;
}
