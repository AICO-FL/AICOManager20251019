import { Router } from 'express';
import {
  getScripts,
  createScript,
  updateScript,
  deleteScript,
  startTeacherMode,
  stopTeacherMode,
  getTeacherRuntimeStatus,
} from '../controllers/teacherController';

const router = Router();

router.get('/', getScripts);
router.post('/', createScript);
router.put('/:id', updateScript);
router.delete('/:id', deleteScript);
router.post('/:scriptId/start', startTeacherMode);
router.post('/:scriptId/stop', stopTeacherMode);
router.get('/runtime/:terminalId', getTeacherRuntimeStatus);

export default router;