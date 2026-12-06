import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { requireRole } from '../middlewares/role.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createCatalogProductSchema,
  updateCatalogProductSchema,
} from '../validators/catalog.validator.js';
import {
  listCatalogProducts,
  createCatalogProduct,
  updateCatalogProduct,
  deleteCatalogProduct,
} from '../controllers/catalog.controller.js';

const router = Router();

router.use(authenticate);

router.get('/', listCatalogProducts);
router.post('/', requireRole('SUPERADMIN'), validate(createCatalogProductSchema), createCatalogProduct);
router.put('/:id', requireRole('SUPERADMIN'), validate(updateCatalogProductSchema), updateCatalogProduct);
router.delete('/:id', requireRole('SUPERADMIN'), deleteCatalogProduct);

export default router;
