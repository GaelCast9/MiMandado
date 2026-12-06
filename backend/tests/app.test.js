import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';
import { requireRole } from '../src/middlewares/role.middleware.js';
import { registerSchema, loginSchema } from '../src/validators/auth.validator.js';
import { createCategorySchema } from '../src/validators/category.validator.js';
import { createCatalogProductSchema } from '../src/validators/catalog.validator.js';
import { createItemSchema, syncBatchSchema } from '../src/validators/list.validator.js';

function startTestServer() {
  const app = createApp();
  return new Promise((resolve) => {
    const server = http.createServer(app);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      resolve({ server, baseUrl: `http://127.0.0.1:${port}` });
    });
  });
}

test('GET /api/health responde 200 ok', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    const res = await fetch(`${baseUrl}/api/health`);
    const body = await res.json();
    assert.equal(res.status, 200);
    assert.equal(body.ok, true);
    assert.equal(body.service, 'mimandado-backend');
  } finally {
    server.close();
  }
});

test('Rutas protegidas rechazan peticiones sin token JWT (401)', async () => {
  const { server, baseUrl } = await startTestServer();
  try {
    for (const endpoint of ['/api/auth/me', '/api/categories', '/api/catalog', '/api/users', '/api/lists/bootstrap']) {
      const res = await fetch(`${baseUrl}${endpoint}`);
      assert.equal(res.status, 401, `Se esperaba 401 en ${endpoint}`);
    }
  } finally {
    server.close();
  }
});

test('Middleware requireRole bloquea USER en rutas de SUPERADMIN (403)', () => {
  const guard = requireRole('SUPERADMIN');
  let statusCode = null;
  let nextCalled = false;

  const res = {
    status(code) {
      statusCode = code;
      return { json: () => {} };
    },
  };

  guard({ user: { id: 2, role: 'USER' } }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, false);
  assert.equal(statusCode, 403);

  guard({ user: { id: 1, role: 'SUPERADMIN' } }, res, () => {
    nextCalled = true;
  });
  assert.equal(nextCalled, true);
});

test('Validadores Zod aceptan payloads validos y rechazan invalidos', () => {
  assert.equal(
    registerSchema.safeParse({ name: 'Ana Lopez', email: 'ANA@TEST.COM', password: 'password123' }).success,
    true
  );
  assert.equal(
    registerSchema.safeParse({ name: 'A', email: 'correo-invalido', password: '123' }).success,
    false
  );
  assert.equal(
    loginSchema.safeParse({ email: 'demo@mimandado.com', password: 'Demo1234!' }).success,
    true
  );

  assert.equal(
    createCategorySchema.safeParse({ name: 'Congelados', icon: '❄️', color: '#0891b2', aisle_order: 9 }).success,
    true
  );
  assert.equal(
    createCategorySchema.safeParse({ name: 'X', color: 'azul' }).success,
    false
  );

  assert.equal(
    createCatalogProductSchema.safeParse({ name: 'Pan integral', category_id: 2, default_unit: 'paquete', estimated_price: 52 }).success,
    true
  );

  assert.equal(
    createItemSchema.safeParse({ name: 'Aguacate Hass', category_id: 1, quantity: 1.5, unit: 'kg' }).success,
    true
  );
  assert.equal(
    createItemSchema.safeParse({ name: '', category_id: -1, quantity: 0 }).success,
    false
  );

  const validSync = syncBatchSchema.safeParse({
    operations: [
      {
        type: 'UPSERT_ITEM',
        client_id: 'cid-123',
        list_client_id: 'list-123',
        payload: { category_id: 1, name: 'Leche', quantity: 2, unit: 'L', is_purchased: true },
      },
      { type: 'DELETE_ITEM', client_id: 'cid-old' },
    ],
  });
  assert.equal(validSync.success, true);
});
