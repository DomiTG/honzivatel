import { Router } from 'express';
import { prisma } from '../index';
import type { Request, Response } from 'express';
import type { LeaderboardEntry, ProfileStats } from '@honzivatel/shared';

const router = Router();

router.get('/', async (_req: Request, res: Response): Promise<void> => {
  const profiles = await prisma.profile.findMany({
    include: { user: true },
    take: 100,
  });

  const entries: LeaderboardEntry[] = profiles
    .map((p) => {
      const stats = JSON.parse(p.stats) as ProfileStats;
      return {
        rank: 0,
        userId: p.userId,
        username: p.user.username,
        avatarUrl: p.avatarUrl ?? undefined,
        elo: stats.elo,
        wins: stats.wins,
        losses: stats.losses,
        gamesPlayed: stats.gamesPlayed,
        avgResponseTime: stats.avgResponseTime,
        streak: stats.streak,
      };
    })
    .sort((a, b) => b.elo - a.elo)
    .map((e, i) => ({ ...e, rank: i + 1 }));

  res.json(entries);
});

export default router;
