import type { Server, Socket } from 'socket.io';
import type { ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData } from '@honzivatel/shared';
import type { Lobby, LobbyPlayer, LobbySettings } from '@honzivatel/shared';
import { GameStatus, LobbyPrivacy, BotDifficulty } from '@honzivatel/shared';
import { prisma } from '../index';
import { activeGames, GameEngine } from '../lib/gameEngine';
import { v4 as uuidv4 } from 'uuid';
import { CZECHIA_MAP } from '../data/maps/czechia';
import type { MapDefinition, Territory, Player } from '@honzivatel/shared';

type AppServer = Server<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;
type AppSocket = Socket<ClientToServerEvents, ServerToClientEvents, InterServerEvents, SocketData>;

type DbLobbyPlayer = {
  id: string; lobbyId: string; userId: string; isReady: boolean;
  isBot: boolean; botDifficulty: string | null; seat: number;
  user: { username: string; profile: { avatarUrl: string | null } | null };
};

function buildLobbyPlayer(p: DbLobbyPlayer): LobbyPlayer {
  return {
    id: p.id, lobbyId: p.lobbyId, userId: p.userId,
    username: p.user.username,
    avatarUrl: p.user.profile?.avatarUrl ?? undefined,
    isReady: p.isReady, isBot: p.isBot,
    botDifficulty: p.botDifficulty as BotDifficulty | undefined,
    seat: p.seat,
  };
}

type DbLobby = {
  id: string; code: string; hostId: string; privacy: string; maxPlayers: number;
  gameStatus: string; settings: string; createdAt: Date; updatedAt: Date;
  players: DbLobbyPlayer[];
};

function buildLobby(db: DbLobby): Lobby {
  const settings = JSON.parse(db.settings) as LobbySettings;
  return {
    id: db.id, code: db.code, hostId: db.hostId,
    privacy: db.privacy as LobbyPrivacy,
    maxPlayers: db.maxPlayers,
    gameStatus: db.gameStatus as GameStatus,
    settings,
    players: db.players.map(buildLobbyPlayer),
    createdAt: db.createdAt.toISOString(),
    updatedAt: db.updatedAt.toISOString(),
  };
}

const playerInclude = { user: { include: { profile: true } } };

function czechiaToMapDef(): MapDefinition {
  return {
    id: CZECHIA_MAP.id,
    name: CZECHIA_MAP.name,
    slug: CZECHIA_MAP.slug,
    territories: CZECHIA_MAP.territories.map((t) => ({
      id: t.id, name: t.name, displayName: t.name, coords: t.centroid,
      svgPath: `M ${t.points.split(' ').join(' L ')} Z`,
    } as Territory)),
    adjacency: CZECHIA_MAP.adjacency,
    isDefault: true,
    createdAt: new Date().toISOString(),
  };
}

export async function startGameFromLobby(io: AppServer, lobbyId: string): Promise<void> {
  const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, include: { players: playerInclude } });
  if (!lobby) return;

  const settings = JSON.parse(lobby.settings) as LobbySettings;
  const mapDef = czechiaToMapDef();

  const gameId = uuidv4();

  const players: Player[] = (lobby.players as DbLobbyPlayer[]).map((p, idx) => ({
    id: uuidv4(),
    userId: p.userId,
    username: p.user.username,
    avatarUrl: p.user.profile?.avatarUrl ?? undefined,
    isBot: p.isBot,
    botDifficulty: p.botDifficulty as BotDifficulty | undefined,
    lives: 3,
    score: 0,
    territories: [],
    answersCorrect: 0,
    answersTotal: 0,
    avgResponseTime: 0,
    isEliminated: false,
    seat: idx,
  }));

  const engine = new GameEngine(gameId, lobbyId, players, mapDef, settings, io);
  activeGames.set(gameId, engine);

  await prisma.lobby.update({ where: { id: lobbyId }, data: { gameStatus: 'IN_PROGRESS' } });

  await prisma.game.create({
    data: {
      id: gameId,
      lobbyId,
      status: 'IN_PROGRESS',
      currentPhase: 'CLAIMING',
      mapSnapshot: JSON.stringify(mapDef),
      currentTurnOrder: JSON.stringify(players.map((p) => p.userId)),
    },
  });

  const state = engine.getState();
  io.to(lobbyId).emit('game:started', state);
  io.to(gameId).emit('game:state_update', state);
}

