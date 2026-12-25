import React, { useEffect, useRef, useState } from 'react';
import {
  CharacterId,
  GameMode,
  GamePublicState,
} from '@velvet-vice/shared';
import { CasinoBackground } from './components/CasinoBackground';
import { MainMenu } from './components/MainMenu';
import { CharacterSelectModal } from './components/CharacterSelectModal';
import { JoinRoomModal } from './components/JoinRoomModal';
import { HowToPlayModal } from './components/HowToPlayModal';
import { SettingsModal } from './components/SettingsModal';
import { LobbyView } from './components/LobbyView';
import { GameTableView } from './components/GameTableView';
import { ResultsView } from './components/ResultsView';
import { getSocket, loadSession, saveSession } from './lib/socket';
import { useGameSettings } from './lib/settings';
import { audio } from './lib/audio';

const NICKNAME_KEY = 'velvet_vice_nickname';
const CHARACTER_KEY = 'velvet_vice_character';

export function App() {
  const { settings, updateSettings } = useGameSettings();
  const [socketConnected, setSocketConnected] = useState(false);

  const [nickname, setNicknameState] = useState<string>(() => {
    try {
      return localStorage.getItem(NICKNAME_KEY) || '';
    } catch {
      return '';
    }
  });
  const [characterId, setCharacterIdState] = useState<CharacterId>(() => {
    try {
      return (localStorage.getItem(CHARACTER_KEY) as CharacterId) || 'vesper';
    } catch {
      return 'vesper';
    }
  });
  const [preferredMode, setPreferredMode] = useState<GameMode>('deck');

  const [roomState, setRoomState] = useState<GamePublicState | null>(null);
  const [myPlayerId, setMyPlayerId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [matchmakingStatus, setMatchmakingStatus] = useState<
    'idle' | 'searching' | 'found' | 'joining' | 'cancelled' | 'error'
  >('idle');

  const [showCharacters, setShowCharacters] = useState(false);
  const [showJoin, setShowJoin] = useState(false);
  const [joinInitialCode, setJoinInitialCode] = useState('');
  const [showRules, setShowRules] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  const myPlayerIdRef = useRef<string | null>(null);
  myPlayerIdRef.current = myPlayerId;

  const setNickname = (val: string) => {
    setNicknameState(val);
    setError(null);
    try {
      localStorage.setItem(NICKNAME_KEY, val);
    } catch {
      // ignore
    }
  };

  const setCharacterId = (id: CharacterId) => {
    setCharacterIdState(id);
    try {
      localStorage.setItem(CHARACTER_KEY, id);
    } catch {
      // ignore
    }
    if (roomState && roomState.phase === 'lobby') {
      getSocket().emit('room:update_character', { characterId: id }, (res) => {
        if (res && !res.ok) setError(res.error || 'Could not change character.');
      });
    }
  };

  // Unlock audio on first user gesture
  useEffect(() => {
    const unlock = () => {
      audio.unlock();
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    return () => {
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
    };
  }, []);

  // Clear transient error after 4s
  useEffect(() => {
    if (!error) return;
    const t = window.setTimeout(() => setError(null), 4500);
    return () => window.clearTimeout(t);
  }, [error]);

  // Check ?room=CODE invitation link
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const code = params.get('room');
    if (code && !roomState) {
      setJoinInitialCode(code.toUpperCase());
      setShowJoin(true);
    }
  }, [roomState]);

  // Socket lifecycle & reconnection
  useEffect(() => {
    const socket = getSocket();

    const tryReconnect = () => {
      const saved = loadSession();
      if (!saved) return;
      socket.emit(
        'room:reconnect',
        { roomCode: saved.roomCode, reconnectToken: saved.reconnectToken },
        (res) => {
          if (res.ok && res.data) {
            setMyPlayerId(res.data.playerId);
          } else {
            saveSession(null);
          }
        },
      );
    };

    const onConnect = () => {
      setSocketConnected(true);
      tryReconnect();
    };
    const onDisconnect = () => setSocketConnected(false);

    const onRoomState = (state: GamePublicState) => {
      setRoomState(state);
    };

    const onRoomClosed = (reason: string) => {
      setRoomState(null);
      setMyPlayerId(null);
      saveSession(null);
      setError(reason || 'The room was closed.');
    };

    const onGameEvent = (evt: { type: string; payload?: Record<string, unknown> }) => {
      switch (evt.type) {
        case 'match_started':
          audio.cardShuffle();
          break;
        case 'card_played':
          audio.cardPlace();
          break;
        case 'dice_rolled':
          audio.diceRoll();
          break;
        case 'bid_placed':
          audio.chipClink();
          break;
        case 'challenge_resolved': {
          const isBluff = evt.payload?.wasBluff === true || evt.payload?.wasValid === false;
          if (isBluff) {
            audio.revealBluff();
          } else {
            audio.revealTruth();
          }
          setTimeout(() => audio.strike(), 320);
          break;
        }
        case 'player_eliminated':
          audio.elimination();
          break;
        case 'match_finished': {
          const winnerId = evt.payload?.winnerId as string | undefined;
          if (winnerId && winnerId === myPlayerIdRef.current) {
            audio.victory();
          } else {
            audio.defeat();
          }
          break;
        }
        case 'pisti_capture':
          if (evt.payload?.isPisti || evt.payload?.isJackPisti) {
            audio.revealTruth();
          } else {
            audio.cardPlace();
          }
          break;
        case 'blackjack_bet':
          audio.chipClink();
          break;
        case 'blackjack_round_end':
        case 'poker_hand_end':
          audio.revealTruth();
          break;
        case 'poker_action':
          audio.chipClink();
          break;
        case 'bluff_play':
          audio.cardPlace();
          break;
        case 'bluff_challenge':
          if (evt.payload?.wasBluff) audio.revealBluff();
          else audio.revealTruth();
          break;
        default:
          break;
      }
    };

    const onMatchmakingStatus = (status: { searching: boolean }) => {
      if (status.searching) {
        setMatchmakingStatus('searching');
      }
    };

    socket.on('connect', onConnect);
    socket.on('disconnect', onDisconnect);
    socket.on('room:state', onRoomState);
    socket.on('room:closed', onRoomClosed);
    socket.on('game:event', onGameEvent);
    socket.on('matchmaking:status', onMatchmakingStatus);

    if (socket.connected) {
      onConnect();
    }

    return () => {
      socket.off('connect', onConnect);
      socket.off('disconnect', onDisconnect);
      socket.off('room:state', onRoomState);
      socket.off('room:closed', onRoomClosed);
      socket.off('game:event', onGameEvent);
      socket.off('matchmaking:status', onMatchmakingStatus);
    };
  }, []);

  const ensureNickname = (): string | null => {
    const trimmed = nickname.trim();
    if (trimmed.length < 2) {
      setError('Lütfen en az 2 karakterli bir takma ad girin.');
      return null;
    }
    return trimmed;
  };

  const handleCreateRoom = () => {
    audio.click();
    const nick = ensureNickname();
    if (!nick) return;
    setBusy(true);
    setError(null);
    getSocket().emit(
      'room:create',
      {
        nickname: nick,
        characterId,
        settings: { gameMode: preferredMode, isPublic: false },
      },
      (res) => {
        setBusy(false);
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not create room.');
          return;
        }
        setMyPlayerId(res.data.playerId);
        saveSession(res.data);
      },
    );
  };

  const handleJoinRoom = (code: string) => {
    audio.click();
    const nick = ensureNickname();
    if (!nick) return;
    setBusy(true);
    setError(null);
    getSocket().emit(
      'room:join',
      { roomCode: code, nickname: nick, characterId },
      (res) => {
        setBusy(false);
        if (!res.ok || !res.data) {
          setError(res.error || 'Could not join room.');
          return;
        }
        setShowJoin(false);
        setMyPlayerId(res.data.playerId);
        saveSession(res.data);
        // Clean ?room= param from URL
        if (window.location.search.includes('room=')) {
          window.history.replaceState({}, '', window.location.pathname);
        }
      },
    );
  };

  const handleQuickMatch = () => {
    audio.click();
    if (matchmakingStatus === 'searching' || matchmakingStatus === 'joining') return;
    const nick = ensureNickname();
    if (!nick) return;
    if (!socketConnected) {
      setMatchmakingStatus('error');
      setError('Bağlantı sorunu oluştu.');
      return;
    }
    setBusy(true);
    setError(null);
    setMatchmakingStatus('searching');
    getSocket().emit(
      'matchmaking:join',
      { nickname: nick, characterId, gameMode: preferredMode },
      (res) => {
        setBusy(false);
        if (!res.ok || !res.data?.roomCode) {
          setMatchmakingStatus('error');
          setError(res.error || 'Bağlantı sorunu oluştu.');
          return;
        }
        setMatchmakingStatus('found');
        setTimeout(() => setMatchmakingStatus('joining'), 180);
        if (res.data.session) {
          setMyPlayerId(res.data.session.playerId);
          saveSession(res.data.session);
        }
        setTimeout(() => setMatchmakingStatus('idle'), 700);
      },
    );
  };

  const handleCancelMatchmaking = () => {
    audio.click();
    getSocket().emit('matchmaking:leave');
    setBusy(false);
    setMatchmakingStatus('cancelled');
    setTimeout(() => setMatchmakingStatus('idle'), 2200);
  };

  // Capture playerId after Quick Match if not yet set
  useEffect(() => {
    if (roomState && !myPlayerId && nickname.trim()) {
      const match = roomState.players.find(
        (p) => p.nickname.toLowerCase() === nickname.trim().toLowerCase(),
      );
      if (match) setMyPlayerId(match.id);
    }
  }, [roomState, myPlayerId, nickname]);

  const handleLeaveRoom = () => {
    audio.click();
    getSocket().emit('room:leave');
    saveSession(null);
    setRoomState(null);
    setMyPlayerId(null);
  };

  const takenCharacters =
    roomState && myPlayerId
      ? roomState.players.filter((p) => p.id !== myPlayerId).map((p) => p.characterId)
      : [];

  return (
    <div className="relative min-h-screen w-full overflow-x-hidden bg-[#090708]">
      <CasinoBackground
        ambientGlow={settings.ambientGlow}
        reducedMotion={settings.reducedMotion}
      />

      {!roomState ? (
        <MainMenu
          nickname={nickname}
          setNickname={setNickname}
          characterId={characterId}
          gameMode={preferredMode}
          setGameMode={setPreferredMode}
          isConnected={socketConnected}
          muted={settings.muted}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onCreateRoom={handleCreateRoom}
          onOpenJoin={() => {
            audio.click();
            setShowJoin(true);
          }}
          onQuickMatch={handleQuickMatch}
          onOpenCharacters={() => {
            audio.click();
            setShowCharacters(true);
          }}
          onOpenRules={() => {
            audio.click();
            setShowRules(true);
          }}
          onOpenSettings={() => {
            audio.click();
            setShowSettings(true);
          }}
          error={error}
          busy={busy}
        />
      ) : roomState.phase === 'lobby' ? (
        <LobbyView
          state={roomState}
          myPlayerId={myPlayerId || ''}
          onToggleReady={() => {
            audio.click();
            getSocket().emit('room:toggle_ready');
          }}
          onUpdateSettings={(patch) => {
            audio.click();
            getSocket().emit('room:update_settings', { settings: patch }, (res) => {
              if (res && !res.ok) setError(res.error || 'Could not update settings.');
            });
          }}
          onStartGame={() => {
            audio.click();
            getSocket().emit('room:start_game', (res) => {
              if (res && !res.ok) setError(res.error || 'Cannot start game yet.');
            });
          }}
          onLeave={handleLeaveRoom}
          onOpenCharacters={() => setShowCharacters(true)}
          error={error}
        />
      ) : roomState.phase === 'finished' ? (
        <ResultsView
          state={roomState}
          myPlayerId={myPlayerId || ''}
          onPlayAgain={() => {
            audio.click();
            getSocket().emit('room:play_again', (res) => {
              if (res && !res.ok) setError(res.error || 'Could not restart.');
            });
          }}
          onReturnToLobby={() => {
            audio.click();
            getSocket().emit('room:return_to_lobby');
          }}
          onLeave={handleLeaveRoom}
        />
      ) : (
        <GameTableView
          state={roomState}
          myPlayerId={myPlayerId || ''}
          muted={settings.muted}
          onToggleMute={() => updateSettings({ muted: !settings.muted })}
          onOpenSettings={() => setShowSettings(true)}
          onLeave={handleLeaveRoom}
          onDeckPlay={(cardIds) => {
            getSocket().emit(
              'deck:play_cards',
              { cardIds, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Invalid move.');
              },
            );
          }}
          onDeckChallenge={() => {
            getSocket().emit(
              'deck:challenge',
              { turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Cannot challenge now.');
              },
            );
          }}
          onDiceBid={(quantity, face) => {
            getSocket().emit(
              'dice:place_bid',
              { quantity, face, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Invalid bid.');
              },
            );
          }}
          onDiceChallenge={() => {
            getSocket().emit(
              'dice:challenge',
              { turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Şu anda itiraz edilemez.');
              },
            );
          }}
          onPistiPlay={(cardId) => {
            getSocket().emit(
              'pisti:play_card',
              { cardId, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Geçersiz kart hamlesi.');
              },
            );
          }}
          onBlackjackBet={(amount) => {
            getSocket().emit('blackjack:place_bet', { amount }, (res) => {
              if (res && !res.ok) setError(res.error || 'Bahis konulamadı.');
            });
          }}
          onBlackjackAction={(action) => {
            getSocket().emit(
              'blackjack:action',
              { action, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Geçersiz hamle.');
              },
            );
          }}
          onBlackjackNextRound={() => {
            getSocket().emit('blackjack:next_round', (res) => {
              if (res && !res.ok) setError(res.error || 'Yeni el başlatılamadı.');
            });
          }}
          onPokerAction={(action, amount) => {
            getSocket().emit(
              'poker:action',
              { action, amount, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Geçersiz poker hamlesi.');
              },
            );
          }}
          onPokerNextHand={() => {
            getSocket().emit('poker:next_hand', (res) => {
              if (res && !res.ok) setError(res.error || 'Yeni el başlatılamadı.');
            });
          }}
          onBluffPlay={(cardIds) => {
            getSocket().emit(
              'bluff:play_cards',
              { cardIds, turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Geçersiz hamle.');
              },
            );
          }}
          onBluffChallenge={() => {
            getSocket().emit(
              'bluff:challenge',
              { turnSequence: roomState.turnSequence },
              (res) => {
                if (res && !res.ok) setError(res.error || 'Şu anda itiraz edilemez.');
              },
            );
          }}
          error={error}
        />
      )}

      {showCharacters && (
        <CharacterSelectModal
          selectedId={characterId}
          takenIds={takenCharacters}
          onSelect={setCharacterId}
          onClose={() => setShowCharacters(false)}
        />
      )}

      {showJoin && (
        <JoinRoomModal
          initialCode={joinInitialCode}
          busy={busy}
          error={error}
          onSubmit={handleJoinRoom}
          onClose={() => setShowJoin(false)}
        />
      )}

      {showRules && <HowToPlayModal onClose={() => setShowRules(false)} />}

      {showSettings && (
        <SettingsModal
          settings={settings}
          onChange={updateSettings}
          onClose={() => setShowSettings(false)}
        />
      )}

      {/* Hızlı Eşleşme Durum Bildirimi */}
      {matchmakingStatus !== 'idle' && !roomState && (
        <div className="fixed bottom-5 left-1/2 z-50 flex -translate-x-1/2 items-center gap-3 rounded-full border border-[#d4af37]/50 bg-[#160f13]/95 px-5 py-2.5 text-xs text-[#f3e6cf] shadow-[0_12px_36px_rgba(0,0,0,0.85)] backdrop-blur">
          {(matchmakingStatus === 'searching' || matchmakingStatus === 'joining') && (
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#f3dc8a] border-t-transparent" />
          )}
          <span className="font-semibold">
            {matchmakingStatus === 'searching'
              ? 'Oyuncular aranıyor…'
              : matchmakingStatus === 'found'
                ? 'Eşleşme bulundu!'
                : matchmakingStatus === 'joining'
                  ? 'Lobiye katılıyorsun…'
                  : matchmakingStatus === 'cancelled'
                    ? 'Eşleşme iptal edildi.'
                    : 'Bağlantı sorunu oluştu.'}
          </span>
          {(matchmakingStatus === 'searching' || matchmakingStatus === 'joining') && (
            <button
              type="button"
              onClick={handleCancelMatchmaking}
              className="rounded-full border border-red-400/50 bg-red-950/60 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-red-200 hover:bg-red-900/70"
            >
              İptal Et
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export default App;
