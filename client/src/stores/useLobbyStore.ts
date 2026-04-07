import { create } from 'zustand';
import type { Lobby, LobbyPlayer } from '@honzivatel/shared/types/index.js';
import { getSocket } from '@/lib/socket';

interface LobbyState {
  lobby: Lobby | null;
  countdown: number | null;
  chatMessages: Array<{ userId: string; username: string; content: string; timestamp: string }>;
  setLobby: (lobby: Lobby) => void;
  clearLobby: () => void;
  addPlayer: (player: LobbyPlayer) => void;
  removePlayer: (userId: string) => void;
  setPlayerReady: (userId: string, isReady: boolean) => void;
  setCountdown: (n: number | null) => void;
  addChatMessage: (msg: { userId: string; username: string; content: string; timestamp: string }) => void;
  joinSocketLobby: (lobbyId: string) => Promise<Lobby | null>;
  leaveLobby: (lobbyId: string) => void;
  toggleReady: (lobbyId: string) => void;
  startGame: (lobbyId: string) => Promise<void>;
}

export const useLobbyStore = create<LobbyState>((set) => ({
  lobby: null,
  countdown: null,
  chatMessages: [],

  setLobby: (lobby) => set({ lobby }),
  clearLobby: () => set({ lobby: null, countdown: null, chatMessages: [] }),

  addPlayer: (player) =>
    set((s) => s.lobby ? { lobby: { ...s.lobby, players: [...s.lobby.players.filter(p => p.userId !== player.userId), player] } } : {}),

  removePlayer: (userId) =>
    set((s) => s.lobby ? { lobby: { ...s.lobby, players: s.lobby.players.filter(p => p.userId !== userId) } } : {}),

  setPlayerReady: (userId, isReady) =>
    set((s) => s.lobby ? { lobby: { ...s.lobby, players: s.lobby.players.map(p => p.userId === userId ? { ...p, isReady } : p) } } : {}),

  setCountdown: (countdown) => set({ countdown }),

  addChatMessage: (msg) =>
    set((s) => ({ chatMessages: [...s.chatMessages.slice(-99), msg] })),

  joinSocketLobby: (lobbyId) =>
    new Promise((resolve) => {
      const socket = getSocket();
      socket.emit('lobby:join', lobbyId, (err, lobby) => {
        if (err || !lobby) { resolve(null); return; }
        set({ lobby });
        resolve(lobby);
      });
    }),

  leaveLobby: (lobbyId) => {
    getSocket().emit('lobby:leave', lobbyId);
  },

  toggleReady: (lobbyId) => {
    getSocket().emit('lobby:ready_toggle', lobbyId);
  },

  startGame: (lobbyId) =>
    new Promise((resolve, reject) => {
      getSocket().emit('lobby:start_game', lobbyId, (err) => {
        if (err) { reject(new Error(err.message)); return; }
        resolve();
      });
    }),
}));
