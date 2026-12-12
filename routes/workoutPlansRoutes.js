import { Router } from 'express';
import {
  listWorkoutPlans,
  createWorkoutPlan,
  updateWorkoutPlan,
  deleteWorkoutPlan,
} from '../controllers/workoutPlansController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listWorkoutPlans);
router.post('/', requireAdmin, createWorkoutPlan);
router.put('/:id', requireAdmin, updateWorkoutPlan);
router.delete('/:id', requireAdmin, deleteWorkoutPlan);

export default router;
