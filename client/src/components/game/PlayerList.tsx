import type { Player } from '@honzivatel/shared/types/index.js';
import { Sword, Shield, Trophy, Skull } from 'lucide-react';
import { clsx } from 'clsx';

const PLAYER_COLORS = [
  'bg-blue-500',
  'bg-red-500',
  'bg-green-500',
  'bg-yellow-500',
  'bg-purple-500',
  'bg-pink-500',
  'bg-orange-500',
  'bg-teal-500',
];

interface PlayerListProps {
  players: Player[];
  activePlayerId?: string | null;
  currentUserId?: string;
}

export default function PlayerList({ players, activePlayerId, currentUserId }: PlayerListProps) {
  return (
    <div className="flex flex-col gap-2">
      {players.map((player, idx) => {
        const isActive = player.id === activePlayerId;
        const isMe = player.userId === currentUserId;
        const color = PLAYER_COLORS[idx % PLAYER_COLORS.length];

        return (
          <div
            key={player.id}
            className={clsx(
              'flex items-center gap-3 p-3 rounded-lg border transition-all',
              player.isEliminated
                ? 'border-gray-700 bg-gray-800/40 opacity-50'
                : isActive
                ? 'border-yellow-400 bg-yellow-400/10 shadow-yellow-400/20 shadow-sm'
                : 'border-gray-700 bg-gray-800/60'
            )}
          >
            {/* Avatar / Color */}
            <div
              className={clsx(
                'w-9 h-9 rounded-full flex items-center justify-center text-white font-bold text-sm flex-shrink-0',
                color
              )}
            >
              {player.username.slice(0, 2).toUpperCase()}
            </div>

            {/* Name + status */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-1.5">
                <span className={clsx('font-semibold text-sm truncate', isMe && 'text-yellow-300')}>
                  {player.username}
                  {isMe && <span className="text-xs text-gray-400 ml-1">(you)</span>}
                </span>
                {player.isBot && (
                  <span className="text-xs bg-gray-600 text-gray-300 px-1.5 py-0.5 rounded">BOT</span>
                )}
                {player.isEliminated && <Skull className="w-3.5 h-3.5 text-gray-500" />}
                {isActive && !player.isEliminated && (
                  <Sword className="w-3.5 h-3.5 text-yellow-400 animate-pulse" />
                )}
              </div>
              <div className="flex items-center gap-3 mt-0.5 text-xs text-gray-400">
                <span className="flex items-center gap-1">
                  <Shield className="w-3 h-3" />
                  {player.territories.length} territories
                </span>
                <span className="flex items-center gap-1">
                  <Trophy className="w-3 h-3" />
                  {player.score} pts
                </span>
              </div>
            </div>

            {/* Lives */}
            <div className="flex gap-0.5 flex-shrink-0">
              {Array.from({ length: 3 }).map((_, i) => (
                <div
                  key={i}
                  className={clsx(
                    'w-2.5 h-2.5 rounded-full',
                    i < player.lives ? 'bg-red-500' : 'bg-gray-700'
                  )}
                />
              ))}
            </div>
          </div>
        );
      })}
    </div>
  );
}
