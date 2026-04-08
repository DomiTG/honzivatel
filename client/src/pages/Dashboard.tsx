import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import { Button } from '@/components/ui/Button';
import api from '@/lib/api';
import type { UserPublic, ProfileStats } from '@honzivatel/shared/types/index.js';

export default function Dashboard() {
  const navigate = useNavigate();
  const { user, logout } = useAuthStore();
  const [profile, setProfile] = useState<UserPublic | null>(null);

  useEffect(() => {
    api.get<UserPublic>('/users/me').then((r) => setProfile(r.data)).catch(() => {});
  }, []);

  const stats = profile?.profile?.stats as ProfileStats | undefined;

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-2xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold">Welcome, {user?.username}!</h1>
            <p className="text-gray-400">Ready to conquer territories?</p>
          </div>
          <Button variant="ghost" onClick={() => logout().then(() => navigate('/'))}>Logout</Button>
        </div>
        {stats && (
          <div className="grid grid-cols-3 gap-4">
            {[['ELO', stats.elo], ['Wins', stats.wins], ['Losses', stats.losses]].map(([label, val]) => (
              <div key={label} className="bg-gray-800 rounded-xl p-4 text-center border border-gray-700">
                <div className="text-2xl font-bold text-indigo-400">{val}</div>
                <div className="text-gray-400 text-sm">{label}</div>
              </div>
            ))}
          </div>
        )}
        <div className="grid grid-cols-1 gap-3">
          <Button className="w-full py-4 text-lg" onClick={() => navigate('/lobby/create')}>🗺️ Create Lobby</Button>
          <Button className="w-full py-4 text-lg" variant="secondary" onClick={() => navigate('/lobby/join')}>🔑 Join Lobby</Button>
          <Button className="w-full py-4 text-lg" variant="ghost" onClick={() => navigate('/leaderboard')}>🏆 Leaderboard</Button>
        </div>
      </div>
    </div>
  );
}
