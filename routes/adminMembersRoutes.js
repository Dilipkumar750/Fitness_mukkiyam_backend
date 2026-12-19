import { Router } from 'express';
import {
  listAllMembers,
  getMemberDetail,
  createMemberByAdmin,
  updateMemberByAdmin,
  deleteMemberByAdmin,
} from '../controllers/membersAdminController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.use(requireAdmin, requireSection('members'));
router.get('/', listAllMembers);
router.get('/:id', getMemberDetail);
router.post('/', createMemberByAdmin);
router.put('/:id', updateMemberByAdmin);
router.delete('/:id', deleteMemberByAdmin);

export default router;
