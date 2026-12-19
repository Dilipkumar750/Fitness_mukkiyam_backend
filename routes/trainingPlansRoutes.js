import { Router } from 'express';
import {
  listTrainingPlans,
  createTrainingPlan,
  updateTrainingPlan,
  deleteTrainingPlan,
} from '../controllers/trainingPlansController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listTrainingPlans);
router.post('/', requireAdmin, requireSection('training-plans'), createTrainingPlan);
router.put('/:id', requireAdmin, requireSection('training-plans'), updateTrainingPlan);
router.delete('/:id', requireAdmin, requireSection('training-plans'), deleteTrainingPlan);

export default router;
