import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth';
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

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const user = await prisma.user.findUnique({ where: { id: req.userId }, include: { profile: true } });
  if (!user) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(buildUserPublic(user, user.profile));
});

router.patch('/me/profile', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { bio, avatarUrl } = req.body as { bio?: string; avatarUrl?: string };
  const profile = await prisma.profile.upsert({
    where: { userId: req.userId },
    update: { bio, avatarUrl },
    create: { userId: req.userId, bio, avatarUrl },
  });
  res.json(profile);
});

router.get('/search', async (req: AuthRequest, res: Response): Promise<void> => {
  const q = (req.query['q'] as string) || '';
  if (!q) { res.json([]); return; }
  const users = await prisma.user.findMany({
    where: { username: { contains: q }, isGuest: false },
    include: { profile: true },
    take: 20,
  });
  res.json(users.map((u) => buildUserPublic(u, u.profile)));
});

router.get('/friends', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const friendships = await prisma.friendship.findMany({
    where: { OR: [{ userId1: req.userId }, { userId2: req.userId }] },
    include: { user1: { include: { profile: true } }, user2: { include: { profile: true } } },
  });
  const friends = friendships.map((f) => {
    const friend = f.userId1 === req.userId ? f.user2 : f.user1;
    return buildUserPublic(friend, friend.profile);
  });
  res.json(friends);
});

router.post('/friend-request', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { receiverId } = req.body as { receiverId?: string };
  if (!receiverId) { res.status(400).json({ error: 'receiverId required' }); return; }
  try {
    const request = await prisma.friendRequest.create({ data: { senderId: req.userId, receiverId } });
    res.status(201).json(request);
  } catch {
    res.status(409).json({ error: 'Request already exists' });
  }
});

router.patch('/friend-request/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { id } = req.params;
  const { status } = req.body as { status?: string };
  if (!status) { res.status(400).json({ error: 'status required' }); return; }
  const request = await prisma.friendRequest.findUnique({ where: { id } });
  if (!request || request.receiverId !== req.userId) {
    res.status(404).json({ error: 'Request not found' }); return;
  }
  const updated = await prisma.friendRequest.update({ where: { id }, data: { status } });
  if (status === 'ACCEPTED') {
    await prisma.friendship.create({ data: { userId1: request.senderId, userId2: request.receiverId } }).catch(() => {});
  }
  res.json(updated);
});

export default router;
