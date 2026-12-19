import { Router } from 'express';
import {
  listPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
} from '../controllers/programsController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listPrograms);
router.post('/', requireAdmin, requireSection('programs'), createProgram);
router.put('/:id', requireAdmin, requireSection('programs'), updateProgram);
router.delete('/:id', requireAdmin, requireSection('programs'), deleteProgram);

export default router;
