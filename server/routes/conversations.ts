import { Router } from 'express';
import {
  getConversations,
  downloadConversations,
  getHourlyStats,
  getConversationStats,
} from '../controllers/conversationController';

const router = Router();

router.get('/', getConversations);
router.get('/download', downloadConversations);
router.get('/hourly-stats', getHourlyStats);
router.get('/stats', getConversationStats);

export default router;