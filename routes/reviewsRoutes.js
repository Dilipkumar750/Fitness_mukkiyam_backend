import { Router } from 'express';
import {
  listReviews,
  createReview,
  updateReview,
  deleteReview,
} from '../controllers/reviewsController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listReviews);
router.post('/', createReview);
router.put('/:id', requireAdmin, updateReview);
router.patch('/:id', requireAdmin, updateReview);
router.delete('/:id', requireAdmin, deleteReview);

export default router;
