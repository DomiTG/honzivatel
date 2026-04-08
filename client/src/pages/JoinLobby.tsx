import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import api from '@/lib/api';
import type { Lobby } from '@honzivatel/shared/types/index.js';

export default function JoinLobby() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError('');
    try {
      const res = await api.post<Lobby>('/lobbies/join', { code: code.toUpperCase() });
      navigate(`/lobby/${res.data.id}`);
    } catch {
      setError('Lobby not found or full');
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-950 text-white flex items-center justify-center p-4">
      <div className="w-full max-w-sm bg-gray-900 rounded-2xl border border-gray-800 p-8 space-y-6">
        <h1 className="text-2xl font-bold text-center">Join Lobby</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input placeholder="Enter 6-char code" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} maxLength={6} required />
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <Button type="submit" className="w-full" disabled={loading || code.length !== 6}>{loading ? 'Joining...' : 'Join'}</Button>
        </form>
        <Button variant="ghost" className="w-full" onClick={() => navigate('/dashboard')}>Back</Button>
      </div>
    </div>
  );
}
