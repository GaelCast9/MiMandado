import { Router } from 'express';
import authRoutes from './auth.routes.js';
import categoryRoutes from './category.routes.js';
import catalogRoutes from './catalog.routes.js';
import userRoutes from './user.routes.js';
import listRoutes from './list.routes.js';

const router = Router();

router.get('/health', (req, res) => {
  res.json({
    ok: true,
    service: 'mimandado-backend',
    timestamp: new Date().toISOString(),
  });
});

router.use('/auth', authRoutes);
router.use('/categories', categoryRoutes);
router.use('/catalog', catalogRoutes);
router.use('/users', userRoutes);
router.use('/lists', listRoutes);

export default router;
