import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Server } from 'socket.io';
import { io as ioClient, Socket } from 'socket.io-client';
import {
  AckResult,
  ClientSessionInfo,
  ClientToServerEvents,
  GamePublicState,
  ServerToClientEvents,
} from '@velvet-vice/shared';
import { createSocketServer } from '../sockets';

type TestClient = Socket<ServerToClientEvents, ClientToServerEvents>;

function connectClient(url: string): Promise<TestClient> {
  return new Promise((resolve, reject) => {
    const client: TestClient = ioClient(url, {
      transports: ['websocket'],
      forceNew: true,
    });
    client.once('connect', () => resolve(client));
    client.once('connect_error', reject);
  });
}

function emitAck<T = unknown>(
  fn: (cb: (res: AckResult<T>) => void) => void,
): Promise<AckResult<T>> {
  return new Promise((resolve) => fn(resolve));
}

function waitForState(
  client: TestClient,
  predicate: (s: GamePublicState) => boolean,
  timeoutMs = 5000,
): Promise<GamePublicState> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      client.off('room:state', handler);
      reject(new Error('Timed out waiting for matching room:state'));
    }, timeoutMs);

    const handler = (s: GamePublicState) => {
      if (predicate(s)) {
        clearTimeout(timer);
        client.off('room:state', handler);
        resolve(s);
      }
    };
    client.on('room:state', handler);
  });
}

test('4-player real-time Socket.IO room lifecycle, deck privacy, challenge, and reconnect', async () => {
  const httpServer = http.createServer();
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const manager = createSocketServer(io);

  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const c1 = await connectClient(url);
  const c2 = await connectClient(url);
  const c3 = await connectClient(url);
  const c4 = await connectClient(url);

  const states = new Map<TestClient, GamePublicState>();
  [c1, c2, c3, c4].forEach((c) => {
    c.on('room:state', (s) => states.set(c, s));
  });

  try {
    // 1. Create room with host c1
    const created = await emitAck<ClientSessionInfo>((cb) =>
      c1.emit('room:create', { nickname: 'Vesper', characterId: 'vesper', settings: { gameMode: 'deck', maxPlayers: 4 } }, cb),
    );
    assert.equal(created.ok, true);
    const roomCode = created.data!.roomCode;

    // 2. Join c2, c3, c4
    const j2 = await emitAck<ClientSessionInfo>((cb) =>
      c2.emit('room:join', { roomCode, nickname: 'Dante', characterId: 'dante' }, cb),
    );
    const j3 = await emitAck<ClientSessionInfo>((cb) =>
      c3.emit('room:join', { roomCode, nickname: 'Ruby', characterId: 'ruby' }, cb),
    );
    const j4 = await emitAck<ClientSessionInfo>((cb) =>
      c4.emit('room:join', { roomCode, nickname: 'Viktor', characterId: 'viktor' }, cb),
    );
    assert.equal(j2.ok && j3.ok && j4.ok, true);

    // 3. Cannot start before players are ready
    const earlyStart = await emitAck((cb) => c1.emit('room:start_game', cb));
    assert.equal(earlyStart.ok, false);

    // Ready up c2, c3, c4
    await emitAck((cb) => c2.emit('room:toggle_ready', cb));
    await emitAck((cb) => c3.emit('room:toggle_ready', cb));
    await emitAck((cb) => c4.emit('room:toggle_ready', cb));

    // 4. Start game
    const pStarted = waitForState(c1, (s) => s.phase === 'playing');
    const startRes = await emitAck((cb) => c1.emit('room:start_game', cb));
    assert.equal(startRes.ok, true);
    const matchState = await pStarted;
    assert.equal(matchState.players.length, 4);

    // Verify each client received 5 distinct secret cards (no shared IDs across hands)
    await new Promise((r) => setTimeout(r, 80));
    const allCardIds = new Set<string>();
    for (const c of [c1, c2, c3, c4]) {
      const s = states.get(c)!;
      assert.equal(s.deck?.myHand.length, 5);
      for (const card of s.deck!.myHand) {
        assert.equal(allCardIds.has(card.id), false, 'cards must be strictly unique per player');
        allCardIds.add(card.id);
      }
    }
    assert.equal(allCardIds.size, 20);

    // 5. Turn player plays 1 card; next player challenges it
    const byPlayerId = new Map<string, TestClient>([
      [created.data!.playerId, c1],
      [j2.data!.playerId, c2],
      [j3.data!.playerId, c3],
      [j4.data!.playerId, c4],
    ]);

    const firstTurnId = matchState.currentTurnPlayerId!;
    const firstClient = byPlayerId.get(firstTurnId)!;
    const firstHand = states.get(firstClient)!.deck!.myHand;
    const pAfterPlay = waitForState(c1, (s) => s.deck?.currentClaim !== null);
    const playRes = await emitAck((cb) =>
      firstClient.emit('deck:play_cards', { cardIds: [firstHand[0].id], turnSequence: matchState.turnSequence }, cb),
    );
    assert.equal(playRes.ok, true);
    const afterPlay = await pAfterPlay;
    assert.equal(afterPlay.deck?.currentClaim?.count, 1);

    const nextTurnId = afterPlay.currentTurnPlayerId!;
    const nextClient = byPlayerId.get(nextTurnId)!;
    const pReveal = waitForState(c1, (s) => s.phase === 'revealing');
    const chalRes = await emitAck((cb) =>
      nextClient.emit('deck:challenge', { turnSequence: afterPlay.turnSequence }, cb),
    );
    assert.equal(chalRes.ok, true);
    const revealState = await pReveal;
    assert.equal(revealState.deck?.lastChallenge?.revealedCards.length, 1);
    const totalStrikes = revealState.players.reduce((sum, p) => sum + p.strikes, 0);
    assert.equal(totalStrikes, 1, 'exactly one player must receive a strike');

    // 6. Test disconnect & reconnect preserving room membership
    c2.disconnect();
    await new Promise((r) => setTimeout(r, 80));
    const c2Re = await connectClient(url);
    const reRes = await emitAck<ClientSessionInfo>((cb) =>
      c2Re.emit('room:reconnect', { roomCode, reconnectToken: j2.data!.reconnectToken }, cb),
    );
    assert.equal(reRes.ok, true);
    assert.equal(reRes.data?.playerId, j2.data!.playerId);
    c2Re.disconnect();
  } finally {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    c4.disconnect();
    manager.disposeAll();
    io.close();
    httpServer.close();
  }
});
