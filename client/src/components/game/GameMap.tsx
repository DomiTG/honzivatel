import { useMemo } from 'react';
import type { GameState, MapDefinition, TerritoryOwnership } from '@honzivatel/shared/types/index.js';

const PLAYER_COLORS = [
  '#6366f1', '#ec4899', '#f59e0b', '#10b981',
  '#3b82f6', '#ef4444', '#8b5cf6', '#14b8a6',
];

interface GameMapProps {
  gameState: GameState;
  selectedTerritoryId?: string | null;
  onTerritoryClick?: (territoryId: string) => void;
  highlightIds?: string[];
}

function getOwnerColor(ownerId: string | null, playerIds: string[]): string {
  if (!ownerId) return '#374151';
  const idx = playerIds.indexOf(ownerId);
  return idx >= 0 ? PLAYER_COLORS[idx % PLAYER_COLORS.length] : '#6b7280';
}

export default function GameMap({ gameState, selectedTerritoryId, onTerritoryClick, highlightIds = [] }: GameMapProps) {
  const { map, territories, players } = gameState;
  const playerIds = useMemo(() => players.map((p) => p.userId), [players]);

  const ownershipMap = useMemo(() => {
    const m = new Map<string, TerritoryOwnership>();
    for (const t of territories) m.set(t.territoryId, t);
    return m;
  }, [territories]);

  const mapDef: MapDefinition = map;

  return (
    <div className="w-full h-full bg-gray-900 rounded-xl overflow-hidden border border-gray-700">
      <svg
        viewBox="0 0 800 500"
        className="w-full h-full"
        style={{ display: 'block' }}
      >
        {mapDef.territories.map((territory) => {
          const ownership = ownershipMap.get(territory.id);
          const ownerId = ownership?.ownerId ?? null;
          const fill = getOwnerColor(ownerId, playerIds);
          const isSelected = selectedTerritoryId === territory.id;
          const isHighlighted = highlightIds.includes(territory.id);

          return (
            <g key={territory.id} onClick={() => onTerritoryClick?.(territory.id)} style={{ cursor: onTerritoryClick ? 'pointer' : 'default' }}>
              {territory.svgPath ? (
                <path
                  d={territory.svgPath}
                  fill={fill}
                  stroke={isSelected ? '#fbbf24' : isHighlighted ? '#34d399' : '#1f2937'}
                  strokeWidth={isSelected ? 3 : isHighlighted ? 2 : 1}
                  opacity={0.85}
                  className="transition-all duration-150"
                />
              ) : (
                <circle
                  cx={territory.coords.x}
                  cy={territory.coords.y}
                  r={20}
                  fill={fill}
                  stroke={isSelected ? '#fbbf24' : '#1f2937'}
                  strokeWidth={isSelected ? 3 : 1}
                />
              )}
              <text
                x={territory.coords.x}
                y={territory.coords.y}
                textAnchor="middle"
                dominantBaseline="middle"
                fontSize="9"
                fill="white"
                style={{ pointerEvents: 'none', userSelect: 'none' }}
              >
                {territory.displayName.length > 8 ? territory.displayName.slice(0, 7) + '…' : territory.displayName}
              </text>
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-2 left-2 flex flex-wrap gap-2">
        {players.map((p, i) => (
          <div key={p.userId} className="flex items-center gap-1 text-xs bg-gray-800 bg-opacity-80 rounded px-2 py-1">
            <span className="w-3 h-3 rounded-full inline-block" style={{ backgroundColor: PLAYER_COLORS[i % PLAYER_COLORS.length] }} />
            <span className="text-gray-200">{p.username}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