export function registerLobbyHandlers(io: AppServer, socket: AppSocket): void {
  socket.on('lobby:join', async (lobbyId, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }

    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, include: { players: playerInclude } });
    if (!lobby) { ack({ code: 'NOT_FOUND', message: 'Lobby not found' }); return; }

    await socket.join(lobbyId);

    if (lobby.gameStatus === 'WAITING') {
      const existing = (lobby.players as DbLobbyPlayer[]).find((p) => p.userId === userId);
      if (!existing) {
        if (lobby.players.length < lobby.maxPlayers) {
          const seat = lobby.players.length;
          const lp = await prisma.lobbyPlayer.create({
            data: { lobbyId, userId, isReady: false, seat },
            include: playerInclude.user,
          });
          const user = await prisma.user.findUnique({ where: { id: userId }, include: { profile: true } });
          const playerData = buildLobbyPlayer({ ...lp, user: { username: user?.username ?? '', profile: user?.profile ?? null } });
          socket.to(lobbyId).emit('lobby:player_joined', playerData);
        }
      }
    }

    const fresh = await prisma.lobby.findUnique({ where: { id: lobbyId }, include: { players: playerInclude } });
    ack(null, buildLobby(fresh as DbLobby));
  });

  socket.on('lobby:leave', async (lobbyId) => {
    const userId = socket.data.userId;
    if (!userId) return;
    await socket.leave(lobbyId);
    await prisma.lobbyPlayer.deleteMany({ where: { lobbyId, userId } }).catch(() => {});
    io.to(lobbyId).emit('lobby:player_left', userId);

    // If host left, disband
    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId } });
    if (lobby?.hostId === userId) {
      await prisma.lobby.update({ where: { id: lobbyId }, data: { gameStatus: 'ABANDONED' } }).catch(() => {});
      io.to(lobbyId).emit('lobby:disbanded');
    }
  });

  socket.on('lobby:ready_toggle', async (lobbyId) => {
    const userId = socket.data.userId;
    if (!userId) return;
    const lp = await prisma.lobbyPlayer.findFirst({ where: { lobbyId, userId } });
    if (!lp) return;
    const updated = await prisma.lobbyPlayer.update({ where: { id: lp.id }, data: { isReady: !lp.isReady } });
    io.to(lobbyId).emit('lobby:player_ready', userId, updated.isReady);
  });

  socket.on('lobby:start_game', async (lobbyId, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, include: { players: playerInclude } });
    if (!lobby) { ack({ code: 'NOT_FOUND', message: 'Lobby not found' }); return; }
    if (lobby.hostId !== userId) { ack({ code: 'FORBIDDEN', message: 'Only host can start the game' }); return; }
    if (lobby.players.length < 2) { ack({ code: 'VALIDATION', message: 'Need at least 2 players' }); return; }

    // Countdown
    let countdown = 3;
    const interval = setInterval(() => {
      io.to(lobbyId).emit('lobby:game_starting', countdown);
      countdown--;
      if (countdown < 0) {
        clearInterval(interval);
        startGameFromLobby(io, lobbyId).catch(console.error);
      }
    }, 1000);

    ack(null);
  });

  socket.on('lobby:kick_player', async ({ lobbyId, userId: targetId }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId } });
    if (!lobby) { ack({ code: 'NOT_FOUND', message: 'Lobby not found' }); return; }
    if (lobby.hostId !== userId) { ack({ code: 'FORBIDDEN', message: 'Only host can kick' }); return; }
    await prisma.lobbyPlayer.deleteMany({ where: { lobbyId, userId: targetId } });
    io.to(lobbyId).emit('lobby:player_kicked', targetId);
    ack(null);
  });

  socket.on('lobby:add_bot', async ({ lobbyId, difficulty }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId }, include: { players: playerInclude } });
    if (!lobby) { ack({ code: 'NOT_FOUND', message: 'Lobby not found' }); return; }
    if (lobby.hostId !== userId) { ack({ code: 'FORBIDDEN', message: 'Only host can add bots' }); return; }
    if (lobby.players.length >= lobby.maxPlayers) { ack({ code: 'FULL', message: 'Lobby is full' }); return; }

    const botDiff = (difficulty || 'MEDIUM') as BotDifficulty;
    const botName = `Bot_${botDiff[0]}${Math.random().toString(36).slice(2, 5).toUpperCase()}`;
    const botUser = await prisma.user.create({ data: { username: botName, isGuest: true, onlineStatus: 'ONLINE' } });
    await prisma.profile.create({ data: { userId: botUser.id } });
    const seat = lobby.players.length;
    const lp = await prisma.lobbyPlayer.create({
      data: { lobbyId, userId: botUser.id, isReady: true, isBot: true, botDifficulty: botDiff, seat },
    });
    const botPlayer: LobbyPlayer = {
      id: lp.id, lobbyId, userId: botUser.id, username: botName,
      isReady: true, isBot: true, botDifficulty: botDiff, seat,
    };
    io.to(lobbyId).emit('lobby:bot_added', botPlayer);
    ack(null);
  });

  socket.on('lobby:update_settings', async ({ lobbyId, settings }, ack) => {
    const userId = socket.data.userId;
    if (!userId) { ack({ code: 'UNAUTHORIZED', message: 'Not authenticated' }); return; }
    const lobby = await prisma.lobby.findUnique({ where: { id: lobbyId } });
    if (!lobby) { ack({ code: 'NOT_FOUND', message: 'Lobby not found' }); return; }
    if (lobby.hostId !== userId) { ack({ code: 'FORBIDDEN', message: 'Only host can update settings' }); return; }
    const current = JSON.parse(lobby.settings) as LobbySettings;
    const merged = { ...current, ...settings };
    await prisma.lobby.update({ where: { id: lobbyId }, data: { settings: JSON.stringify(merged) } });
    io.to(lobbyId).emit('lobby:settings_changed', merged);
    ack(null);
  });

  socket.on('lobby:chat', ({ lobbyId, content }) => {
    if (!socket.data.userId) return;
    io.to(lobbyId).emit('lobby:chat', {
      userId: socket.data.userId,
      username: socket.data.username,
      content,
      timestamp: new Date().toISOString(),
    });
  });
}
