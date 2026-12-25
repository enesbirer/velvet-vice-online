import {
  CHARACTERS,
  CharacterExpression,
  CharacterId,
  ClientSessionInfo,
  DEFAULT_ROOM_SETTINGS,
  GameMode,
  GamePublicState,
  MatchLogEntry,
  PlayerPublicView,
  PlayerStats,
  RoomPhase,
  RoomSettings,
  TARGET_RANK_LABELS,
  formatBidLabel,
  sanitizeNickname,
} from '@velvet-vice/shared';
import { generateId, generateRoomCode, generateToken, secureRandomInt } from './crypto';
import {
  DeckState,
  createDeckState,
  playCards,
  resolveDeckChallenge,
  startNextDeckCycle,
  toDeckPublicState,
} from './deckEngine';
import {
  DiceState,
  createDiceState,
  getTotalDiceInPlay,
  placeDiceBid,
  resolveDiceChallenge,
  startNextDiceRound,
  toDicePublicState,
} from './diceEngine';
import {
  PistiState,
  createPistiState,
  playPistiCard,
  startPistiRound,
  toPistiPublicState,
} from './pistiEngine';
import {
  BlackjackState,
  createBlackjackState,
  performBlackjackAction,
  placeBlackjackBet,
  startNextBlackjackRound,
  toBlackjackPublicState,
} from './blackjackEngine';
import { BlackjackAction, PokerAction } from '@velvet-vice/shared';
import {
  PokerState,
  createPokerState,
  performPokerAction,
  startNextPokerHand,
  toPokerPublicState,
} from './pokerEngine';
import {
  BluffState,
  createBluffState,
  playBluffCards,
  resolveBluffChallenge,
  toBluffPublicState,
} from './bluffEngine';
import { db } from './db';
import { env } from './env';

export interface InternalPlayer {
  id: string;
  socketId: string | null;
  reconnectToken: string;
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
  disconnectTimer: NodeJS.Timeout | null;
}

export interface Room {
  code: string;
  phase: RoomPhase;
  settings: RoomSettings;
  players: InternalPlayer[];
  currentTurnPlayerId: string | null;
  turnEndsAt: number | null;
  turnSequence: number;
  winnerId: string | null;
  deck: DeckState | null;
  dice: DiceState | null;
  pisti: PistiState | null;
  blackjack: BlackjackState | null;
  poker: PokerState | null;
  bluff: BluffState | null;
  log: MatchLogEntry[];
  revealEndsAt: number | null;
  createdAt: number;
  matchNumber: number;
  turnTimer: NodeJS.Timeout | null;
  revealTimer: NodeJS.Timeout | null;
}

function emptyStats(): PlayerStats {
  return {
    successfulBluffs: 0,
    failedBluffs: 0,
    successfulChallenges: 0,
    failedChallenges: 0,
    strikesReceived: 0,
    cardsPlayed: 0,
    bidsMade: 0,
  };
}

function isValidCharacterId(id: string): id is CharacterId {
  return CHARACTERS.some((c) => c.id === id);
}

export type RoomBroadcaster = {
  emitRoomState: (room: Room) => void;
  emitRoomEvent: (
    room: Room,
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
      | 'bluff_challenge',
    payload?: Record<string, unknown>,
  ) => void;
  emitRoomClosed: (roomCode: string, reason: string) => void;
};

export class RoomManager {
  private rooms = new Map<string, Room>();
  private socketToRoom = new Map<string, { roomCode: string; playerId: string }>();
  private matchmakingQueue = new Map<string, { socketId: string; gameMode: GameMode; joinedAt: number }>();
  private matchmakingInFlight = new Set<string>();
  private broadcaster: RoomBroadcaster;

  constructor(broadcaster: RoomBroadcaster) {
    this.broadcaster = broadcaster;
  }

  getRoom(code: string): Room | undefined {
    return this.rooms.get(code.toUpperCase().trim());
  }

  getSocketContext(socketId: string): { room: Room; player: InternalPlayer } | null {
    const ref = this.socketToRoom.get(socketId);
    if (!ref) return null;
    const room = this.rooms.get(ref.roomCode);
    if (!room) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    const player = room.players.find((p) => p.id === ref.playerId);
    if (!player) {
      this.socketToRoom.delete(socketId);
      return null;
    }
    return { room, player };
  }

  getStatsSummary(): { rooms: number; players: number } {
    let players = 0;
    for (const r of this.rooms.values()) {
      players += r.players.filter((p) => p.isConnected).length;
    }
    return { rooms: this.rooms.size, players };
  }

  disposeAll(): void {
    for (const room of this.rooms.values()) {
      this.clearTimers(room);
      for (const p of room.players) {
        this.clearPlayerDisconnectTimer(p);
      }
    }
    this.rooms.clear();
    this.socketToRoom.clear();
    this.matchmakingQueue.clear();
    this.matchmakingInFlight.clear();
  }

  getMatchmakingQueueSize(gameMode?: GameMode): number {
    if (!gameMode) return this.matchmakingQueue.size;
    let count = 0;
    for (const entry of this.matchmakingQueue.values()) {
      if (entry.gameMode === gameMode) count += 1;
    }
    return count;
  }

  cancelMatchmaking(socketId: string): boolean {
    const existed = this.matchmakingQueue.delete(socketId);
    this.matchmakingInFlight.delete(socketId);
    return existed;
  }

  private createUniqueRoomCode(): string {
    for (let i = 0; i < 50; i++) {
      const code = generateRoomCode(6);
      if (!this.rooms.has(code)) return code;
    }
    return generateRoomCode(8);
  }

  private pickAvailableCharacter(room: Room, preferred: CharacterId): CharacterId {
    if (!room.players.some((p) => p.characterId === preferred)) {
      return preferred;
    }
    const available = CHARACTERS.find((c) => !room.players.some((p) => p.characterId === c.id));
    return available ? available.id : preferred;
  }

  private addLog(room: Room, text: string, tone: MatchLogEntry['tone']): void {
    room.log.push({
      id: generateId('log'),
      text,
      tone,
      timestamp: Date.now(),
    });
    if (room.log.length > 60) {
      room.log = room.log.slice(-60);
    }
  }

