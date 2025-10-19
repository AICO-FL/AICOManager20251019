import { Router } from 'express';
import {
  getServerSettings,
  updateServerSettings,
  getSystemSetting,
  updateSystemSetting,
  getServerStatusSummary,
} from '../controllers/systemController';

const router = Router();

// Server settings routes
router.get('/server-settings', getServerSettings);
router.put('/server-settings', updateServerSettings);

// Server status summary (backend fetch to avoid CORS/redirect issues)
router.get('/server-status', getServerStatusSummary);

// Generic system settings routes
router.get('/settings/:key', getSystemSetting);
router.put('/settings/:key', updateSystemSetting);

export default router;