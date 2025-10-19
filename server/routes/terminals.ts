import { Router } from 'express';
import multer from 'multer';
import { prisma } from '../utils/prisma';
import {
  getTerminals,
  createTerminal,
  deleteTerminal,
  handleMessage,
  forceSpeak,
  updateGreeting,
  handleQuestion,
  reportTeacherReadiness,
} from '../controllers/terminalController';

const router = Router();

// Configure multer for file uploads
const upload = multer({
  dest: 'uploads/',
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB limit
  },
});

// Terminal CRUD operations
router.get('/', getTerminals);
router.post('/', createTerminal);
router.delete('/:id', deleteTerminal);

// Terminal actions
router.post('/:id/message', upload.single('file'), handleMessage);
router.post('/:id/force-speak', forceSpeak);
router.post('/:id/greeting', updateGreeting);
router.post('/:id/question', handleQuestion);
// クライアント端末からの先生モード受け入れ可否報告
router.post('/:id/teacher-ready', reportTeacherReadiness);
router.post('/:id/complete-reading', async (req, res, next) => {
  try {
    await prisma.terminal.update({
      where: { id: req.params.id },
      data: { readingCompleted: true }
    });
    res.json({ success: true });
  } catch (error) {
    next(error);
  }
});

export default router;