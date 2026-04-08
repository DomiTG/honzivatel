import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useLobbyStore } from '@/stores/useLobbyStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/Button';
import { getSocket } from '@/lib/socket';
import type { GameState } from '@honzivatel/shared/types/index.js';

export default function LobbyRoom() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { lobby, countdown, setLobby, addPlayer, removePlayer, setPlayerReady, setCountdown, clearLobby, joinSocketLobby, leaveLobby, toggleReady, startGame } = useLobbyStore();
  const joined = useRef(false);

  useEffect(() => {
    if (!id || joined.current) return;
    joined.current = true;
    joinSocketLobby(id).catch(() => {});

    const socket = getSocket();
    socket.on('lobby:updated', setLobby);
    socket.on('lobby:player_joined', addPlayer);
    socket.on('lobby:player_left', removePlayer);
    socket.on('lobby:player_ready', setPlayerReady);
    socket.on('lobby:game_starting', setCountdown);
    socket.on('game:started', (state: GameState) => navigate(`/game/${state.id}`));
    socket.on('lobby:disbanded', () => { clearLobby(); navigate('/dashboard'); });

    return () => {
      socket.off('lobby:updated');
      socket.off('lobby:player_joined');
      socket.off('lobby:player_left');
      socket.off('lobby:player_ready');
      socket.off('lobby:game_starting');
      socket.off('game:started');
      socket.off('lobby:disbanded');
    };
  }, [id, joinSocketLobby, setLobby, addPlayer, removePlayer, setPlayerReady, setCountdown, clearLobby, navigate]);

  function handleLeave() {
    if (id) leaveLobby(id);
    clearLobby();
    navigate('/dashboard');
  }

  if (!lobby) return <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">Loading lobby...</div>;

  const isHost = lobby.hostId === user?.id;
  const me = lobby.players.find((p) => p.userId === user?.id);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Lobby</h1>
            <p className="text-gray-400">Code: <span className="font-mono text-indigo-400 text-lg">{lobby.code}</span></p>
          </div>
          <Button variant="ghost" onClick={handleLeave}>Leave</Button>
        </div>

        {countdown !== null && (
          <div className="text-center text-4xl font-bold text-yellow-400 animate-pulse">Game starting in {countdown}...</div>
        )}

        <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-3">
          <h2 className="font-semibold text-gray-300">Players ({lobby.players.length}/{lobby.maxPlayers})</h2>
          {lobby.players.map((p) => (
            <div key={p.id} className="flex items-center gap-3 p-3 bg-gray-800 rounded-lg">
              <div className="w-8 h-8 bg-indigo-600 rounded-full flex items-center justify-center text-sm font-bold">{p.username.slice(0,2).toUpperCase()}</div>
              <span className="flex-1 font-medium">{p.username}{p.userId === user?.id && ' (you)'}</span>
              {p.isBot && <span className="text-xs bg-gray-600 px-2 py-0.5 rounded">BOT</span>}
              <span className={`text-xs px-2 py-0.5 rounded ${p.isReady ? 'bg-green-600' : 'bg-gray-600'}`}>{p.isReady ? 'Ready' : 'Not Ready'}</span>
            </div>
          ))}
        </div>

        <div className="flex gap-3">
          {me && <Button className="flex-1" variant={me.isReady ? 'ghost' : 'primary'} onClick={() => id && toggleReady(id)}>{me.isReady ? 'Not Ready' : 'Ready'}</Button>}
          {isHost && <Button className="flex-1" onClick={() => id && startGame(id).catch(() => {})}>Start Game</Button>}
        </div>
      </div>
    </div>
  );
}
