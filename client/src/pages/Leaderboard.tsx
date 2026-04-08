import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import api from '@/lib/api';
import type { LeaderboardEntry } from '@honzivatel/shared/types/index.js';

export default function Leaderboard() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<LeaderboardEntry[]>('/leaderboard').then((r) => setEntries(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)}>← Back</Button>
          <h1 className="text-2xl font-bold">🏆 Leaderboard</h1>
        </div>
        {loading ? (
          <p className="text-gray-400 text-center">Loading...</p>
        ) : (
          <div className="bg-gray-900 rounded-xl border border-gray-800 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-800 text-gray-400">
                <tr>
                  {['Rank', 'Player', 'ELO', 'W', 'L', 'Win%'].map((h) => (
                    <th key={h} className="px-4 py-3 text-left font-medium">{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {entries.map((e) => (
                  <tr key={e.userId} className="border-t border-gray-800 hover:bg-gray-800/50">
                    <td className="px-4 py-3 font-mono text-gray-400">#{e.rank}</td>
                    <td className="px-4 py-3 font-medium">{e.username}</td>
                    <td className="px-4 py-3 text-indigo-400 font-bold">{e.elo}</td>
                    <td className="px-4 py-3 text-green-400">{e.wins}</td>
                    <td className="px-4 py-3 text-red-400">{e.losses}</td>
                    <td className="px-4 py-3 text-gray-300">{e.gamesPlayed > 0 ? Math.round((e.wins / e.gamesPlayed) * 100) : 0}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
