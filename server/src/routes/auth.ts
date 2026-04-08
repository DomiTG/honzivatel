import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { prisma } from '../index';
import { signToken, authMiddleware } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';
import type { Response } from 'express';
import type { UserPublic } from '@honzivatel/shared';
import { OnlineStatus } from '@honzivatel/shared';

const router = Router();

function buildUserPublic(
  user: { id: string; username: string; isGuest: boolean; onlineStatus: string },
  profile?: { id: string; userId: string; avatarUrl: string | null; bio: string | null; stats: string } | null,
): UserPublic {
  return {
    id: user.id,
    username: user.username,
    isGuest: user.isGuest,
    onlineStatus: user.onlineStatus as OnlineStatus,
    profile: profile
      ? {
          id: profile.id,
          userId: profile.userId,
          avatarUrl: profile.avatarUrl ?? undefined,
          bio: profile.bio ?? undefined,
          stats: JSON.parse(profile.stats) as import('@honzivatel/shared').ProfileStats,
        }
      : undefined,
  };
}

router.post('/register', async (req: AuthRequest, res: Response): Promise<void> => {
  const { email, username, password } = req.body as { email?: string; username?: string; password?: string };
  if (!email || !username || !password) {
    res.status(400).json({ error: { code: 'VALIDATION', message: 'email, username and password are required' } });
    return;
  }
  try {
    const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
    if (existing) {
      res.status(409).json({ error: { code: 'CONFLICT', message: 'Email or username already in use' } });
      return;
    }
    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ data: { email, username, passwordHash, isGuest: false, onlineStatus: 'ONLINE' } });
    const profile = await prisma.profile.create({ data: { userId: user.id } });
    const token = signToken(user.id);
    res.status(201).json({ token, user: buildUserPublic(user, profile) });
  } catch {
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Registration failed' } });
  }
});

router.post('/login', async (req: AuthRequest, res: Response): Promise<void> => {
  const { email, password } = req.body as { email?: string; password?: string };
  if (!email || !password) {
    res.status(400).json({ error: { code: 'VALIDATION', message: 'email and password are required' } });
    return;
  }
  try {
    const user = await prisma.user.findUnique({ where: { email }, include: { profile: true } });
    if (!user || !user.passwordHash) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
      return;
    }
    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      res.status(401).json({ error: { code: 'UNAUTHORIZED', message: 'Invalid credentials' } });
      return;
    }
    await prisma.user.update({ where: { id: user.id }, data: { onlineStatus: 'ONLINE', lastSeenAt: new Date() } });
    const token = signToken(user.id);
    res.json({ token, user: buildUserPublic(user, user.profile) });
  } catch {
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Login failed' } });
  }
});

router.post('/guest', async (req: AuthRequest, res: Response): Promise<void> => {
  const { username } = req.body as { username?: string };
  if (!username) {
    res.status(400).json({ error: { code: 'VALIDATION', message: 'username is required' } });
    return;
  }
  try {
    const guestUsername = `${username}_${Math.random().toString(36).slice(2, 7)}`;
    const user = await prisma.user.create({ data: { username: guestUsername, isGuest: true, onlineStatus: 'ONLINE' } });
    const profile = await prisma.profile.create({ data: { userId: user.id } });
    const token = signToken(user.id);
    res.status(201).json({ token, user: buildUserPublic(user, profile) });
  } catch {
    res.status(500).json({ error: { code: 'INTERNAL', message: 'Guest login failed' } });
  }
});

router.post('/logout', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (req.userId) {
    await prisma.user.update({ where: { id: req.userId }, data: { onlineStatus: 'OFFLINE' } }).catch(() => {});
  }
  res.json({ success: true });
});

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const user = await prisma.user.findUnique({ where: { id: req.userId }, include: { profile: true } });
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  res.json({ user: buildUserPublic(user, user.profile) });
});

export default router;
