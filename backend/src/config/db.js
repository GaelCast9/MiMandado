import mysql from 'mysql2/promise';
import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { env } from './env.js';

let pool;

export function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      database: env.db.name,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      decimalNumbers: true,
      allowPublicKeyRetrieval: true,
    });
  }
  return pool;
}

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function ensureDatabaseExists() {
  const safeDbName = env.db.name.replace(/[^a-zA-Z0-9_-]/g, '');
  let conn;
  try {
    conn = await mysql.createConnection({
      host: env.db.host,
      port: env.db.port,
      user: env.db.user,
      password: env.db.password,
      charset: 'utf8mb4',
      allowPublicKeyRetrieval: true,
    });
    await conn.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeDbName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } catch (err) {
    // Si el usuario solo tiene permisos sobre la BD especifica, continuamos
    if (err.code !== 'ER_DBACCESS_DENIED_ERROR' && err.code !== 'ER_SPECIFIC_ACCESS_DENIED_ERROR') {
      throw err;
    }
  } finally {
    if (conn) await conn.end();
  }
}

async function createTables(db) {
  await db.query(`
    CREATE TABLE IF NOT EXISTS users (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(100) NOT NULL,
      email VARCHAR(150) NOT NULL UNIQUE,
      password_hash VARCHAR(255) NOT NULL,
      role ENUM('SUPERADMIN', 'USER') NOT NULL DEFAULT 'USER',
      active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS categories (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(80) NOT NULL UNIQUE,
      icon VARCHAR(16) NOT NULL DEFAULT '🛒',
      color VARCHAR(20) NOT NULL DEFAULT '#16a34a',
      aisle_order INT NOT NULL DEFAULT 10,
      active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS catalog_products (
      id INT AUTO_INCREMENT PRIMARY KEY,
      name VARCHAR(120) NOT NULL,
      category_id INT NOT NULL,
      default_unit VARCHAR(30) NOT NULL DEFAULT 'pza',
      estimated_price DECIMAL(10,2) DEFAULT NULL,
      active TINYINT(1) NOT NULL DEFAULT 1,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      UNIQUE KEY uq_catalog_name_cat (name, category_id),
      CONSTRAINT fk_catalog_category FOREIGN KEY (category_id)
        REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS shopping_lists (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_id VARCHAR(64) UNIQUE NULL,
      user_id INT NOT NULL,
      name VARCHAR(120) NOT NULL,
      description VARCHAR(255) NOT NULL DEFAULT '',
      is_archived TINYINT(1) NOT NULL DEFAULT 0,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_lists_user (user_id),
      CONSTRAINT fk_lists_user FOREIGN KEY (user_id)
        REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);

  await db.query(`
    CREATE TABLE IF NOT EXISTS list_items (
      id INT AUTO_INCREMENT PRIMARY KEY,
      client_id VARCHAR(64) UNIQUE NULL,
      list_id INT NOT NULL,
      category_id INT NOT NULL,
      catalog_product_id INT NULL,
      name VARCHAR(150) NOT NULL,
      quantity DECIMAL(10,2) NOT NULL DEFAULT 1,
      unit VARCHAR(30) NOT NULL DEFAULT 'pza',
      notes VARCHAR(255) NOT NULL DEFAULT '',
      estimated_price DECIMAL(10,2) DEFAULT NULL,
      is_purchased TINYINT(1) NOT NULL DEFAULT 0,
      purchased_at TIMESTAMP NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
      updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
      INDEX idx_items_list (list_id),
      INDEX idx_items_category (category_id),
      CONSTRAINT fk_items_list FOREIGN KEY (list_id)
        REFERENCES shopping_lists(id) ON DELETE CASCADE,
      CONSTRAINT fk_items_category FOREIGN KEY (category_id)
        REFERENCES categories(id) ON UPDATE CASCADE ON DELETE RESTRICT,
      CONSTRAINT fk_items_catalog FOREIGN KEY (catalog_product_id)
        REFERENCES catalog_products(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
  `);
}

const DEFAULT_CATEGORIES = [
  { name: 'Frutas y Verduras', icon: '🥬', color: '#16a34a', aisle_order: 1 },
  { name: 'Panadería y Tortillería', icon: '🥖', color: '#d97706', aisle_order: 2 },
  { name: 'Carnes y Pescados', icon: '🥩', color: '#dc2626', aisle_order: 3 },
  { name: 'Lácteos y Huevo', icon: '🥛', color: '#2563eb', aisle_order: 4 },
  { name: 'Abarrotes y Despensa', icon: '🥫', color: '#ca8a04', aisle_order: 5 },
  { name: 'Bebidas', icon: '🧃', color: '#0891b2', aisle_order: 6 },
  { name: 'Limpieza del Hogar', icon: '🧼', color: '#7c3aed', aisle_order: 7 },
  { name: 'Higiene Personal', icon: '🧴', color: '#db2777', aisle_order: 8 },
];

const DEFAULT_CATALOG = [
  ['Aguacate Hass', 'Frutas y Verduras', 'kg', 68.0],
  ['Jitomate Saladet', 'Frutas y Verduras', 'kg', 34.0],
  ['Limón con semilla', 'Frutas y Verduras', 'kg', 39.0],
  ['Plátano Chiapas', 'Frutas y Verduras', 'kg', 26.0],
  ['Cebolla blanca', 'Frutas y Verduras', 'kg', 32.0],
  ['Cilantro fresco', 'Frutas y Verduras', 'manojo', 12.0],
  ['Tortillas de maíz', 'Panadería y Tortillería', 'kg', 24.0],
  ['Pan de caja integral', 'Panadería y Tortillería', 'paquete', 52.0],
  ['Bolillo', 'Panadería y Tortillería', 'pza', 3.5],
  ['Pechuga de pollo', 'Carnes y Pescados', 'kg', 125.0],
  ['Carne molida de res', 'Carnes y Pescados', 'kg', 165.0],
  ['Filete de tilapia', 'Carnes y Pescados', 'kg', 135.0],
  ['Leche entera 1L', 'Lácteos y Huevo', 'L', 29.0],
  ['Huevo blanco (18 pzas)', 'Lácteos y Huevo', 'caja', 58.0],
  ['Queso Oaxaca', 'Lácteos y Huevo', 'g', 75.0],
  ['Yogurt natural', 'Lácteos y Huevo', 'L', 48.0],
  ['Arroz súper extra', 'Abarrotes y Despensa', 'kg', 32.0],
  ['Frijol negro', 'Abarrotes y Despensa', 'kg', 44.0],
  ['Aceite vegetal 900ml', 'Abarrotes y Despensa', 'pza', 46.0],
  ['Pasta espagueti', 'Abarrotes y Despensa', 'paquete', 14.0],
  ['Café soluble', 'Abarrotes y Despensa', 'pza', 98.0],
  ['Agua purificada 1.5L', 'Bebidas', 'pza', 18.0],
  ['Jugo de naranja 1L', 'Bebidas', 'L', 36.0],
  ['Detergente líquido', 'Limpieza del Hogar', 'L', 95.0],
  ['Cloro multiusos', 'Limpieza del Hogar', 'L', 24.0],
  ['Papel higiénico (12 rollos)', 'Limpieza del Hogar', 'paquete', 110.0],
  ['Shampoo diario', 'Higiene Personal', 'pza', 78.0],
  ['Pasta dental', 'Higiene Personal', 'pza', 42.0],
];

async function seedInitialData(db) {
  // 1. Seed SuperAdmin si no existe
  const [adminRows] = await db.query('SELECT id FROM users WHERE email = ?', [env.seed.adminEmail]);
  if (adminRows.length === 0) {
    const adminHash = await bcrypt.hash(env.seed.adminPass, 10);
    await db.query(
      'INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)',
      [env.seed.adminName, env.seed.adminEmail, adminHash, 'SUPERADMIN']
    );
    console.log(`[seed] SuperAdmin creado: ${env.seed.adminEmail}`);
  }

  // 2. Seed Categorias si esta vacio
  const [catCountRows] = await db.query('SELECT COUNT(*) AS total FROM categories');
  if (catCountRows[0].total === 0) {
    for (const cat of DEFAULT_CATEGORIES) {
      await db.query(
        'INSERT IGNORE INTO categories (name, icon, color, aisle_order, active) VALUES (?, ?, ?, ?, 1)',
        [cat.name, cat.icon, cat.color, cat.aisle_order]
      );
    }
    console.log(`[seed] ${DEFAULT_CATEGORIES.length} categorías iniciales creadas`);
  }

  // Mapa de categorias para catalogo y lista demo
  const [allCats] = await db.query('SELECT id, name FROM categories');
  const catMap = new Map(allCats.map((c) => [c.name, c.id]));

  // 3. Seed Catalogo maestro si esta vacio
  const [prodCountRows] = await db.query('SELECT COUNT(*) AS total FROM catalog_products');
  if (prodCountRows[0].total === 0) {
    for (const [name, catName, unit, price] of DEFAULT_CATALOG) {
      const catId = catMap.get(catName);
      if (catId) {
        await db.query(
          'INSERT IGNORE INTO catalog_products (name, category_id, default_unit, estimated_price, active) VALUES (?, ?, ?, ?, 1)',
          [name, catId, unit, price]
        );
      }
    }
    console.log(`[seed] ${DEFAULT_CATALOG.length} productos de catálogo creados`);
  }

  // 4. Seed Usuario demo con lista inicial si no existe
  const demoEmail = 'demo@mimandado.com';
  const [demoRows] = await db.query('SELECT id FROM users WHERE email = ?', [demoEmail]);
  if (demoRows.length === 0) {
    const demoHash = await bcrypt.hash('Demo1234!', 10);
    const [userRes] = await db.query(
      'INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)',
      ['Comprador Demo', demoEmail, demoHash, 'USER']
    );
    const demoUserId = userRes.insertId;

    const listClientId = crypto.randomUUID();
    const [listRes] = await db.query(
      'INSERT INTO shopping_lists (client_id, user_id, name, description) VALUES (?, ?, ?, ?)',
      [listClientId, demoUserId, 'Súper de la semana', 'Compras esenciales para la casa']
    );
    const listId = listRes.insertId;

    const sampleItems = [
      ['Aguacate Hass', 'Frutas y Verduras', 1, 'kg', 'Firmes para la semana', 68.0, 0],
      ['Jitomate Saladet', 'Frutas y Verduras', 1.5, 'kg', '', 34.0, 1],
      ['Tortillas de maíz', 'Panadería y Tortillería', 1, 'kg', 'Calientitas', 24.0, 0],
      ['Pechuga de pollo', 'Carnes y Pescados', 1, 'kg', 'Sin hueso', 125.0, 0],
      ['Leche entera 1L', 'Lácteos y Huevo', 2, 'L', '', 29.0, 1],
      ['Detergente líquido', 'Limpieza del Hogar', 1, 'L', 'Aroma fresco', 95.0, 0],
    ];

    for (const [name, catName, qty, unit, notes, price, bought] of sampleItems) {
      const catId = catMap.get(catName);
      if (!catId) continue;
      await db.query(
        `INSERT INTO list_items
          (client_id, list_id, category_id, name, quantity, unit, notes, estimated_price, is_purchased, purchased_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          crypto.randomUUID(),
          listId,
          catId,
          name,
          qty,
          unit,
          notes,
          price,
          bought,
          bought ? new Date() : null,
        ]
      );
    }
    console.log(`[seed] Usuario demo creado: ${demoEmail}`);
  }
}

export async function initDatabase({ retries = 15, delayMs = 2000 } = {}) {
  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      await ensureDatabaseExists();
      const db = getPool();
      await db.query('SELECT 1');
      await createTables(db);
      await seedInitialData(db);
      console.log(`[db] Conectado a MySQL (${env.db.host}:${env.db.port}/${env.db.name})`);
      return db;
    } catch (err) {
      console.warn(`[db] Intento ${attempt}/${retries} fallido: ${err.message}`);
      if (attempt === retries) throw err;
      await wait(delayMs);
    }
  }
}
