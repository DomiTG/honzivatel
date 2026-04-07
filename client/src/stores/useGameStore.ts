import { create } from 'zustand';
import type { GameState, QuestionPublic, TurnResult, AttackResult } from '@honzivatel/shared/types/index.js';
import { getSocket } from '@/lib/socket';

interface PendingTurn {
  turnId: string;
  actingPlayerId: string;
  actionType: string;
  targetTerritoryId?: string;
  sourceTerritoryId?: string;
  question?: QuestionPublic;
  timeLimit: number;
  startedAt: number;
}

interface GameStoreState {
  gameState: GameState | null;
  pendingTurn: PendingTurn | null;
  lastResult: (TurnResult & { attackResult: AttackResult }) | null;
  countdown: number | null;
  setGameState: (state: GameState) => void;
  setPendingTurn: (turn: PendingTurn | null) => void;
  setLastResult: (result: (TurnResult & { attackResult: AttackResult }) | null) => void;
  setCountdown: (n: number | null) => void;
  clearGame: () => void;
  requestState: (gameId: string) => void;
  claimTerritory: (gameId: string, territoryId: string) => Promise<void>;
  initiateAttack: (gameId: string, sourceTerritoryId: string, targetTerritoryId: string) => Promise<void>;
  submitAnswer: (gameId: string, turnId: string, answer: string, responseTimeMs: number) => Promise<AttackResult | undefined>;
}

export const useGameStore = create<GameStoreState>((set) => ({
  gameState: null,
  pendingTurn: null,
  lastResult: null,
  countdown: null,

  setGameState: (gameState) => set({ gameState }),
  setPendingTurn: (pendingTurn) => set({ pendingTurn }),
  setLastResult: (lastResult) => set({ lastResult }),
  setCountdown: (countdown) => set({ countdown }),
  clearGame: () => set({ gameState: null, pendingTurn: null, lastResult: null, countdown: null }),

  requestState: (gameId) => {
    getSocket().emit('game:request_state', gameId, (err, state) => {
      if (!err && state) set({ gameState: state });
    });
  },

  claimTerritory: (gameId, territoryId) =>
    new Promise((resolve, reject) => {
      getSocket().emit('game:claim_territory', { gameId, territoryId }, (err) => {
        if (err) { reject(new Error(err.message)); return; }
        resolve();
      });
    }),

  initiateAttack: (gameId, sourceTerritoryId, targetTerritoryId) =>
    new Promise((resolve, reject) => {
      getSocket().emit('game:initiate_attack', { gameId, sourceTerritoryId, targetTerritoryId }, (err) => {
        if (err) { reject(new Error(err.message)); return; }
        resolve();
      });
    }),

  submitAnswer: (gameId, turnId, answer, responseTimeMs) =>
    new Promise((resolve, reject) => {
      getSocket().emit('game:submit_answer', { gameId, turnId, answer, responseTimeMs }, (err, result) => {
        if (err) { reject(new Error(err.message)); return; }
        resolve(result);
      });
    }),
}));
