import { Router } from 'express';
import {
  listPricing,
  createPricing,
  updatePricing,
  deletePricing,
} from '../controllers/pricingController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listPricing);
router.post('/', requireAdmin, requireSection('pricing'), createPricing);
router.put('/:id', requireAdmin, requireSection('pricing'), updatePricing);
router.delete('/:id', requireAdmin, requireSection('pricing'), deletePricing);

export default router;
