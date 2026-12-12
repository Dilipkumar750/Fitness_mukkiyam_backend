import { Router } from 'express';
import {
  registerMember,
  loginMember,
  getMyDashboardData,
  updateMyProfile,
  addMyProgressLog,
  addMyWorkoutLog,
} from '../controllers/memberAuthController.js';
import { requireMember } from '../middleware/authMiddleware.js';

const router = Router();

router.post('/register', registerMember);
router.post('/login', loginMember);
router.get('/me', requireMember, getMyDashboardData);
router.put('/me', requireMember, updateMyProfile);
router.post('/me/progress', requireMember, addMyProgressLog);
router.post('/me/workouts', requireMember, addMyWorkoutLog);

export default router;
