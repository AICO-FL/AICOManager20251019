"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const prisma_1 = require("../utils/prisma");
const AppError_1 = require("../utils/AppError");
const router = (0, express_1.Router)();
// ジョブ一覧（最新順）
router.get('/', async (_req, res, next) => {
    try {
        const jobs = await prisma_1.prisma.$queryRawUnsafe('SELECT * FROM "print_jobs" ORDER BY "createdAt" DESC LIMIT 200');
        res.json(jobs);
    }
    catch (error) {
        next(error);
    }
});
// ジョブ詳細
router.get('/:jobId', async (req, res, next) => {
    try {
        const { jobId } = req.params;
        const jobs = await prisma_1.prisma.$queryRawUnsafe('SELECT * FROM "print_jobs" WHERE "jobId" = $1', jobId);
        if (!jobs || jobs.length === 0)
            throw new AppError_1.AppError('ジョブが見つかりません', 404);
        res.json(jobs[0]);
    }
    catch (error) {
        next(error);
    }
});
exports.default = router;
//# sourceMappingURL=printJobs.js.map