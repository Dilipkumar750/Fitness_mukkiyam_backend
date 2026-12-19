import { Router } from 'express';
import {
  listUsers,
  createUser,
  updateUser,
  toggleUserStatus,
  deleteUser,
} from '../controllers/usersController.js';
import { requireAdmin, requireSuperAdmin } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAdmin, requireSuperAdmin);
router.get('/', listUsers);
router.post('/', createUser);
router.put('/:id', updateUser);
router.patch('/:id/status', toggleUserStatus);
router.delete('/:id', deleteUser);

export default router;
