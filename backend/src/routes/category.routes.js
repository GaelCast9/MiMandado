import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createCategorySchema,
  updateCategorySchema,
} from '../validators/category.validator.js';
import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
} from '../controllers/category.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', listCategories);
router.post('/', requireRole('SUPERADMIN'), validate(createCategorySchema), createCategory);
router.put('/:id', requireRole('SUPERADMIN'), validate(updateCategorySchema), updateCategory);
router.delete('/:id', requireRole('SUPERADMIN'), deleteCategory);

export default router;
