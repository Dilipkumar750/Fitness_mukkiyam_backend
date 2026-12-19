import { Router } from 'express';
import {
  listPublicBatches,
  listMemberBatches,
  createBatch,
  updateBatch,
  deleteBatch,
} from '../controllers/batchesController.js';
import { requireAdmin, requireMember, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listPublicBatches);
router.get('/member', requireMember, listMemberBatches);
router.post('/', requireAdmin, requireSection('batches'), createBatch);
router.put('/:id', requireAdmin, requireSection('batches'), updateBatch);
router.delete('/:id', requireAdmin, requireSection('batches'), deleteBatch);

export default router;
