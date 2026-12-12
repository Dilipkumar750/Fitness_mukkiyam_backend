import { Router } from 'express';
import {
  listDietPlans,
  createDietPlan,
  updateDietPlan,
  deleteDietPlan,
} from '../controllers/dietPlansController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listDietPlans);
router.post('/', requireAdmin, createDietPlan);
router.put('/:id', requireAdmin, updateDietPlan);
router.delete('/:id', requireAdmin, deleteDietPlan);

export default router;
