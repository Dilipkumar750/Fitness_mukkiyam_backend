import { Router } from 'express';
import {
  listPrograms,
  createProgram,
  updateProgram,
  deleteProgram,
} from '../controllers/programsController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listPrograms);
router.post('/', requireAdmin, createProgram);
router.put('/:id', requireAdmin, updateProgram);
router.delete('/:id', requireAdmin, deleteProgram);

export default router;
