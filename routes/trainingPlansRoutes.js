import { Router } from 'express';
import {
  listTrainingPlans,
  createTrainingPlan,
  updateTrainingPlan,
  deleteTrainingPlan,
} from '../controllers/trainingPlansController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listTrainingPlans);
router.post('/', requireAdmin, createTrainingPlan);
router.put('/:id', requireAdmin, updateTrainingPlan);
router.delete('/:id', requireAdmin, deleteTrainingPlan);

export default router;
