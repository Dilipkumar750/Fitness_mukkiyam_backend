import { Router } from 'express';
import { loginAdmin, getAdminProfile } from '../controllers/authController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/login', loginAdmin);
router.get('/me', requireAdmin, getAdminProfile);

export default router;
