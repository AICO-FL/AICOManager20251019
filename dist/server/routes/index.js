"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.router = void 0;
const express_1 = require("express");
const auth_1 = __importDefault(require("./auth"));
const terminals_1 = __importDefault(require("./terminals"));
const conversations_1 = __importDefault(require("./conversations"));
const files_1 = __importDefault(require("./files"));
const actions_1 = __importDefault(require("./actions"));
const templates_1 = __importDefault(require("./templates"));
const users_1 = __importDefault(require("./users"));
const teacher_1 = __importDefault(require("./teacher"));
const system_1 = __importDefault(require("./system"));
const printers_1 = __importDefault(require("./printers"));
const printJobs_1 = __importDefault(require("./printJobs"));
const auth_2 = require("../middleware/auth");
const sseService_1 = require("../services/sseService");
const prisma_1 = require("../utils/prisma");
const logger_1 = require("../utils/logger");
const router = (0, express_1.Router)();
exports.router = router;
// Health check endpoint
router.get('/health', async (_req, res) => {
    try {
        await prisma_1.prisma.$queryRaw `SELECT 1`;
        res.json({
            status: 'healthy',
            database: 'connected',
            timestamp: new Date().toISOString()
        });
    }
    catch (error) {
        logger_1.logger.error('Health check failed:', error);
        res.status(503).json({
            status: 'unhealthy',
            database: 'disconnected',
            timestamp: new Date().toISOString()
        });
    }
});
// Public routes
router.use('/auth', auth_1.default);
// SSE setup
(0, sseService_1.setupSSE)(router);
// Protected routes
router.use('/terminals', auth_2.authenticate, terminals_1.default);
router.use('/conversations', auth_2.authenticate, conversations_1.default);
router.use('/files', auth_2.authenticate, files_1.default);
router.use('/printers', auth_2.authenticate, printers_1.default);
router.use('/print-jobs', auth_2.authenticate, printJobs_1.default);
router.use('/actions', auth_2.authenticate, actions_1.default);
router.use('/templates', auth_2.authenticate, templates_1.default);
router.use('/users', auth_2.authenticate, users_1.default);
router.use('/teacher', auth_2.authenticate, teacher_1.default);
router.use('/system', auth_2.authenticate, system_1.default);
// Unknown API routes -> 404 JSON (avoid SPA fallback returning index.html for /api/*)
router.use((_, res) => {
    res.status(404).json({ message: 'Not Found' });
});
//# sourceMappingURL=index.js.map