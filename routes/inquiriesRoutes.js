import { Router } from 'express';
import {
  listInquiries,
  createInquiry,
  updateInquiryStatus,
  deleteInquiry,
} from '../controllers/inquiriesController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', requireAdmin, listInquiries);
router.post('/', createInquiry);
router.patch('/:id', requireAdmin, updateInquiryStatus);
router.delete('/:id', requireAdmin, deleteInquiry);

export default router;
