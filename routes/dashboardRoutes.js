import { Router } from 'express';
import { getDashboardStats } from '../controllers/dashboardController.js';
import { requireAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', requireAdmin, getDashboardStats);

export default router;
