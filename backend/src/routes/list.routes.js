import { Router } from 'express';
import { authenticate } from '../middlewares/auth.middleware.js';
import { validate } from '../middlewares/validate.middleware.js';
import {
  createListSchema,
  updateListSchema,
  createItemSchema,
  updateItemSchema,
  syncBatchSchema,
} from '../validators/list.validator.js';
import {
  getBootstrapSnapshot,
  listShoppingLists,
  createShoppingList,
  updateShoppingList,
  deleteShoppingList,
  getListItems,
  addListItem,
  updateListItem,
  toggleListItem,
  deleteListItem,
  clearPurchasedItems,
  syncBatch,
} from '../controllers/list.controller.js';

const router = Router();

router.use(authenticate);

// Endpoints clave para PWA offline-first
router.get('/bootstrap', getBootstrapSnapshot);
router.post('/sync', validate(syncBatchSchema), syncBatch);

// CRUD de listas
router.get('/', listShoppingLists);
router.post('/', validate(createListSchema), createShoppingList);
router.put('/:listId', validate(updateListSchema), updateShoppingList);
router.delete('/:listId', deleteShoppingList);

// CRUD de productos dentro de una lista
router.get('/:listId/items', getListItems);
router.post('/:listId/items', validate(createItemSchema), addListItem);
router.delete('/:listId/purchased', clearPurchasedItems);

// Mutaciones directas por item
router.put('/items/:itemId', validate(updateItemSchema), updateListItem);
router.patch('/items/:itemId/toggle', toggleListItem);
router.delete('/items/:itemId', deleteListItem);

export default router;
