import { Router } from 'express';
import {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
} from '../controllers/reviewsController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listReviews);
router.post('/', createReview);
router.put('/:id', requireAdmin, requireSection('reviews'), updateReview);
router.patch('/:id', requireAdmin, requireSection('reviews'), updateReview);
router.delete('/:id', requireAdmin, requireSection('reviews'), deleteReview);

export default router;
