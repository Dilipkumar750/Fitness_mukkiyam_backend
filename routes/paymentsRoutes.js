import { Router } from 'express';
import {
  getPaymentGatewayConfig,
  createPaymentOrder,
  verifyAndActivatePayment,
  recordPaymentFailure,
  getMyPayments,
  listAllPaymentsAdmin,
  deletePaymentAdmin,
} from '../controllers/paymentsController.js';
import { requireAdmin, requireMember, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/config', getPaymentGatewayConfig);
router.post('/create-order', requireMember, createPaymentOrder);
router.post('/verify', requireMember, verifyAndActivatePayment);
router.post('/fail', requireMember, recordPaymentFailure);
router.get('/my', requireMember, getMyPayments);
router.get('/', requireAdmin, requireSection('payments'), listAllPaymentsAdmin);
router.delete('/:id', requireAdmin, requireSection('payments'), deletePaymentAdmin);

export default router;
