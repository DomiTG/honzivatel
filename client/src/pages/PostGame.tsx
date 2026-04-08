import { useNavigate } from 'react-router-dom';
import { useGameStore } from '@/stores/useGameStore';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/Button';

export default function PostGame() {
  const navigate = useNavigate();
  const { gameState, clearGame } = useGameStore();
  const { user } = useAuthStore();

  if (!gameState) {
    return (
      <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-gray-400">No game data</p>
          <Button onClick={() => navigate('/dashboard')}>Back to Dashboard</Button>
        </div>
      </div>
    );
  }

  const winner = gameState.players.find((p) => p.userId === gameState.winnerId);
  const sorted = [...gameState.players].sort((a, b) => b.territories.length - a.territories.length || b.score - a.score);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-lg mx-auto space-y-6">
        <div className="text-center">
          <h1 className="text-3xl font-bold">Game Over!</h1>
          {winner && (
            <p className="text-xl text-yellow-400 mt-2">
              🏆 {winner.userId === user?.id ? 'You won!' : `${winner.username} wins!`}
            </p>
          )}
        </div>
        <div className="bg-gray-900 rounded-xl border border-gray-800 p-4 space-y-2">
          <h2 className="font-semibold text-gray-300 mb-3">Final Rankings</h2>
          {sorted.map((p, i) => (
            <div key={p.id} className={`flex items-center gap-3 p-3 rounded-lg ${p.userId === user?.id ? 'bg-indigo-900/30 border border-indigo-700' : 'bg-gray-800'}`}>
              <span className="text-gray-400 w-6 text-center font-mono">#{i + 1}</span>
              <span className="flex-1 font-medium">{p.username}{p.userId === user?.id && ' (you)'}</span>
              <span className="text-sm text-gray-400">{p.territories.length} territories</span>
              <span className="text-sm text-indigo-400">{p.score} pts</span>
            </div>
          ))}
        </div>
        <Button className="w-full" onClick={() => { clearGame(); navigate('/dashboard'); }}>Back to Dashboard</Button>
      </div>
    </div>
  );
}
