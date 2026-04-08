import { Router } from 'express';
import { prisma } from '../index';
import { authMiddleware } from '../middleware/auth';
import type { AuthRequest } from '../middleware/auth';
import type { Response } from 'express';
import type { Question } from '@honzivatel/shared';
import { QuestionType, QuestionDifficulty, QuestionCategory } from '@honzivatel/shared';

const router = Router();

function buildQuestion(q: {
  id: string; prompt: string; type: string; difficulty: string; category: string;
  tags: string; explanation: string | null; mediaUrl: string | null; answerPayload: string;
  createdBy: string; approved: boolean; createdAt: Date; updatedAt: Date;
}): Question {
  return {
    id: q.id,
    prompt: q.prompt,
    type: q.type as QuestionType,
    difficulty: q.difficulty as QuestionDifficulty,
    category: q.category as QuestionCategory,
    tags: JSON.parse(q.tags) as string[],
    explanation: q.explanation ?? undefined,
    mediaUrl: q.mediaUrl ?? undefined,
    answerPayload: JSON.parse(q.answerPayload) as import('@honzivatel/shared').AnswerPayload,
    createdBy: q.createdBy,
    approved: q.approved,
    createdAt: q.createdAt.toISOString(),
    updatedAt: q.updatedAt.toISOString(),
  };
}

router.get('/', async (req: AuthRequest, res: Response): Promise<void> => {
  const page = Number(req.query['page'] ?? 1);
  const pageSize = Number(req.query['pageSize'] ?? 20);
  const category = req.query['category'] as string | undefined;
  const difficulty = req.query['difficulty'] as string | undefined;
  const type = req.query['type'] as string | undefined;
  const approved = req.query['approved'] !== 'false';

  const where: Record<string, unknown> = { approved };
  if (category) where['category'] = category;
  if (difficulty) where['difficulty'] = difficulty;
  if (type) where['type'] = type;

  const [total, data] = await Promise.all([
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    prisma.question.count({ where: where as any }),
    prisma.question.findMany({
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      where: where as any,
      skip: (page - 1) * pageSize,
      take: pageSize,
      orderBy: { createdAt: 'desc' },
    }),
  ]);

  res.json({ data: data.map(buildQuestion), total, page, pageSize, hasMore: page * pageSize < total });
});

router.post('/', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { prompt, type, difficulty, category, tags, explanation, mediaUrl, answerPayload } = req.body as {
    prompt?: string; type?: string; difficulty?: string; category?: string;
    tags?: string[]; explanation?: string; mediaUrl?: string; answerPayload?: unknown;
  };
  if (!prompt || !type || !answerPayload) {
    res.status(400).json({ error: 'prompt, type and answerPayload are required' }); return;
  }
  const q = await prisma.question.create({
    data: {
      prompt,
      type: type ?? 'MULTIPLE_CHOICE',
      difficulty: difficulty ?? 'MEDIUM',
      category: category ?? 'MIXED',
      tags: JSON.stringify(tags ?? []),
      explanation,
      mediaUrl,
      answerPayload: JSON.stringify(answerPayload),
      createdBy: req.userId,
      approved: false,
    },
  });
  res.status(201).json(buildQuestion(q));
});

router.get('/:id', async (req: AuthRequest, res: Response): Promise<void> => {
  const q = await prisma.question.findUnique({ where: { id: req.params['id'] } });
  if (!q) { res.status(404).json({ error: 'Not found' }); return; }
  res.json(buildQuestion(q));
});

router.patch('/:id', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const q = await prisma.question.findUnique({ where: { id: req.params['id'] } });
  if (!q) { res.status(404).json({ error: 'Not found' }); return; }
  if (q.createdBy !== req.userId) { res.status(403).json({ error: 'Forbidden' }); return; }

  const { prompt, difficulty, category, tags, explanation, mediaUrl, approved } = req.body as {
    prompt?: string; difficulty?: string; category?: string;
    tags?: string[]; explanation?: string; mediaUrl?: string; approved?: boolean;
  };
  const updated = await prisma.question.update({
    where: { id: q.id },
    data: {
      prompt: prompt ?? q.prompt,
      difficulty: difficulty ?? q.difficulty,
      category: category ?? q.category,
      tags: tags ? JSON.stringify(tags) : q.tags,
      explanation: explanation ?? q.explanation,
      mediaUrl: mediaUrl ?? q.mediaUrl,
      approved: approved ?? q.approved,
    },
  });
  res.json(buildQuestion(updated));
});

router.post('/:id/report', authMiddleware, async (req: AuthRequest, res: Response): Promise<void> => {
  if (!req.userId) { res.status(401).json({ error: 'Unauthorized' }); return; }
  const { reason } = req.body as { reason?: string };
  if (!reason) { res.status(400).json({ error: 'reason required' }); return; }
  const report = await prisma.questionReport.create({
    data: { questionId: req.params['id'], reporterId: req.userId, reason },
  });
  res.status(201).json(report);
});

export default router;
