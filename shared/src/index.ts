// =============================================================================
// VELVET VICE: THE LAST BLUFF — Shared Types & Constants
// =============================================================================

export type GameMode = 'deck' | 'dice';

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
    title: 'The Velvet Architect',
    description:
      'Platinum blonde tactician in a tailored burgundy suit. Reads tells before you even realize you have them.',
    accentColor: '#9f1d35',
    secondaryColor: '#d4af37',
    signatureExpression: 'confident',
    catchphrase: 'Tell me a lie worth remembering.',
  },
  {
    id: 'dante',
    name: 'Dante Cross',
    title: 'The Midnight Auditor',
    description:
      'Slicked-back charm and a razor-sharp pinstripe suit. Calm under fire and lethal on the final call.',
    accentColor: '#c0c7d1',
    secondaryColor: '#1f2937',
    signatureExpression: 'confident',
    catchphrase: 'Odds never lie. People always do.',
  },
  {
    id: 'ruby',
    name: 'Ruby Knox',
    title: 'The Crimson Spark',
    description:
      'Short crimson hair, black leather jacket, and zero hesitation. Thrives when the table loses its nerve.',
    accentColor: '#e11d48',
    secondaryColor: '#27272a',
    signatureExpression: 'laughing',
    catchphrase: 'Call it, darling. Let’s watch it burn.',
  },
  {
    id: 'viktor',
    name: 'Viktor Rook',
    title: 'The Iron Ledger',
    description:
      'Imposing frame in dark emerald formalwear. Few words, heavier stares, and ironclad patience.',
    accentColor: '#10b981',
    secondaryColor: '#064e3b',
    signatureExpression: 'angry',
    catchphrase: 'Play the table. Not your nerves.',
  },
  {
    id: 'celeste',
    name: 'Celeste Noir',
    title: 'The Emerald Phantom',
    description:
      'Draped in emerald velvet and antique gold. Silent, observant, and impossible to corner.',
    accentColor: '#059669',
    secondaryColor: '#e6c25b',
    signatureExpression: 'confident',
    catchphrase: 'A pretty bluff still cracks in the light.',
  },
  {
    id: 'nico',
    name: 'Nico Bell',
    title: 'The Quick Deal',
    description:
      'Curly dark hair, blue waistcoat, and rolled-up sleeves. Innocent smile hiding lightning-fast instincts.',
    accentColor: '#3b82f6',
    secondaryColor: '#1e3a8a',
    signatureExpression: 'idle',
    catchphrase: 'Who, me? I wouldn’t dare.',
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
  K: 'King',
  Q: 'Queen',
  A: 'Ace',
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
  const names = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
  const word = names[face] ?? String(face);
  return `${quantity}× ${word}${quantity === 1 ? '' : 's'}`;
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
    type: 'card_played' | 'challenge_started' | 'challenge_resolved' | 'dice_rolled' | 'bid_placed' | 'player_eliminated' | 'match_started' | 'match_finished' | 'turn_timeout';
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
}