  private clearTimers(room: Room): void {
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }
    if (room.revealTimer) {
      clearTimeout(room.revealTimer);
      room.revealTimer = null;
    }
  }

  private clearPlayerDisconnectTimer(player: InternalPlayer): void {
    if (player.disconnectTimer) {
      clearTimeout(player.disconnectTimer);
      player.disconnectTimer = null;
    }
  }

  private getActivePlayers(room: Room): InternalPlayer[] {
    return room.players.filter((p) => !p.isEliminated);
  }

  private sanitizeSettings(input?: Partial<RoomSettings>): RoomSettings {
    const base = { ...DEFAULT_ROOM_SETTINGS };
    if (!input) return base;
    if (
      input.gameMode === 'deck' ||
      input.gameMode === 'dice' ||
      input.gameMode === 'pisti' ||
      input.gameMode === 'blackjack' ||
      input.gameMode === 'poker' ||
      input.gameMode === 'bluff'
    ) {
      base.gameMode = input.gameMode;
    }
    if (input.maxPlayers === 2 || input.maxPlayers === 3 || input.maxPlayers === 4) {
      base.maxPlayers = input.maxPlayers;
    }
    if (input.strikesToEliminate === 2 || input.strikesToEliminate === 3) {
      base.strikesToEliminate = input.strikesToEliminate;
    }
    if (
      input.turnTimerSeconds === 15 ||
      input.turnTimerSeconds === 25 ||
      input.turnTimerSeconds === 35 ||
      input.turnTimerSeconds === 45
    ) {
      base.turnTimerSeconds = input.turnTimerSeconds;
    }
    if (typeof input.isPublic === 'boolean') base.isPublic = input.isPublic;
    return base;
  }

  createRoom(
    socketId: string,
    nicknameRaw: string,
    characterIdRaw: CharacterId,
    settingsInput?: Partial<RoomSettings>,
  ): { ok: true; session: ClientSessionInfo; room: Room } | { ok: false; error: string } {
    this.leaveRoom(socketId);

    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname || nickname.length < 2) {
      return { ok: false, error: 'Enter a nickname (2–18 characters).' };
    }
    const characterId: CharacterId = isValidCharacterId(characterIdRaw) ? characterIdRaw : 'vesper';

    const code = this.createUniqueRoomCode();
    const playerId = generateId('p');
    const reconnectToken = generateToken();
    const host: InternalPlayer = {
      id: playerId,
      socketId,
      reconnectToken,
      nickname,
      characterId,
      isHost: true,
      isReady: true, // host starts ready
      isConnected: true,
      isEliminated: false,
      strikes: 0,
      expression: 'idle',
      stats: emptyStats(),
      seatIndex: 0,
      disconnectTimer: null,
    };

    const room: Room = {
      code,
      phase: 'lobby',
      settings: this.sanitizeSettings(settingsInput),
      players: [host],
      currentTurnPlayerId: null,
      turnEndsAt: null,
      turnSequence: 0,
      winnerId: null,
      deck: null,
      dice: null,
      pisti: null,
      blackjack: null,
      poker: null,
      bluff: null,
      log: [],
      revealEndsAt: null,
      createdAt: Date.now(),
      matchNumber: 0,
      turnTimer: null,
      revealTimer: null,
    };

    this.addLog(room, `${nickname} opened table ${code}.`, 'info');
    this.rooms.set(code, room);
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    this.broadcaster.emitRoomState(room);

    return {
      ok: true,
      session: { playerId, reconnectToken, roomCode: code },
      room,
    };
  }

  joinRoom(
    socketId: string,
    roomCodeRaw: string,
    nicknameRaw: string,
    characterIdRaw: CharacterId,
  ): { ok: true; session: ClientSessionInfo; room: Room } | { ok: false; error: string } {
    const code = roomCodeRaw.toUpperCase().trim();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: `Room "${code}" was not found.` };
    }
    if (room.phase !== 'lobby') {
      return { ok: false, error: 'That match has already begun.' };
    }
    if (room.players.length >= room.settings.maxPlayers) {
      return { ok: false, error: 'This table is already full.' };
    }

    const nickname = sanitizeNickname(nicknameRaw);
    if (!nickname || nickname.length < 2) {
      return { ok: false, error: 'Enter a nickname (2–18 characters).' };
    }

    this.leaveRoom(socketId);

    const requestedChar: CharacterId = isValidCharacterId(characterIdRaw) ? characterIdRaw : 'dante';
    const characterId = this.pickAvailableCharacter(room, requestedChar);

    const playerId = generateId('p');
    const reconnectToken = generateToken();
    const usedSeats = new Set(room.players.map((p) => p.seatIndex));
    let seatIndex = 0;
    while (usedSeats.has(seatIndex) && seatIndex < 4) seatIndex += 1;

    const player: InternalPlayer = {
      id: playerId,
      socketId,
      reconnectToken,
      nickname,
      characterId,
      isHost: false,
      isReady: false,
      isConnected: true,
      isEliminated: false,
      strikes: 0,
      expression: 'idle',
      stats: emptyStats(),
      seatIndex,
      disconnectTimer: null,
    };

    room.players.push(player);
    this.addLog(room, `${nickname} took a seat at the table.`, 'info');
    this.socketToRoom.set(socketId, { roomCode: code, playerId });
    this.broadcaster.emitRoomState(room);

    return {
      ok: true,
      session: { playerId, reconnectToken, roomCode: code },
      room,
    };
  }

  reconnect(
    socketId: string,
    roomCodeRaw: string,
    reconnectToken: string,
  ): { ok: true; session: ClientSessionInfo; room: Room } | { ok: false; error: string } {
    const code = roomCodeRaw.toUpperCase().trim();
    const room = this.rooms.get(code);
    if (!room) {
      return { ok: false, error: 'Room no longer exists.' };
    }
    const player = room.players.find((p) => p.reconnectToken === reconnectToken);
    if (!player) {
      return { ok: false, error: 'Session expired.' };
    }

    // Detach old socket mapping if any
    if (player.socketId && player.socketId !== socketId) {
      this.socketToRoom.delete(player.socketId);
    }

    this.clearPlayerDisconnectTimer(player);
    player.socketId = socketId;
    player.isConnected = true;
    this.socketToRoom.set(socketId, { roomCode: code, playerId: player.id });
    this.addLog(room, `${player.nickname} reconnected.`, 'info');
    this.broadcaster.emitRoomState(room);

    return {
      ok: true,
      session: { playerId: player.id, reconnectToken: player.reconnectToken, roomCode: code },
      room,
    };
  }

  findOrCreatePublicRoom(
    socketId: string,
    nicknameRaw: string,
    characterIdRaw: CharacterId,
    gameMode: GameMode,
  ): { ok: true; session: ClientSessionInfo; room: Room; joinedExisting: boolean } | { ok: false; error: string } {
    // Aynı soketin art arda hızlı eşleşmeye basmasını engelle
    if (this.matchmakingInFlight.has(socketId)) {
      return { ok: false, error: 'Zaten bir eşleşme aranıyor.' };
    }

    // Zaten aynı oyun modunda açık bir lobideyse aynı oturumu güvenle döndür (çift ekleme olmaz)
    const existingCtx = this.getSocketContext(socketId);
    if (
      existingCtx &&
      existingCtx.room.phase === 'lobby' &&
      existingCtx.room.settings.isPublic &&
      existingCtx.room.settings.gameMode === gameMode
    ) {
      return {
        ok: true,
        session: {
          playerId: existingCtx.player.id,
          reconnectToken: existingCtx.player.reconnectToken,
          roomCode: existingCtx.room.code,
        },
        room: existingCtx.room,
        joinedExisting: true,
      };
    }

    this.matchmakingInFlight.add(socketId);
    this.matchmakingQueue.set(socketId, { socketId, gameMode, joinedAt: Date.now() });

    try {
      // Mevcut açık, lobby aşamasındaki ve boş yeri olan lobileri sırayla dene; dolu odalara asla ekleme.
      const candidates = Array.from(this.rooms.values()).filter(
        (r) =>
          r.settings.isPublic &&
          r.settings.gameMode === gameMode &&
          r.phase === 'lobby' &&
          r.players.length < r.settings.maxPlayers,
      );

      for (const candidate of candidates) {
        const joined = this.joinRoom(socketId, candidate.code, nicknameRaw, characterIdRaw);
        if (joined.ok) {
          this.matchmakingQueue.delete(socketId);
          return { ...joined, joinedExisting: true };
        }
        // Takma ad hatası gibi kullanıcı kaynaklı hatalarda doğrudan dön; oda dolduysa diğerine / yeni lobiye geç
        if (
          joined.error &&
          !joined.error.toLowerCase().includes('full') &&
          !joined.error.toLowerCase().includes('begun') &&
          !joined.error.toLowerCase().includes('not found')
        ) {
          this.matchmakingQueue.delete(socketId);
          return joined;
        }
      }

      // Uygun açık oda yoksa yeni bir hızlı eşleşme lobisi oluştur ve bu kullanıcıyı kurucu (host) yap.
      const created = this.createRoom(socketId, nicknameRaw, characterIdRaw, {
        gameMode,
        isPublic: true,
        maxPlayers: 4,
      });
      this.matchmakingQueue.delete(socketId);
      if (created.ok) {
        return { ...created, joinedExisting: false };
      }
      return created;
    } finally {
      this.matchmakingInFlight.delete(socketId);
    }
  }

  handleDisconnect(socketId: string): void {
    // Eşleşme ararken bağlantısı kesilen kullanıcıyı kuyruktan temizle
    this.cancelMatchmaking(socketId);
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, player } = ctx;

    this.socketToRoom.delete(socketId);
    player.socketId = null;
    player.isConnected = false;

    if (room.phase === 'lobby') {
      // Short grace period in lobby so page refreshes don't kick immediately
      this.clearPlayerDisconnectTimer(player);
      player.disconnectTimer = setTimeout(() => {
        this.removePlayerPermanently(room.code, player.id);
      }, 15_000);
    } else {
      this.addLog(room, `${player.nickname} lost connection.`, 'info');
      this.clearPlayerDisconnectTimer(player);
      player.disconnectTimer = setTimeout(() => {
        this.removePlayerPermanently(room.code, player.id);
      }, env.reconnectGraceMs);
    }

    this.broadcaster.emitRoomState(room);
  }

  leaveRoom(socketId: string): void {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return;
    const { room, player } = ctx;
    this.socketToRoom.delete(socketId);
    this.clearPlayerDisconnectTimer(player);
    this.removePlayerPermanently(room.code, player.id);
  }

  private removePlayerPermanently(roomCode: string, playerId: string): void {
    const room = this.rooms.get(roomCode);
    if (!room) return;
    const idx = room.players.findIndex((p) => p.id === playerId);
    if (idx === -1) return;

    const [removed] = room.players.splice(idx, 1);
    this.clearPlayerDisconnectTimer(removed);
    if (removed.socketId) {
      this.socketToRoom.delete(removed.socketId);
    }

    if (room.players.length === 0) {
      this.clearTimers(room);
      this.rooms.delete(roomCode);
      return;
    }

    // Reassign host if needed
    if (removed.isHost) {
      const nextHost = room.players.find((p) => p.isConnected) || room.players[0];
      nextHost.isHost = true;
      nextHost.isReady = true;
      this.addLog(room, `${nextHost.nickname} is now the host.`, 'info');
    }

    if (room.phase === 'lobby') {
      this.addLog(room, `${removed.nickname} left the table.`, 'info');
      this.broadcaster.emitRoomState(room);
      return;
    }

    // Mid-match departure
    this.addLog(room, `${removed.nickname} abandoned the table.`, 'elimination');
    const remaining = this.getActivePlayers(room);

    if (remaining.length <= 1) {
      this.finishMatch(room, remaining[0] ?? null);
      return;
    }

    // Clean up deck/dice references
    if (room.deck) {
      if (room.deck.hands[removed.id]) {
        room.deck.discardPile.push(...room.deck.hands[removed.id]);
        delete room.deck.hands[removed.id];
      }
      if (room.deck.currentClaim?.playerId === removed.id) {
        room.deck.discardPile.push(...room.deck.currentClaim.cards);
        room.deck.currentClaim = null;
        room.deck.tablePileCount = 0;
      }
    }
    if (room.dice) {
      delete room.dice.diceByPlayer[removed.id];
      if (room.dice.currentBid?.playerId === removed.id) {
        room.dice.currentBid = null;
      }
    }

    if (room.currentTurnPlayerId === removed.id) {
      this.advanceTurn(room, remaining[0].id);
    } else {
      this.broadcaster.emitRoomState(room);
    }
  }

  updateCharacter(socketId: string, characterId: CharacterId): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    if (ctx.room.phase !== 'lobby') return { ok: false, error: 'Cannot switch character mid-match.' };
    if (!isValidCharacterId(characterId)) return { ok: false, error: 'Invalid character.' };

    const taken = ctx.room.players.some((p) => p.id !== ctx.player.id && p.characterId === characterId);
    if (taken) {
      return { ok: false, error: 'Another player has already chosen that character.' };
    }

    ctx.player.characterId = characterId;
    this.broadcaster.emitRoomState(ctx.room);
    return { ok: true };
  }

  toggleReady(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    if (ctx.room.phase !== 'lobby') return { ok: false, error: 'Match already started.' };
    if (ctx.player.isHost) {
      ctx.player.isReady = true;
    } else {
      ctx.player.isReady = !ctx.player.isReady;
    }
    this.broadcaster.emitRoomState(ctx.room);
    return { ok: true };
  }

  updateSettings(
    socketId: string,
    patch: Partial<RoomSettings>,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    if (!ctx.player.isHost) return { ok: false, error: 'Only the host can change table settings.' };
    if (ctx.room.phase !== 'lobby') return { ok: false, error: 'Settings can only be changed in the lobby.' };

    const merged = this.sanitizeSettings({ ...ctx.room.settings, ...patch });
    if (merged.maxPlayers < ctx.room.players.length) {
      return { ok: false, error: 'Max players cannot be lower than current player count.' };
    }

    ctx.room.settings = merged;
    this.broadcaster.emitRoomState(ctx.room);
    return { ok: true };
  }

  startGame(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;
    if (!player.isHost) return { ok: false, error: 'Only the host can start the match.' };
    if (room.phase !== 'lobby' && room.phase !== 'finished') {
      return { ok: false, error: 'Match is already in progress.' };
    }
    if (room.players.length < 2) {
      return { ok: false, error: 'Başlamak için en az 2 oyuncu gerekli.' };
    }
    if (room.settings.gameMode === 'pisti' && room.players.length !== 2 && room.players.length !== 4) {
      return { ok: false, error: 'Pişti yalnızca 2 (tekli) veya 4 (eşli takım) oyuncuyla oynanabilir.' };
    }
    if (room.phase === 'lobby' && room.players.some((p) => !p.isHost && !p.isReady)) {
      return { ok: false, error: 'Başlamadan önce tüm oyuncular hazır olmalıdır.' };
    }

    this.beginMatch(room);
    return { ok: true };
  }

  playAgain(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    if (!ctx.player.isHost) return { ok: false, error: 'Only the host can restart the match.' };
    if (ctx.room.phase !== 'finished') return { ok: false, error: 'Match has not ended yet.' };
    if (ctx.room.players.length < 2) {
      return { ok: false, error: 'Need at least 2 players to start again.' };
    }
    this.beginMatch(ctx.room);
    return { ok: true };
  }

  returnToLobby(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room } = ctx;
    this.clearTimers(room);

    room.phase = 'lobby';
    room.currentTurnPlayerId = null;
    room.turnEndsAt = null;
    room.revealEndsAt = null;
    room.winnerId = null;
    room.deck = null;
    room.dice = null;
    room.pisti = null;
    room.blackjack = null;
    room.poker = null;
    room.bluff = null;
    for (const p of room.players) {
      p.isEliminated = false;
      p.strikes = 0;
      p.expression = 'idle';
      p.isReady = p.isHost;
      p.stats = emptyStats();
    }
    this.addLog(room, 'Lobiye dönüldü.', 'info');
    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  private beginMatch(room: Room): void {
    this.clearTimers(room);
    room.matchNumber += 1;
    room.phase = 'playing';
    room.winnerId = null;
    room.revealEndsAt = null;
    room.turnSequence = 1;
    room.log = [];

    // Order players by seatIndex
    room.players.sort((a, b) => a.seatIndex - b.seatIndex);
    for (const p of room.players) {
      p.isEliminated = false;
      p.strikes = 0;
      p.expression = 'idle';
      p.stats = emptyStats();
    }

    const activeIds = room.players.map((p) => p.id);
    const firstPlayer = room.players[secureRandomInt(room.players.length)];

    if (room.settings.gameMode === 'deck') {
      room.dice = null;
      room.pisti = null;
      room.blackjack = null;
      room.deck = createDeckState(activeIds);
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Yalancı Deste! Hedef kart: ${TARGET_RANK_LABELS[room.deck.targetRank]}.`,
        'info',
      );
      this.addLog(room, `${firstPlayer.nickname} masayı açıyor.`, 'info');
      room.currentTurnPlayerId = firstPlayer.id;
      this.scheduleTurnTimer(room);
    } else if (room.settings.gameMode === 'dice') {
      room.deck = null;
      room.pisti = null;
      room.blackjack = null;
      room.dice = createDiceState(activeIds);
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Yalancı Zar! Zarlar atıldı. Birler jokerdir.`,
        'info',
      );
      this.addLog(room, `${firstPlayer.nickname} ilk teklifi veriyor.`, 'info');
      room.currentTurnPlayerId = firstPlayer.id;
      this.scheduleTurnTimer(room);
    } else if (room.settings.gameMode === 'pisti') {
      room.deck = null;
      room.dice = null;
      room.blackjack = null;
      room.pisti = createPistiState(
        room.players.map((p) => ({ id: p.id, nickname: p.nickname })),
        101,
      );
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Pişti (${room.pisti.isTeamMode ? '2v2 Takımlı' : '1v1 Bireysel'}) başladı! Hedef: 101 puan.`,
        'info',
      );
      this.addLog(room, `${firstPlayer.nickname} ilk kartı oynuyor.`, 'info');
      room.currentTurnPlayerId = firstPlayer.id;
      this.scheduleTurnTimer(room);
    } else if (room.settings.gameMode === 'blackjack') {
      room.deck = null;
      room.dice = null;
      room.pisti = null;
      room.poker = null;
      room.bluff = null;
      room.blackjack = createBlackjackState(activeIds);
      room.currentTurnPlayerId = null;
      room.turnEndsAt = null;
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Blackjack (21) başladı! Sanal fiş bahsinizi koyun (min 10).`,
        'info',
      );
    } else if (room.settings.gameMode === 'poker') {
      room.deck = null;
      room.dice = null;
      room.pisti = null;
      room.blackjack = null;
      room.bluff = null;
      room.poker = createPokerState(room.players.map((p) => ({ id: p.id, nickname: p.nickname })));
      room.currentTurnPlayerId = room.poker.activePlayerId;
      this.scheduleTurnTimer(room);
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Texas Hold'em Poker başladı! Blind: ${room.poker.smallBlind}/${room.poker.bigBlind}.`,
        'info',
      );
    } else {
      room.deck = null;
      room.dice = null;
      room.pisti = null;
      room.blackjack = null;
      room.poker = null;
      room.bluff = createBluffState(activeIds);
      room.currentTurnPlayerId = firstPlayer.id;
      this.scheduleTurnTimer(room);
      this.addLog(
        room,
        `Maç #${room.matchNumber} — Klasik Blöf başladı! İlk değer: As (A).`,
        'info',
      );
    }

    this.broadcaster.emitRoomEvent(room, 'match_started', { gameMode: room.settings.gameMode });
    if (room.settings.gameMode === 'dice') {
      this.broadcaster.emitRoomEvent(room, 'dice_rolled');
    }
    this.broadcaster.emitRoomState(room);
  }

  private getNextActivePlayerId(room: Room, currentId: string): string {
    const ordered = room.players.slice().sort((a, b) => a.seatIndex - b.seatIndex);
    const idx = ordered.findIndex((p) => p.id === currentId);
    for (let offset = 1; offset <= ordered.length; offset++) {
      const candidate = ordered[(idx + offset) % ordered.length];
      if (!candidate.isEliminated) return candidate.id;
    }
    return currentId;
  }

  private scheduleTurnTimer(room: Room): void {
    if (room.turnTimer) clearTimeout(room.turnTimer);
    const durationMs = room.settings.turnTimerSeconds * 1000;
    room.turnEndsAt = Date.now() + durationMs;
    const expectedSeq = room.turnSequence;

    room.turnTimer = setTimeout(() => {
      this.handleTurnTimeout(room.code, expectedSeq);
    }, durationMs);
  }

  private handleTurnTimeout(roomCode: string, expectedSeq: number): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'playing') return;
    if (room.turnSequence !== expectedSeq) return;
    const player = room.players.find((p) => p.id === room.currentTurnPlayerId);
    if (!player || player.isEliminated) return;

    this.broadcaster.emitRoomEvent(room, 'turn_timeout', { playerId: player.id });

    if (room.settings.gameMode === 'deck' && room.deck) {
      const hand = room.deck.hands[player.id] || [];
      if (hand.length > 0) {
        // Auto-play 1 card so match never stalls
        this.executeDeckPlay(room, player, [hand[0].id], true);
      } else if (room.deck.currentClaim) {
        this.executeDeckChallenge(room, player);
      }
    } else if (room.settings.gameMode === 'dice' && room.dice) {
      if (room.dice.currentBid) {
        this.executeDiceChallenge(room, player);
      } else {
        this.executeDiceBid(room, player, 1, 2, true);
      }
    } else if (room.settings.gameMode === 'pisti' && room.pisti) {
      const hand = room.pisti.hands[player.id] || [];
      if (hand.length > 0) {
        this.executePistiPlay(room, player, hand[0].id, true);
      }
    } else if (room.settings.gameMode === 'blackjack' && room.blackjack) {
      if (room.blackjack.bjPhase === 'playing' && room.blackjack.activePlayerId === player.id) {
        performBlackjackAction(room.blackjack, player.id, 'stand');
        room.currentTurnPlayerId = room.blackjack.activePlayerId;
        room.turnSequence += 1;
        if (room.blackjack.bjPhase === 'playing') {
          this.scheduleTurnTimer(room);
        } else {
          room.turnEndsAt = null;
        }
        this.broadcaster.emitRoomState(room);
      }
    }
  }

  private advanceTurn(room: Room, nextPlayerId: string): void {
    room.currentTurnPlayerId = nextPlayerId;
    room.turnSequence += 1;
    this.scheduleTurnTimer(room);
    this.broadcaster.emitRoomState(room);
  }

  // ---------------------------------------------------------------------------
  // Liar's Deck Actions
  // ---------------------------------------------------------------------------

  handleDeckPlay(
    socketId: string,
    cardIds: string[],
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'deck' || !room.deck) {
      return { ok: false, error: 'This room is not playing Liar\'s Deck.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Wait for the current reveal to finish.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'It is not your turn.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Action ignored (stale turn).' };
    }

    return this.executeDeckPlay(room, player, cardIds, false);
  }

  private executeDeckPlay(
    room: Room,
    player: InternalPlayer,
    cardIds: string[],
    isAuto: boolean,
  ): { ok: true } | { ok: false; error: string } {
    if (!room.deck) return { ok: false, error: 'Deck state missing.' };

    const res = playCards(room.deck, player.id, player.nickname, cardIds, room.turnSequence);
    if (!res.ok) return res;

    player.stats.cardsPlayed += res.count;
    player.expression = 'confident';
    // Reset other non-eliminated players to idle
    for (const p of room.players) {
      if (p.id !== player.id && !p.isEliminated && p.expression !== 'nervous') {
        p.expression = 'idle';
      }
    }

    const rankWord = TARGET_RANK_LABELS[room.deck.targetRank];
    const plural = res.count === 1 ? rankWord : `${rankWord}s`;
    this.addLog(
      room,
      `${player.nickname} played ${res.count} card${res.count === 1 ? '' : 's'} — "${res.count} ${plural}"${isAuto ? ' (auto)' : ''}.`,
      'claim',
    );

    const nextId = this.getNextActivePlayerId(room, player.id);
    this.broadcaster.emitRoomEvent(room, 'card_played', {
      playerId: player.id,
      count: res.count,
      targetRank: room.deck.targetRank,
    });
    this.advanceTurn(room, nextId);
    return { ok: true };
  }

  handleDeckChallenge(
    socketId: string,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'deck' || !room.deck) {
      return { ok: false, error: 'This room is not playing Liar\'s Deck.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Wait for the current reveal to finish.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'It is not your turn.' };
    }
    if (!room.deck.currentClaim) {
      return { ok: false, error: 'There is no claim to challenge yet.' };
    }
    if (room.deck.currentClaim.playerId === player.id) {
      return { ok: false, error: 'You cannot challenge your own claim.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Action ignored (stale turn).' };
    }

    this.executeDeckChallenge(room, player);
    return { ok: true };
  }

  private executeDeckChallenge(room: Room, challenger: InternalPlayer): void {
    if (!room.deck || !room.deck.currentClaim) return;
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const { result, wasBluff, penalizedPlayerId, accusedPlayerId } = resolveDeckChallenge(
      room.deck,
      challenger.id,
      challenger.nickname,
    );

    const accused = room.players.find((p) => p.id === accusedPlayerId)!;
    const penalized = room.players.find((p) => p.id === penalizedPlayerId)!;

    // Update stats & expressions
    if (wasBluff) {
      challenger.stats.successfulChallenges += 1;
      accused.stats.failedBluffs += 1;
      challenger.expression = 'laughing';
      accused.expression = 'surprised';
    } else {
      challenger.stats.failedChallenges += 1;
      accused.stats.successfulBluffs += 1;
      challenger.expression = 'angry';
      accused.expression = 'laughing';
    }

    // Apply strike
    penalized.strikes += 1;
    penalized.stats.strikesReceived += 1;
    let eliminatedPlayer: InternalPlayer | null = null;
    if (penalized.strikes >= room.settings.strikesToEliminate) {
      penalized.isEliminated = true;
      penalized.expression = 'defeat';
      result.eliminatedPlayerId = penalized.id;
      eliminatedPlayer = penalized;
    }

    this.addLog(room, `${challenger.nickname} challenged ${accused.nickname}!`, 'challenge');
    if (wasBluff) {
      this.addLog(
        room,
        `BLUFF CAUGHT! ${accused.nickname} lied — receives strike ${penalized.strikes}/${room.settings.strikesToEliminate}.`,
        'bluff',
      );
    } else {
      this.addLog(
        room,
        `TRUTHFUL! ${accused.nickname} told the truth — ${challenger.nickname} receives strike ${penalized.strikes}/${room.settings.strikesToEliminate}.`,
        'truth',
      );
    }
    if (eliminatedPlayer) {
      this.addLog(room, `${eliminatedPlayer.nickname} has been eliminated!`, 'elimination');
    }

    room.phase = 'revealing';
    room.turnEndsAt = null;
    room.revealEndsAt = Date.now() + env.revealDurationMs;

    this.broadcaster.emitRoomEvent(room, 'challenge_resolved', {
      mode: 'deck',
      wasBluff,
      penalizedPlayerId,
      eliminatedPlayerId: eliminatedPlayer?.id ?? null,
    });
    if (eliminatedPlayer) {
      this.broadcaster.emitRoomEvent(room, 'player_eliminated', { playerId: eliminatedPlayer.id });
    }
    this.broadcaster.emitRoomState(room);

    room.revealTimer = setTimeout(() => {
      this.afterChallengeReveal(room.code, penalized.id, eliminatedPlayer?.id ?? null);
    }, env.revealDurationMs);
  }

  // ---------------------------------------------------------------------------
  // Liar's Dice Actions
  // ---------------------------------------------------------------------------

  handleDiceBid(
    socketId: string,
    quantity: number,
    face: 1 | 2 | 3 | 4 | 5 | 6,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'dice' || !room.dice) {
      return { ok: false, error: 'This room is not playing Liar\'s Dice.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Wait for the current reveal to finish.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'It is not your turn.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Action ignored (stale turn).' };
    }

    return this.executeDiceBid(room, player, quantity, face, false);
  }

  private executeDiceBid(
    room: Room,
    player: InternalPlayer,
    quantity: number,
    face: 1 | 2 | 3 | 4 | 5 | 6,
    isAuto: boolean,
  ): { ok: true } | { ok: false; error: string } {
    if (!room.dice) return { ok: false, error: 'Dice state missing.' };
    const activeIds = this.getActivePlayers(room).map((p) => p.id);
    const res = placeDiceBid(room.dice, activeIds, player.id, player.nickname, quantity, face);
    if (!res.ok) return res;

    player.stats.bidsMade += 1;
    player.expression = 'confident';
    for (const p of room.players) {
      if (p.id !== player.id && !p.isEliminated) {
        p.expression = 'idle';
      }
    }

    this.addLog(
      room,
      `${player.nickname} bids ${formatBidLabel(quantity, face)}${isAuto ? ' (auto)' : ''}.`,
      'bid',
    );

    const nextId = this.getNextActivePlayerId(room, player.id);
    this.broadcaster.emitRoomEvent(room, 'bid_placed', {
      playerId: player.id,
      quantity,
      face,
    });
    this.advanceTurn(room, nextId);
    return { ok: true };
  }

  handleDiceChallenge(
    socketId: string,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'You are not in a room.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'dice' || !room.dice) {
      return { ok: false, error: 'This room is not playing Liar\'s Dice.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Wait for the current reveal to finish.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'It is not your turn.' };
    }
    if (!room.dice.currentBid) {
      return { ok: false, error: 'No bid to challenge yet.' };
    }
    if (room.dice.currentBid.playerId === player.id) {
      return { ok: false, error: 'You cannot challenge your own bid.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Action ignored (stale turn).' };
    }

    this.executeDiceChallenge(room, player);
    return { ok: true };
  }

  private executeDiceChallenge(room: Room, challenger: InternalPlayer): void {
    if (!room.dice || !room.dice.currentBid) return;
    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const activeIds = this.getActivePlayers(room).map((p) => p.id);
    const { result, wasValid, penalizedPlayerId, bidderId } = resolveDiceChallenge(
      room.dice,
      activeIds,
      challenger.id,
      challenger.nickname,
    );

    const bidder = room.players.find((p) => p.id === bidderId)!;
    const penalized = room.players.find((p) => p.id === penalizedPlayerId)!;

    if (wasValid) {
      challenger.stats.failedChallenges += 1;
      bidder.stats.successfulBluffs += 1;
      challenger.expression = 'angry';
      bidder.expression = 'laughing';
    } else {
      challenger.stats.successfulChallenges += 1;
      bidder.stats.failedBluffs += 1;
      challenger.expression = 'laughing';
      bidder.expression = 'surprised';
    }

    penalized.strikes += 1;
    penalized.stats.strikesReceived += 1;
    let eliminatedPlayer: InternalPlayer | null = null;
    if (penalized.strikes >= room.settings.strikesToEliminate) {
      penalized.isEliminated = true;
      penalized.expression = 'defeat';
      result.eliminatedPlayerId = penalized.id;
      eliminatedPlayer = penalized;
    }

    this.addLog(
      room,
      `${challenger.nickname} challenged ${bidder.nickname}'s bid of ${formatBidLabel(result.bid.quantity, result.bid.face)}!`,
      'challenge',
    );
    if (wasValid) {
      this.addLog(
        room,
        `BID HELD! Found ${result.actualCount} matching — ${challenger.nickname} receives strike ${penalized.strikes}/${room.settings.strikesToEliminate}.`,
        'truth',
      );
    } else {
      this.addLog(
        room,
        `CAUGHT OVERBIDDING! Only ${result.actualCount} found — ${bidder.nickname} receives strike ${penalized.strikes}/${room.settings.strikesToEliminate}.`,
        'bluff',
      );
    }
    if (eliminatedPlayer) {
      this.addLog(room, `${eliminatedPlayer.nickname} has been eliminated!`, 'elimination');
    }

    room.phase = 'revealing';
    room.turnEndsAt = null;
    room.revealEndsAt = Date.now() + env.revealDurationMs;

    this.broadcaster.emitRoomEvent(room, 'challenge_resolved', {
      mode: 'dice',
      wasValid,
      actualCount: result.actualCount,
      penalizedPlayerId,
      eliminatedPlayerId: eliminatedPlayer?.id ?? null,
    });
    if (eliminatedPlayer) {
      this.broadcaster.emitRoomEvent(room, 'player_eliminated', { playerId: eliminatedPlayer.id });
    }
    this.broadcaster.emitRoomState(room);

    room.revealTimer = setTimeout(() => {
      this.afterChallengeReveal(room.code, penalized.id, eliminatedPlayer?.id ?? null);
    }, env.revealDurationMs);
  }

  private afterChallengeReveal(
    roomCode: string,
    penalizedId: string,
    eliminatedId: string | null,
  ): void {
    const room = this.rooms.get(roomCode);
    if (!room || room.phase !== 'revealing') return;

    const active = this.getActivePlayers(room);
    if (active.length <= 1) {
      this.finishMatch(room, active[0] ?? null);
      return;
    }

    const activeIds = active.map((p) => p.id);
    for (const p of active) {
      p.expression = 'idle';
    }

    if (room.settings.gameMode === 'deck' && room.deck) {
      startNextDeckCycle(room.deck, activeIds, eliminatedId);
      this.addLog(
        room,
        `Cycle #${room.deck.cycleNumber} — New target rank: ${TARGET_RANK_LABELS[room.deck.targetRank]}.`,
        'info',
      );
    } else if (room.settings.gameMode === 'dice' && room.dice) {
      startNextDiceRound(room.dice, activeIds, eliminatedId);
      this.addLog(
        room,
        `Round #${room.dice.roundNumber} — Dice re-rolled (${getTotalDiceInPlay(room.dice, activeIds)} dice in play).`,
        'info',
      );
      this.broadcaster.emitRoomEvent(room, 'dice_rolled');
    }

    const starter =
      active.find((p) => p.id === penalizedId) || active[0];

    room.phase = 'playing';
    room.revealEndsAt = null;
    this.advanceTurn(room, starter.id);
  }

  private finishMatch(room: Room, winner: InternalPlayer | null): void {
    this.clearTimers(room);
    room.phase = 'finished';
    room.currentTurnPlayerId = null;
    room.turnEndsAt = null;
    room.revealEndsAt = null;
    room.winnerId = winner ? winner.id : null;

    for (const p of room.players) {
      if (winner && p.id === winner.id) {
        p.expression = 'victory';
      } else {
        p.expression = 'defeat';
      }
    }

    if (winner) {
      this.addLog(room, `${winner.nickname} wins the table!`, 'victory');
    }

    this.broadcaster.emitRoomEvent(room, 'match_finished', { winnerId: winner?.id ?? null });
    this.broadcaster.emitRoomState(room);

    if (winner) {
      void db.recordMatch({
        roomCode: room.code,
        gameMode: room.settings.gameMode,
        winnerNickname: winner.nickname,
        players: room.players.map((p) => ({
          nickname: p.nickname,
          characterId: p.characterId,
          strikes: p.strikes,
          isWinner: p.id === winner.id,
          stats: p.stats,
        })),
      });
    }
  }

  // ---------------------------------------------------------------------------
  // Pişti Actions
  // ---------------------------------------------------------------------------

  handlePistiPlay(
    socketId: string,
    cardId: string,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'pisti' || !room.pisti) {
      return { ok: false, error: 'Bu oda Pişti oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Tur şu anda oynanamıyor.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'Sıra sizde değil.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Geçersiz veya eski hamle.' };
    }

    return this.executePistiPlay(room, player, cardId, false);
  }

  private executePistiPlay(
    room: Room,
    player: InternalPlayer,
    cardId: string,
    isAuto: boolean,
  ): { ok: true } | { ok: false; error: string } {
    if (!room.pisti) return { ok: false, error: 'Pişti durumu bulunamadı.' };

    const res = playPistiCard(room.pisti, player.id, player.nickname, cardId);
    if (!res.ok) return res;

    player.stats.cardsPlayed += 1;
    for (const p of room.players) {
      if (!p.isEliminated) p.expression = 'idle';
    }

    if (res.isJackPisti) {
      player.expression = 'laughing';
      this.addLog(room, `${player.nickname} VALE İLE PİŞTİ yaptı! (+20 puan)`, 'bluff');
    } else if (res.isPisti) {
      player.expression = 'laughing';
      this.addLog(room, `${player.nickname} PİŞTİ yaptı! (+10 puan)`, 'truth');
    } else if (res.captured) {
      player.expression = 'confident';
      this.addLog(
        room,
        `${player.nickname} yerdeki ${res.cardsCaptured} kartı topladı${isAuto ? ' (otomatik)' : ''}.`,
        'claim',
      );
    } else {
      this.addLog(
        room,
        `${player.nickname} ortaya kart attı${isAuto ? ' (otomatik)' : ''}.`,
        'info',
      );
    }

    if (res.captured) {
      this.broadcaster.emitRoomEvent(room, 'pisti_capture', {
        playerId: player.id,
        isPisti: res.isPisti,
        isJackPisti: res.isJackPisti,
        cardsCaptured: res.cardsCaptured,
      });
    } else {
      this.broadcaster.emitRoomEvent(room, 'card_played', { playerId: player.id });
    }

    if (res.dealtNewHands) {
      this.addLog(room, 'Kartlar bitti — desteden dörder yeni kart dağıtıldı.', 'info');
    }

    if (res.matchEnded && res.winningSideId) {
      const winnerSide = room.pisti.sides.find((s) => s.id === res.winningSideId);
      const winnerPlayer =
        room.players.find((p) => p.id === winnerSide?.memberIds[0]) ?? player;
      this.finishMatch(room, winnerPlayer);
      return { ok: true };
    }

    if (res.roundEnded) {
      this.broadcaster.emitRoomEvent(room, 'pisti_round_end', {
        roundNumber: room.pisti.roundNumber,
      });
      this.addLog(
        room,
        `El #${room.pisti.roundNumber} tamamlandı! Yeni el dağıtılıyor (Hedef: ${room.pisti.targetScore}).`,
        'info',
      );
      startPistiRound(room.pisti);
    }

    const nextId = this.getNextActivePlayerId(room, player.id);
    this.advanceTurn(room, nextId);
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Blackjack (21) Actions
  // ---------------------------------------------------------------------------

  handleBlackjackBet(
    socketId: string,
    amount: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'blackjack' || !room.blackjack) {
      return { ok: false, error: 'Bu oda Blackjack oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Şu anda bahis alınamıyor.' };
    }

    const res = placeBlackjackBet(room.blackjack, player.id, amount);
    if (!res.ok) return res;

    this.addLog(room, `${player.nickname} ${Math.floor(amount)} sanal fiş bahis koydu.`, 'bid');
    this.broadcaster.emitRoomEvent(room, 'blackjack_bet', {
      playerId: player.id,
      amount: Math.floor(amount),
    });

    if (res.roundStarted) {
      this.addLog(room, 'Tüm bahisler alındı — kartlar dağıtıldı!', 'info');
      room.currentTurnPlayerId = room.blackjack.activePlayerId;
      room.turnSequence += 1;
      if (room.blackjack.bjPhase === 'playing') {
        this.scheduleTurnTimer(room);
      } else if (room.blackjack.bjPhase === 'round_over') {
        room.turnEndsAt = null;
        this.addLog(room, 'El sonuçlandı! Yeni tur için devam edebilirsiniz.', 'truth');
        this.broadcaster.emitRoomEvent(room, 'blackjack_round_end');
      }
      this.broadcaster.emitRoomEvent(room, 'card_played');
    }

    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  handleBlackjackAction(
    socketId: string,
    action: BlackjackAction,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'blackjack' || !room.blackjack) {
      return { ok: false, error: 'Bu oda Blackjack oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Şu anda hamle yapılamaz.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Geçersiz veya eski hamle.' };
    }

    const res = performBlackjackAction(room.blackjack, player.id, action);
    if (!res.ok) return res;

    const actionLabels: Record<BlackjackAction, string> = {
      hit: 'kart çekti (Hit)',
      stand: 'durdu (Stand)',
      double: 'bahsi ikiye katladı (Double Down)',
      split: 'elini böldü (Split)',
    };
    this.addLog(room, `${player.nickname} ${actionLabels[action]}.`, 'claim');
    this.broadcaster.emitRoomEvent(room, 'blackjack_action', {
      playerId: player.id,
      action,
    });

    room.currentTurnPlayerId = room.blackjack.activePlayerId;
    room.turnSequence += 1;

    if (res.roundEnded) {
      if (room.turnTimer) {
        clearTimeout(room.turnTimer);
        room.turnTimer = null;
      }
      room.turnEndsAt = null;
      for (const p of room.players) {
        const bp = room.blackjack.players[p.id];
        if (bp?.isEliminated && !p.isEliminated) {
          p.isEliminated = true;
          p.expression = 'defeat';
          this.addLog(room, `${p.nickname} fişlerini tükettiği için elendi.`, 'elimination');
        }
      }
      this.addLog(room, 'Krupiye (Dealer) oynadı — el sonuçlandı!', 'truth');
      this.broadcaster.emitRoomEvent(room, 'blackjack_round_end');
    } else if (room.blackjack.bjPhase === 'playing') {
      this.scheduleTurnTimer(room);
    }

    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  handleBlackjackNextRound(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;

    if (room.settings.gameMode !== 'blackjack' || !room.blackjack) {
      return { ok: false, error: 'Bu oda Blackjack oynamıyor.' };
    }
    if (!player.isHost) {
      return { ok: false, error: 'Yeni eli yalnızca oda kurucusu başlatabilir.' };
    }
    if (room.blackjack.bjPhase !== 'round_over') {
      return { ok: false, error: 'Mevcut el henüz bitmedi.' };
    }

    const nextRes = startNextBlackjackRound(room.blackjack);
    if (!nextRes.ok) {
      return { ok: false, error: nextRes.error || 'Yeni el başlatılamadı.' };
    }
    // Elenen oyuncuları senkronize et
    for (const p of room.players) {
      const bp = room.blackjack.players[p.id];
      if (bp?.isEliminated) {
        p.isEliminated = true;
        p.expression = 'defeat';
      }
    }
    room.currentTurnPlayerId = null;
    room.turnEndsAt = null;
    room.turnSequence += 1;
    this.addLog(room, `El #${room.blackjack.roundNumber} — Bahisler açıldı!`, 'info');
    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Poker (Texas Hold'em) Actions
  // ---------------------------------------------------------------------------

  handlePokerAction(
    socketId: string,
    action: PokerAction,
    amount: number | undefined,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;
    if (room.settings.gameMode !== 'poker' || !room.poker) {
      return { ok: false, error: 'Bu oda Poker oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Şu anda hamle yapılamaz.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Geçersiz veya eski hamle.' };
    }

    const res = performPokerAction(room.poker, player.id, action, amount);
    if (!res.ok) return res;

    this.addLog(room, `${player.nickname}: ${room.poker.players[player.id]?.lastActionLabel ?? action}`, 'claim');
    this.broadcaster.emitRoomEvent(room, 'poker_action', { playerId: player.id, action });

    room.currentTurnPlayerId = room.poker.activePlayerId;
    room.turnSequence += 1;

    if (res.handEnded) {
      if (room.turnTimer) {
        clearTimeout(room.turnTimer);
        room.turnTimer = null;
      }
      room.turnEndsAt = null;
      for (const p of room.players) {
        if (room.poker.players[p.id]?.isEliminated) {
          p.isEliminated = true;
          p.expression = 'defeat';
        }
      }
      if (room.poker.winnerSummary) {
        this.addLog(room, room.poker.winnerSummary, 'truth');
      }
      this.broadcaster.emitRoomEvent(room, 'poker_hand_end');
    } else {
      this.scheduleTurnTimer(room);
    }

    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  handlePokerNextHand(socketId: string): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;
    if (room.settings.gameMode !== 'poker' || !room.poker) {
      return { ok: false, error: 'Bu oda Poker oynamıyor.' };
    }
    if (!player.isHost) {
      return { ok: false, error: 'Yeni eli yalnızca oda kurucusu başlatabilir.' };
    }
    if (room.poker.street !== 'showdown') {
      return { ok: false, error: 'Mevcut el henüz bitmedi.' };
    }

    const res = startNextPokerHand(room.poker);
    if (!res.ok) {
      const winner = room.players.find((p) => !p.isEliminated) ?? room.players[0];
      this.finishMatch(room, winner);
      return { ok: true };
    }

    room.currentTurnPlayerId = room.poker.activePlayerId;
    room.turnSequence += 1;
    this.scheduleTurnTimer(room);
    this.addLog(room, `El #${room.poker.handNumber} — Yeni kartlar dağıtıldı!`, 'info');
    this.broadcaster.emitRoomState(room);
    return { ok: true };
  }

  // ---------------------------------------------------------------------------
  // Klasik Blöf Actions
  // ---------------------------------------------------------------------------

  handleBluffPlay(
    socketId: string,
    cardIds: string[],
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;
    if (room.settings.gameMode !== 'bluff' || !room.bluff) {
      return { ok: false, error: 'Bu oda Blöf oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Mevcut açılışın bitmesini bekleyin.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'Sıra sizde değil.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Geçersiz veya eski hamle.' };
    }

    const res = playBluffCards(room.bluff, player.id, player.nickname, cardIds, room.turnSequence);
    if (!res.ok) return res;

    if (res.winnerId) {
      const winner = room.players.find((p) => p.id === res.winnerId) ?? player;
      this.finishMatch(room, winner);
      return { ok: true };
    }

    player.stats.cardsPlayed += res.count;
    player.expression = 'confident';
    this.addLog(
      room,
      `${player.nickname} ${res.count} kartı kapalı oynadı — "${res.count}× ${res.declaredRank}".`,
      'claim',
    );
    this.broadcaster.emitRoomEvent(room, 'bluff_play', { playerId: player.id, count: res.count });
    const nextId = this.getNextActivePlayerId(room, player.id);
    this.advanceTurn(room, nextId);
    return { ok: true };
  }

  handleBluffChallenge(
    socketId: string,
    turnSequence: number,
  ): { ok: true } | { ok: false; error: string } {
    const ctx = this.getSocketContext(socketId);
    if (!ctx) return { ok: false, error: 'Bir odada değilsiniz.' };
    const { room, player } = ctx;
    if (room.settings.gameMode !== 'bluff' || !room.bluff) {
      return { ok: false, error: 'Bu oda Blöf oynamıyor.' };
    }
    if (room.phase !== 'playing') {
      return { ok: false, error: 'Şu anda itiraz edilemez.' };
    }
    if (room.currentTurnPlayerId !== player.id) {
      return { ok: false, error: 'Sıra sizde değil.' };
    }
    if (!room.bluff.currentClaim || room.bluff.currentClaim.playerId === player.id) {
      return { ok: false, error: 'İtiraz edilecek bir hamle yok.' };
    }
    if (turnSequence !== room.turnSequence) {
      return { ok: false, error: 'Geçersiz veya eski hamle.' };
    }

    if (room.turnTimer) {
      clearTimeout(room.turnTimer);
      room.turnTimer = null;
    }

    const { result, wasBluff, pickupPlayerId, winnerId } = resolveBluffChallenge(
      room.bluff,
      player.id,
      player.nickname,
    );

    this.addLog(
      room,
      wasBluff
        ? `BLÖF YAKALANDI! ${result.accusedName} ortadaki ${result.pileSize} kartı eline aldı.`
        : `DOĞRU ÇIKTI! ${result.challengerName} ortadaki ${result.pileSize} kartı eline aldı.`,
      wasBluff ? 'bluff' : 'truth',
    );
    this.broadcaster.emitRoomEvent(room, 'bluff_challenge', {
      wasBluff,
      pickupPlayerId,
    });

    if (winnerId) {
      const winner = room.players.find((p) => p.id === winnerId) ?? player;
      this.finishMatch(room, winner);
      return { ok: true };
    }

    room.phase = 'revealing';
    room.turnEndsAt = null;
    room.revealEndsAt = Date.now() + env.revealDurationMs;
    this.broadcaster.emitRoomState(room);

    room.revealTimer = setTimeout(() => {
      const r = this.rooms.get(room.code);
      if (!r || r.phase !== 'revealing') return;
      r.phase = 'playing';
      r.revealEndsAt = null;
      this.advanceTurn(r, pickupPlayerId);
    }, env.revealDurationMs);

    return { ok: true };
  }

  toPublicStateForPlayer(room: Room, recipientPlayerId: string): GamePublicState {
    const activeIds = this.getActivePlayers(room).map((p) => p.id);
    const players: PlayerPublicView[] = room.players
      .slice()
      .sort((a, b) => a.seatIndex - b.seatIndex)
      .map((p) => ({
        id: p.id,
        nickname: p.nickname,
        characterId: p.characterId,
        isHost: p.isHost,
        isReady: p.isReady,
        isConnected: p.isConnected,
        isEliminated: p.isEliminated,
        strikes: p.strikes,
        expression: p.expression,
        stats: { ...p.stats },
        seatIndex: p.seatIndex,
      }));

    return {
      roomCode: room.code,
      phase: room.phase,
      settings: { ...room.settings },
      players,
      currentTurnPlayerId: room.currentTurnPlayerId,
      turnEndsAt: room.turnEndsAt,
      turnSequence: room.turnSequence,
      winnerId: room.winnerId,
      deck: room.deck ? toDeckPublicState(room.deck, recipientPlayerId) : null,
      dice: room.dice ? toDicePublicState(room.dice, activeIds, recipientPlayerId) : null,
      pisti: room.pisti ? toPistiPublicState(room.pisti, recipientPlayerId) : null,
      blackjack: room.blackjack ? toBlackjackPublicState(room.blackjack, recipientPlayerId) : null,
      poker: room.poker ? toPokerPublicState(room.poker, recipientPlayerId) : null,
      bluff: room.bluff ? toBluffPublicState(room.bluff, recipientPlayerId) : null,
      log: room.log.slice(-30),
      revealEndsAt: room.revealEndsAt,
      createdAt: room.createdAt,
      matchNumber: room.matchNumber,
    };
  }
}
