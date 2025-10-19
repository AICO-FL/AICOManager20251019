import { Router } from 'express';
import { prisma } from '../utils/prisma';
import { AppError } from '../utils/AppError';

const router = Router();

// ジョブ一覧（最新順）
router.get('/', async (_req, res, next) => {
  try {
    const jobs = await prisma.$queryRawUnsafe<any[]>(
      'SELECT * FROM "print_jobs" ORDER BY "createdAt" DESC LIMIT 200'
    );
    res.json(jobs);
  } catch (error) {
    next(error);
  }
});

// ジョブ詳細
router.get('/:jobId', async (req, res, next) => {
  try {
    const { jobId } = req.params;
    const jobs = await prisma.$queryRawUnsafe<any[]>(
      'SELECT * FROM "print_jobs" WHERE "jobId" = $1',
      jobId
    );
    if (!jobs || jobs.length === 0) throw new AppError('ジョブが見つかりません', 404);
    res.json(jobs[0]);
  } catch (error) {
    next(error);
  }
});

export default router;



