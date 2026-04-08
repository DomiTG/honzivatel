import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/stores/useAuthStore';
import Button from '@/components/ui/Button';
import { Swords } from 'lucide-react';

export default function Home() {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  return (
    <div className="min-h-screen bg-gray-900 flex flex-col items-center justify-center text-white px-4">
      <div className="text-center max-w-xl">
        <div className="flex justify-center mb-6"><Swords className="w-16 h-16 text-yellow-400" /></div>
        <h1 className="text-5xl font-extrabold mb-4 tracking-tight">Honzivatel</h1>
        <p className="text-gray-400 text-lg mb-8">A multiplayer territory-conquest quiz game. Answer questions, conquer territories, dominate the map.</p>
        <div className="flex flex-col sm:flex-row gap-3 justify-center">
          {token ? (
            <Button onClick={() => navigate('/dashboard')}>Go to Dashboard</Button>
          ) : (
            <>
              <Button onClick={() => navigate('/login')}>Sign In</Button>
              <Button variant="secondary" onClick={() => navigate('/register')}>Register</Button>
            </>
          )}
          <Button variant="ghost" onClick={() => navigate('/leaderboard')}>Leaderboard</Button>
        </div>
      </div>
    </div>
  );
}
