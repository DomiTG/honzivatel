import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import api from '@/lib/api';
import type { Lobby } from '@honzivatel/shared/types/index.js';
import { QuestionCategory, QuestionDifficulty } from '@honzivatel/shared/types/index.js';

export default function CreateLobby() {
  const navigate = useNavigate();
  const [privacy, setPrivacy] = useState('PUBLIC');
  const [maxPlayers, setMaxPlayers] = useState(4);
  const [rounds, setRounds] = useState(5);
  const [answerTimeLimit, setAnswerTimeLimit] = useState(30);
  const [difficulty, setDifficulty] = useState<string>('MIXED');
  const [categories, setCategories] = useState<string[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  function toggleCategory(cat: string) {
    setCategories((prev) => prev.includes(cat) ? prev.filter((c) => c !== cat) : [...prev, cat]);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await api.post<Lobby>('/lobbies', {
        privacy,
        maxPlayers,
        settings: { rounds, answerTimeLimit, questionDifficulty: difficulty, questionCategories: categories, mapSlug: 'czechia', allowBots: true, spectatorsEnabled: false },
      });
      navigate(`/lobby/${res.data.id}`);
    } catch {
      setError('Failed to create lobby');
    } finally {
      setLoading(false);
    }
  }

  const allCategories = [QuestionCategory.GEOGRAPHY, QuestionCategory.HISTORY, QuestionCategory.SCIENCE, QuestionCategory.MATHEMATICS];

  return (
    <div className="min-h-screen bg-gray-950 text-white p-6">
      <div className="max-w-lg mx-auto">
        <h1 className="text-2xl font-bold mb-6">Create Lobby</h1>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-sm text-gray-400">Privacy</label>
            <select className="w-full mt-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white" value={privacy} onChange={(e) => setPrivacy(e.target.value)}>
              <option value="PUBLIC">Public</option>
              <option value="PRIVATE">Private</option>
            </select>
          </div>
          <div>
            <label className="text-sm text-gray-400">Max Players (2-8)</label>
            <Input type="number" min={2} max={8} value={maxPlayers} onChange={(e) => setMaxPlayers(Number(e.target.value))} />
          </div>
          <div>
            <label className="text-sm text-gray-400">Rounds (1-20)</label>
            <Input type="number" min={1} max={20} value={rounds} onChange={(e) => setRounds(Number(e.target.value))} />
          </div>
          <div>
            <label className="text-sm text-gray-400">Answer Time Limit (10-120s)</label>
            <Input type="number" min={10} max={120} value={answerTimeLimit} onChange={(e) => setAnswerTimeLimit(Number(e.target.value))} />
          </div>
          <div>
            <label className="text-sm text-gray-400">Difficulty</label>
            <select className="w-full mt-1 bg-gray-800 border border-gray-700 rounded-lg p-2 text-white" value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
              <option value="MIXED">Mixed</option>
              {Object.values(QuestionDifficulty).map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
          </div>
          <div>
            <label className="text-sm text-gray-400">Categories (leave empty for all)</label>
            <div className="flex flex-wrap gap-2 mt-2">
              {allCategories.map((cat) => (
                <button key={cat} type="button"
                  className={`px-3 py-1 rounded-full text-sm border transition-colors ${categories.includes(cat) ? 'bg-indigo-600 border-indigo-500' : 'border-gray-600 text-gray-400'}`}
                  onClick={() => toggleCategory(cat)}>{cat}</button>
              ))}
            </div>
          </div>
          {error && <p className="text-red-400 text-sm">{error}</p>}
          <div className="flex gap-3">
            <Button type="button" variant="ghost" onClick={() => navigate('/dashboard')}>Cancel</Button>
            <Button type="submit" className="flex-1" disabled={loading}>{loading ? 'Creating...' : 'Create Lobby'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}
