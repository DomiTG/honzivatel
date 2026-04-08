import { useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useGameStore } from '@/stores/useGameStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { getSocket } from '@/lib/socket';
import GameMap from '@/components/game/GameMap';
import QuestionPanel from '@/components/game/QuestionPanel';
import PlayerList from '@/components/game/PlayerList';
import type { GameState, TurnResult, AttackResult } from '@honzivatel/shared/types/index.js';
import { GamePhase } from '@honzivatel/shared/types/index.js';

export default function GamePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuthStore();
  const { gameState, pendingTurn, setGameState, setPendingTurn, setLastResult, clearGame, requestState, claimTerritory, initiateAttack, submitAnswer } = useGameStore();
  const initialized = useRef(false);

  useEffect(() => {
    if (!id || initialized.current) return;
    initialized.current = true;
    requestState(id);

    const socket = getSocket();
    socket.on('game:state_update', (state: GameState) => setGameState(state));
    socket.on('game:started', (state: GameState) => setGameState(state));
    socket.on('game:turn_started', (payload) => setPendingTurn({ ...payload, startedAt: Date.now() }));
    socket.on('game:turn_result', (result: TurnResult & { attackResult: AttackResult }) => { setLastResult(result); setPendingTurn(null); });
    socket.on('game:ended', ({ finalState }) => { setGameState(finalState); navigate(`/game/${id}/results`); });

    return () => {
      socket.off('game:state_update');
      socket.off('game:started');
      socket.off('game:turn_started');
      socket.off('game:turn_result');
      socket.off('game:ended');
      clearGame();
    };
  }, [id, requestState, setGameState, setPendingTurn, setLastResult, clearGame, navigate]);

  if (!gameState) return <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">Loading game...</div>;

  const myPlayer = gameState.players.find((p) => p.userId === user?.id);
  const isMyTurn = gameState.activePlayerId === user?.id;
  const phase = gameState.currentPhase;

  function handleTerritoryClick(territoryId: string) {
    if (!id || !isMyTurn || pendingTurn) return;
    const t = gameState!.territories.find((t) => t.territoryId === territoryId);
    if (phase === GamePhase.CLAIMING && !t?.ownerId) {
      claimTerritory(id, territoryId).catch(() => {});
    } else if (phase === GamePhase.ATTACKING && myPlayer?.territories.length) {
      const owned = myPlayer.territories;
      if (owned.includes(territoryId)) return;
      const source = owned.find((s) => (gameState!.map.adjacency[s] ?? []).includes(territoryId));
      if (source) initiateAttack(id, source, territoryId).catch(() => {});
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white flex flex-col">
      <div className="flex items-center justify-between p-3 bg-gray-900 border-b border-gray-800">
        <span className="font-bold text-indigo-400">Honzivatel</span>
        <span className="text-sm text-gray-400">Round {gameState.currentRound} · {phase}</span>
        {isMyTurn && !pendingTurn && <span className="text-yellow-400 text-sm font-medium">Your turn!</span>}
      </div>
      <div className="flex flex-1 overflow-hidden">
        <div className="flex-1 relative">
          <GameMap gameState={gameState} onTerritoryClick={handleTerritoryClick} selectedTerritoryId={pendingTurn?.targetTerritoryId} />
        </div>
        <div className="w-72 flex flex-col gap-3 p-3 bg-gray-900 border-l border-gray-800 overflow-y-auto">
          <PlayerList players={gameState.players} activePlayerId={gameState.activePlayerId} currentUserId={user?.id} />
          {pendingTurn?.question && (
            <QuestionPanel
              question={pendingTurn.question}
              turnId={pendingTurn.turnId}
              timeLimit={pendingTurn.timeLimit}
              startedAt={pendingTurn.startedAt}
              disabled={pendingTurn.actingPlayerId !== user?.id && !gameState.players.find((p) => p.userId === user?.id && gameState.territories.find((t) => t.territoryId === pendingTurn.targetTerritoryId)?.ownerId === user?.id)}
              onSubmit={(answer, timeMs) => { if (id) submitAnswer(id, pendingTurn.turnId, answer, timeMs).catch(() => {}); }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
