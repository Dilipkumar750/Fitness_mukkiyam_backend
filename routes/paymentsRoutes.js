import { Router } from 'express';
import {
  createPaymentOrder,
  verifyAndActivatePayment,
  recordPaymentFailure,
  getMyPayments,
  listAllPaymentsAdmin,
} from '../controllers/paymentsController.js';
import { requireAdmin, requireMember } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/create-order', requireMember, createPaymentOrder);
router.post('/verify', requireMember, verifyAndActivatePayment);
router.post('/fail', requireMember, recordPaymentFailure);
router.get('/my', requireMember, getMyPayments);
router.get('/', requireAdmin, listAllPaymentsAdmin);

export default router;
