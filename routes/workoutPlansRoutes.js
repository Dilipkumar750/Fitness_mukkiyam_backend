import { Router } from 'express';
import {
  listWorkoutPlans,
  createWorkoutPlan,
  updateWorkoutPlan,
  deleteWorkoutPlan,
} from '../controllers/workoutPlansController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listWorkoutPlans);
router.post('/', requireAdmin, requireSection('workout-plans'), createWorkoutPlan);
router.put('/:id', requireAdmin, requireSection('workout-plans'), updateWorkoutPlan);
router.delete('/:id', requireAdmin, requireSection('workout-plans'), deleteWorkoutPlan);

export default router;
