import { getPool } from '../config/db.js';

export async function listCatalogProducts(req, res, next) {
  try {
    const db = getPool();
    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === 'SUPERADMIN';
    const search = (req.query.search || '').trim();
    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : null;

    const conditions = [];
    const params = [];

    if (!includeInactive) {
      conditions.push('p.active = 1 AND c.active = 1');
    }
    if (search) {
      conditions.push('p.name LIKE ?');
      params.push(`%${search}%`);
    }
    if (categoryId && Number.isInteger(categoryId)) {
      conditions.push('p.category_id = ?');
      params.push(categoryId);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
    const [rows] = await db.query(
      `SELECT p.id, p.name, p.category_id, p.default_unit, p.estimated_price,
              CAST(p.active AS UNSIGNED) AS active,
              c.name AS category_name, c.icon AS category_icon, c.color AS category_color,
              c.aisle_order AS category_order,
              p.created_at, p.updated_at
       FROM catalog_products p
       INNER JOIN categories c ON c.id = p.category_id
       ${whereClause}
       ORDER BY c.aisle_order ASC, p.name ASC`,
      params
    );

    const data = rows.map((r) => ({ ...r, active: Boolean(r.active) }));
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createCatalogProduct(req, res, next) {
  try {
    const { name, category_id, default_unit, estimated_price, active } = req.body;
    const db = getPool();

    const [cat] = await db.query('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (cat.length === 0) {
      return res.status(400).json({ ok: false, message: 'La categoría seleccionada no existe.' });
    }

    const [result] = await db.query(
      `INSERT INTO catalog_products (name, category_id, default_unit, estimated_price, active)
       VALUES (?, ?, ?, ?, ?)`,
      [name, category_id, default_unit, estimated_price, active ? 1 : 0]
    );

    const [rows] = await db.query(
      `SELECT p.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM catalog_products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      ok: true,
      message: 'Producto agregado al catálogo.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCatalogProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query('SELECT id FROM catalog_products WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Producto de catálogo no encontrado.' });
    }

    if (req.body.category_id !== undefined) {
      const [cat] = await db.query('SELECT id FROM categories WHERE id = ?', [req.body.category_id]);
      if (cat.length === 0) {
        return res.status(400).json({ ok: false, message: 'La categoría seleccionada no existe.' });
      }
    }

    const fields = [];
    const values = [];
    const allowed = ['name', 'category_id', 'default_unit', 'estimated_price', 'active'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(key === 'active' ? (req.body[key] ? 1 : 0) : req.body[key]);
      }
    }

    values.push(id);
    await db.query(`UPDATE catalog_products SET ${fields.join(', ')} WHERE id = ?`, values);

    const [rows] = await db.query(
      `SELECT p.*, c.name AS category_name, c.icon AS category_icon, c.color AS category_color
       FROM catalog_products p
       INNER JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`,
      [id]
    );

    res.json({
      ok: true,
      message: 'Producto actualizado correctamente.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteCatalogProduct(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido.' });
    }

    const db = getPool();
    const [result] = await db.query('DELETE FROM catalog_products WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Producto de catálogo no encontrado.' });
    }

    res.json({
      ok: true,
      message: 'Producto eliminado del catálogo.',
    });
  } catch (err) {
    next(err);
  }
}
