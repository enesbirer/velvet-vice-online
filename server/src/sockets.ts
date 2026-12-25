import { Server, Socket } from 'socket.io';
import { ClientToServerEvents, ServerToClientEvents } from '@velvet-vice/shared';
import { Room, RoomManager } from './roomManager';

export type VelvetIO = Server<ClientToServerEvents, ServerToClientEvents>;
export type VelvetSocket = Socket<ClientToServerEvents, ServerToClientEvents>;

export function createSocketServer(io: VelvetIO): RoomManager {
  const manager = new RoomManager({
    emitRoomState: (room: Room) => {
      for (const player of room.players) {
        if (!player.socketId || !player.isConnected) continue;
        const payload = manager.toPublicStateForPlayer(room, player.id);
        io.to(player.socketId).emit('room:state', payload);
      }
    },
    emitRoomEvent: (room, type, payload) => {
      io.to(room.code).emit('game:event', { type, payload });
    },
    emitRoomClosed: (roomCode, reason) => {
      io.to(roomCode).emit('room:closed', reason);
    },
  });

  io.on('connection', (socket: VelvetSocket) => {
    socket.on('room:create', (payload, cb) => {
      const res = manager.createRoom(
        socket.id,
        payload?.nickname ?? '',
        payload?.characterId ?? 'vesper',
        payload?.settings,
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.code);
      cb?.({ ok: true, data: res.session });
    });

    socket.on('room:join', (payload, cb) => {
      const res = manager.joinRoom(
        socket.id,
        payload?.roomCode ?? '',
        payload?.nickname ?? '',
        payload?.characterId ?? 'dante',
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.code);
      cb?.({ ok: true, data: res.session });
    });

    socket.on('room:reconnect', (payload, cb) => {
      const res = manager.reconnect(
        socket.id,
        payload?.roomCode ?? '',
        payload?.reconnectToken ?? '',
      );
      if (!res.ok) {
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.code);
      cb?.({ ok: true, data: res.session });
    });

    socket.on('room:leave', (cb) => {
      const ctx = manager.getSocketContext(socket.id);
      if (ctx) {
        socket.leave(ctx.room.code);
      }
      manager.leaveRoom(socket.id);
      cb?.({ ok: true });
    });

    socket.on('room:update_character', (payload, cb) => {
      const res = manager.updateCharacter(socket.id, payload?.characterId);
      cb?.(res);
    });

    socket.on('room:toggle_ready', (cb) => {
      const res = manager.toggleReady(socket.id);
      cb?.(res);
    });

    socket.on('room:update_settings', (payload, cb) => {
      const res = manager.updateSettings(socket.id, payload?.settings ?? {});
      cb?.(res);
    });

    socket.on('room:start_game', (cb) => {
      const res = manager.startGame(socket.id);
      cb?.(res);
    });

    socket.on('room:play_again', (cb) => {
      const res = manager.playAgain(socket.id);
      cb?.(res);
    });

    socket.on('room:return_to_lobby', (cb) => {
      const res = manager.returnToLobby(socket.id);
      cb?.(res);
    });

    socket.on('matchmaking:join', (payload, cb) => {
      const rawMode = payload?.gameMode;
      const mode =
        rawMode === 'dice' ||
        rawMode === 'pisti' ||
        rawMode === 'blackjack' ||
        rawMode === 'poker' ||
        rawMode === 'bluff'
          ? rawMode
          : 'deck';
      socket.emit('matchmaking:status', {
        searching: true,
        mode,
        playersWaiting: manager.getMatchmakingQueueSize(mode) + 1,
      });
      const res = manager.findOrCreatePublicRoom(
        socket.id,
        payload?.nickname ?? '',
        payload?.characterId ?? 'nico',
        mode,
      );
      if (!res.ok) {
        socket.emit('matchmaking:status', { searching: false, mode });
        cb?.({ ok: false, error: res.error });
        return;
      }
      socket.join(res.room.code);
      socket.emit('matchmaking:status', { searching: false, mode });
      cb?.({
        ok: true,
        data: { roomCode: res.room.code, searching: false, session: res.session },
      });
    });

    socket.on('matchmaking:leave', (cb) => {
      manager.cancelMatchmaking(socket.id);
      socket.emit('matchmaking:status', { searching: false });
      cb?.({ ok: true });
    });

    socket.on('deck:play_cards', (payload, cb) => {
      const res = manager.handleDeckPlay(
        socket.id,
        Array.isArray(payload?.cardIds) ? payload.cardIds : [],
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('deck:challenge', (payload, cb) => {
      const res = manager.handleDeckChallenge(socket.id, Number(payload?.turnSequence ?? -1));
      cb?.(res);
    });

    socket.on('dice:place_bid', (payload, cb) => {
      const face = Number(payload?.face) as 1 | 2 | 3 | 4 | 5 | 6;
      const quantity = Number(payload?.quantity);
      const res = manager.handleDiceBid(
        socket.id,
        quantity,
        face,
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('dice:challenge', (payload, cb) => {
      const res = manager.handleDiceChallenge(socket.id, Number(payload?.turnSequence ?? -1));
      cb?.(res);
    });

    socket.on('pisti:play_card', (payload, cb) => {
      const res = manager.handlePistiPlay(
        socket.id,
        String(payload?.cardId ?? ''),
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('blackjack:place_bet', (payload, cb) => {
      const res = manager.handleBlackjackBet(socket.id, Number(payload?.amount ?? 0));
      cb?.(res);
    });

    socket.on('blackjack:action', (payload, cb) => {
      const action = payload?.action;
      if (action !== 'hit' && action !== 'stand' && action !== 'double' && action !== 'split') {
        cb?.({ ok: false, error: 'Geçersiz hamle.' });
        return;
      }
      const res = manager.handleBlackjackAction(
        socket.id,
        action,
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('blackjack:next_round', (cb) => {
      const res = manager.handleBlackjackNextRound(socket.id);
      cb?.(res);
    });

    socket.on('poker:action', (payload, cb) => {
      const action = payload?.action;
      if (
        action !== 'check' &&
        action !== 'bet' &&
        action !== 'call' &&
        action !== 'raise' &&
        action !== 'fold' &&
        action !== 'all_in'
      ) {
        cb?.({ ok: false, error: 'Geçersiz poker hamlesi.' });
        return;
      }
      const res = manager.handlePokerAction(
        socket.id,
        action,
        payload?.amount,
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('poker:next_hand', (cb) => {
      const res = manager.handlePokerNextHand(socket.id);
      cb?.(res);
    });

    socket.on('bluff:play_cards', (payload, cb) => {
      const res = manager.handleBluffPlay(
        socket.id,
        Array.isArray(payload?.cardIds) ? payload.cardIds : [],
        Number(payload?.turnSequence ?? -1),
      );
      cb?.(res);
    });

    socket.on('bluff:challenge', (payload, cb) => {
      const res = manager.handleBluffChallenge(socket.id, Number(payload?.turnSequence ?? -1));
      cb?.(res);
    });

    socket.on('disconnect', () => {
      manager.handleDisconnect(socket.id);
    });
  });

  return manager;
}
