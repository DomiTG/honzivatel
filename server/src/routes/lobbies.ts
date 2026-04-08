import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';
import type { Response } from 'express';
import type { Lobby, LobbyPlayer, LobbySettings } from '@honzivatel/shared';
import { LobbyPrivacy, GameStatus } from '@honzivatel/shared';

const router = Router();

function generateCode(): string {
  return Math.random().toString(36).slice(2, 8).toUpperCase();
}

type DbLobby = {
  id: string;
  code: string;
  hostId: string;
  privacy: string;
  maxPlayers: number;
  gameStatus: string;
  settings: string;
  createdAt: Date;
  updatedAt: Date;
  players: DbLobbyPlayer[];
};

type DbLobbyPlayer = {
  id: string;
  lobbyId: string;
  userId: string;
  isReady: boolean;
  isBot: boolean;
  botDifficulty: string | null;
  seat: number;
  user: { username: string; profile: { avatarUrl: string | null } | null };
};

function buildLobby(db: DbLobby): Lobby {
  const settings = JSON.parse(db.settings) as LobbySettings;
  return {
    id: db.id,
    code: db.code,
    hostId: db.hostId,
    privacy: db.privacy as LobbyPrivacy,
    maxPlayers: db.maxPlayers,
    gameStatus: db.gameStatus as GameStatus,
    settings,
    players: db.players.map((p) => buildLobbyPlayer(p)),
    createdAt: db.createdAt.toISOString(),
    updatedAt: db.updatedAt.toISOString(),
  };
}

function buildLobbyPlayer(p: DbLobbyPlayer): LobbyPlayer {
  return {
    id: p.id,
    lobbyId: p.lobbyId,
    userId: p.userId,
    username: p.user.username,
    avatarUrl: p.user.profile?.avatarUrl ?? undefined,
    isReady: p.isReady,
    isBot: p.isBot,
    botDifficulty: p.botDifficulty as import('@honzivatel/shared').BotDifficulty | undefined,
    seat: p.seat,
  };
}

const playerInclude = { user: { include: { profile: true } } };

router.post('/', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { privacy, maxPlayers, settings } = req.body as { privacy?: string; maxPlayers?: number; settings?: LobbySettings };

  const defaultSettings: LobbySettings = {
    rounds: 5,
    answerTimeLimit: 30,
    allowBots: true,
    spectatorsEnabled: false,
    questionCategories: [],
    questionDifficulty: 'MIXED',
    mapSlug: 'czechia',
    ...settings,
  };

  let code = generateCode();
  let attempts = 0;
  while (attempts < 10) {
    const existing = await prisma.lobby.findUnique({ where: { code } });
    if (!existing) break;
    code = generateCode();
    attempts++;
  }

  const lobby = await prisma.lobby.create({
    data: {
      code,
      hostId: req.userId,
      privacy: privacy ?? 'PUBLIC',
      maxPlayers: maxPlayers ?? 6,
      gameStatus: 'WAITING',
      settings: JSON.stringify(defaultSettings),
    },
    include: { players: playerInclude },
  });

  // Add host as first player
  await prisma.lobbyPlayer.create({
    data: { lobbyId: lobby.id, userId: req.userId, isReady: false, seat: 0 },
  });

  const fresh = await prisma.lobby.findUnique({ where: { id: lobby.id }, include: { players: playerInclude } });
  res.status(201).json(buildLobby(fresh as DbLobby));
});

router.get('/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  const lobby = await prisma.lobby.findUnique({ where: { id: req.params['id'] }, include: { players: playerInclude } });
  if (!lobby) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(buildLobby(lobby as DbLobby));
});

router.patch('/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const lobby = await prisma.lobby.findUnique({ where: { id: req.params['id'] } });
  if (!lobby) { res.status(404).json({ error: 'Not found' }); return; }
  if (lobby.hostId !== req.userId) { res.status(403).json({ error: 'Forbidden' }); return; }

  const { privacy, maxPlayers, settings } = req.body as { privacy?: string; maxPlayers?: number; settings?: Partial<LobbySettings> };
  const currentSettings = JSON.parse(lobby.settings) as LobbySettings;
  const newSettings = settings ? { ...currentSettings, ...settings } : currentSettings;

  const updated = await prisma.lobby.update({
    where: { id: lobby.id },
    data: { privacy: privacy ?? lobby.privacy, maxPlayers: maxPlayers ?? lobby.maxPlayers, settings: JSON.stringify(newSettings) },
    include: { players: playerInclude },
  });
  res.json(buildLobby(updated as DbLobby));
});

router.post('/join', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { code } = req.body as { code?: string };
  if (!code) { res.status(400).json({ error: 'code required' }); return; }

  const lobby = await prisma.lobby.findUnique({ where: { code }, include: { players: playerInclude } });
  if (!lobby) { res.status(404).json({ error: 'Lobby not found' }); return; }
  if (lobby.gameStatus !== 'WAITING') { res.status(409).json({ error: 'Game already started' }); return; }
  if (lobby.players.length >= lobby.maxPlayers) { res.status(409).json({ error: 'Lobby is full' }); return; }

  const existing = lobby.players.find((p) => p.userId === req.userId);
  if (!existing) {
    const seat = lobby.players.length;
    await prisma.lobbyPlayer.create({ data: { lobbyId: lobby.id, userId: req.userId, isReady: false, seat } });
  }

  const fresh = await prisma.lobby.findUnique({ where: { id: lobby.id }, include: { players: playerInclude } });
  res.json(buildLobby(fresh as DbLobby));
});

export default router;
