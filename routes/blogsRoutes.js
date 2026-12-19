import { Router } from 'express';
import {
  listBlogs,
  getBlogBySlugOrId,
  createBlog,
  updateBlog,
  deleteBlog,
} from '../controllers/blogsController.js';
import { requireAdmin, requireSection } from '../middleware/authMiddleware.js';

const router = Router();

router.get('/', listBlogs);
router.get('/:idOrSlug', getBlogBySlugOrId);
router.post('/', requireAdmin, requireSection('blogs'), createBlog);
router.put('/:id', requireAdmin, requireSection('blogs'), updateBlog);
router.delete('/:id', requireAdmin, requireSection('blogs'), deleteBlog);

export default router;
