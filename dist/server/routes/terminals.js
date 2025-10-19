"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const multer_1 = __importDefault(require("multer"));
const prisma_1 = require("../utils/prisma");
const terminalController_1 = require("../controllers/terminalController");
const router = (0, express_1.Router)();
// Configure multer for file uploads
const upload = (0, multer_1.default)({
    dest: 'uploads/',
    limits: {
        fileSize: 10 * 1024 * 1024, // 10MB limit
    },
});
// Terminal CRUD operations
router.get('/', terminalController_1.getTerminals);
router.post('/', terminalController_1.createTerminal);
router.delete('/:id', terminalController_1.deleteTerminal);
// Terminal actions
router.post('/:id/message', upload.single('file'), terminalController_1.handleMessage);
router.post('/:id/force-speak', terminalController_1.forceSpeak);
router.post('/:id/greeting', terminalController_1.updateGreeting);
router.post('/:id/question', terminalController_1.handleQuestion);
// クライアント端末からの先生モード受け入れ可否報告
router.post('/:id/teacher-ready', terminalController_1.reportTeacherReadiness);
router.post('/:id/complete-reading', async (req, res, next) => {
    try {
        await prisma_1.prisma.terminal.update({
            where: { id: req.params.id },
            data: { readingCompleted: true }
        });
        res.json({ success: true });
    }
    catch (error) {
        next(error);
    }
});
exports.default = router;
//# sourceMappingURL=terminals.js.map