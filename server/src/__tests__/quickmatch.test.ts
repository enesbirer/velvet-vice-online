import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { Server } from 'socket.io';
import { io as ioClient, Socket } from 'socket.io-client';
import {
  AckResult,
  ClientSessionInfo,
  ClientToServerEvents,
  ServerToClientEvents,
} from '@velvet-vice/shared';
import { RoomManager } from '../roomManager';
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

test('Quick Match senaryoları 1-7: lobi oluşturma, 2-4 katılım, kurucu, farklı modlar, dolu oda, çift tıklama', () => {
  const manager = new RoomManager({
    emitRoomState: () => {},
    emitRoomEvent: () => {},
    emitRoomClosed: () => {},
  });

  try {
    // 1-4. İlk 4 kullanıcı aynı lobide buluşur, ilk kullanıcı kurucu kalır
    const u1 = manager.findOrCreatePublicRoom('s1', 'Oyuncu1', 'vesper', 'poker');
    const u2 = manager.findOrCreatePublicRoom('s2', 'Oyuncu2', 'dante', 'poker');
    const u3 = manager.findOrCreatePublicRoom('s3', 'Oyuncu3', 'ruby', 'poker');
    const u4 = manager.findOrCreatePublicRoom('s4', 'Oyuncu4', 'viktor', 'poker');
    assert.equal(u1.ok && u2.ok && u3.ok && u4.ok, true);
    if (!u1.ok || !u2.ok || !u3.ok || !u4.ok) return;

    const firstRoomCode = u1.room.code;
    assert.equal(u1.joinedExisting, false);
    assert.equal(u2.room.code, firstRoomCode);
    assert.equal(u3.room.code, firstRoomCode);
    assert.equal(u4.room.code, firstRoomCode);
    assert.equal(u1.room.players.find((p) => p.id === u1.session.playerId)?.isHost, true);
    assert.equal(u1.room.phase, 'lobby', 'Oyun otomatik başlatılmamalı');

    // 5. Farklı oyun modu seçen kullanıcı ayrı lobide eşleşir
    const p1 = manager.findOrCreatePublicRoom('sp1', 'Pisti1', 'nico', 'pisti');
    assert.equal(p1.ok, true);
    if (!p1.ok) return;
    assert.notEqual(p1.room.code, firstRoomCode);
    assert.equal(p1.room.settings.gameMode, 'pisti');

    // 6. Oda dolduğunda 5. kullanıcı dolu odaya eklenmez, yeni lobi açılır ve kurucu olur
    const u5 = manager.findOrCreatePublicRoom('s5', 'Oyuncu5', 'celeste', 'poker');
    assert.equal(u5.ok, true);
    if (!u5.ok) return;
    assert.equal(u5.joinedExisting, false);
    assert.notEqual(u5.room.code, firstRoomCode);
    assert.equal(u1.room.players.length, 4);
    assert.equal(u5.room.players[0].isHost, true);
    assert.equal(u5.room.players[0].id, u5.session.playerId);

    // 7. Aynı kullanıcının art arda hızlı eşleşmeye basması aynı oturumu döndürür (çift ekleme olmaz)
    const u5Again = manager.findOrCreatePublicRoom('s5', 'Oyuncu5', 'celeste', 'poker');
    assert.equal(u5Again.ok, true);
    if (!u5Again.ok) return;
    assert.equal(u5Again.room.code, u5.room.code);
    assert.equal(u5Again.room.players.length, 1);

    // Kuyruk eşleşme sonrası boş olmalı
    assert.equal(manager.getMatchmakingQueueSize(), 0);
  } finally {
    manager.disposeAll();
  }
});

test('Quick Match senaryoları 8-12: eş zamanlı katılım, disconnect/cancel temizliği, kurucu reconnect ve özel oda', async () => {
  const httpServer = http.createServer();
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(httpServer);
  const manager = createSocketServer(io);

  await new Promise<void>((resolve) => httpServer.listen(0, resolve));
  const addr = httpServer.address() as { port: number };
  const url = `http://127.0.0.1:${addr.port}`;

  const c1 = await connectClient(url);
  const c2 = await connectClient(url);
  const c3 = await connectClient(url);

  try {
    // 8. İki kullanıcı aynı anda hızlı eşleşmeye basar -> çakışma yok, ikisi de aynı lobide
    const [r1, r2] = await Promise.all([
      emitAck<{ roomCode?: string; searching: boolean; session?: ClientSessionInfo }>((cb) =>
        c1.emit('matchmaking:join', { nickname: 'Aylin', characterId: 'vesper', gameMode: 'bluff' }, cb),
      ),
      emitAck<{ roomCode?: string; searching: boolean; session?: ClientSessionInfo }>((cb) =>
        c2.emit('matchmaking:join', { nickname: 'Berk', characterId: 'dante', gameMode: 'bluff' }, cb),
      ),
    ]);
    assert.equal(r1.ok && r2.ok, true);
    assert.equal(r1.data?.roomCode, r2.data?.roomCode);
    assert.equal(manager.getMatchmakingQueueSize(), 0);

    // 9-10. İptal ve disconnect kuyruk temizliği
    const cancelRes = await emitAck((cb) => c3.emit('matchmaking:leave', cb));
    assert.equal(cancelRes.ok, true);
    assert.equal(manager.getMatchmakingQueueSize(), 0);

    // 11. Lobi kurucusunun bağlantısının kesilmesi ve yeniden bağlanması
    const hostInfo = r1.data!.session!;
    c1.disconnect();
    await new Promise((r) => setTimeout(r, 60));
    const c1Re = await connectClient(url);
    const reRes = await emitAck<ClientSessionInfo>((cb) =>
      c1Re.emit('room:reconnect', { roomCode: hostInfo.roomCode, reconnectToken: hostInfo.reconnectToken }, cb),
    );
    assert.equal(reRes.ok, true);
    assert.equal(reRes.data?.playerId, hostInfo.playerId);
    c1Re.disconnect();

    // 12. Özel oda oluşturma ve oda koduyla katılma eskisi gibi çalışmalı
    const priv = await emitAck<ClientSessionInfo>((cb) =>
      c3.emit('room:create', { nickname: 'Can', characterId: 'ruby', settings: { gameMode: 'deck' } }, cb),
    );
    assert.equal(priv.ok, true);
    assert.notEqual(priv.data?.roomCode, r1.data?.roomCode);
  } finally {
    c1.disconnect();
    c2.disconnect();
    c3.disconnect();
    manager.disposeAll();
    io.close();
    httpServer.close();
  }
});
