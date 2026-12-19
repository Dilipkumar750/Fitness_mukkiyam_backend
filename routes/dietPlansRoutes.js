import { Router } from 'express';
import {
  listDietPlans,
  createDietPlan,
  updateDietPlan,
  deleteDietPlan,
} from '../controllers/dietPlansController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listDietPlans);
router.post('/', requireAdmin, requireSection('diet-plans'), createDietPlan);
router.put('/:id', requireAdmin, requireSection('diet-plans'), updateDietPlan);
router.delete('/:id', requireAdmin, requireSection('diet-plans'), deleteDietPlan);

export default router;
