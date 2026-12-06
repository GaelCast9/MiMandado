import { getPool } from '../config/db.js';

export async function listCategories(req, res, next) {
  try {
    const db = getPool();
    const includeInactive =
      req.query.includeInactive === 'true' && req.user?.role === 'SUPERADMIN';

    const where = includeInactive ? '' : 'WHERE c.active = 1';
    const [rows] = await db.query(
      `SELECT c.id, c.name, c.icon, c.color, c.aisle_order,
              CAST(c.active AS UNSIGNED) AS active,
              (SELECT COUNT(*) FROM catalog_products p WHERE p.category_id = c.id) AS products_count,
              c.created_at, c.updated_at
       FROM categories c
       ${where}
       ORDER BY c.aisle_order ASC, c.name ASC`
    );

    const data = rows.map((r) => ({ ...r, active: Boolean(r.active) }));
    res.json({ ok: true, data });
  } catch (err) {
    next(err);
  }
}

export async function createCategory(req, res, next) {
  try {
    const { name, icon, color, aisle_order, active } = req.body;
    const db = getPool();

    const [result] = await db.query(
      'INSERT INTO categories (name, icon, color, aisle_order, active) VALUES (?, ?, ?, ?, ?)',
      [name, icon, color, aisle_order, active ? 1 : 0]
    );

    const [rows] = await db.query('SELECT * FROM categories WHERE id = ?', [result.insertId]);
    res.status(201).json({
      ok: true,
      message: 'Categoría creada correctamente.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de categoría inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query('SELECT * FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Categoría no encontrada.' });
    }

    const fields = [];
    const values = [];
    const allowed = ['name', 'icon', 'color', 'aisle_order', 'active'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(key === 'active' ? (req.body[key] ? 1 : 0) : req.body[key]);
      }
    }

    values.push(id);
    await db.query(`UPDATE categories SET ${fields.join(', ')} WHERE id = ?`, values);

    const [rows] = await db.query('SELECT * FROM categories WHERE id = ?', [id]);
    res.json({
      ok: true,
      message: 'Categoría actualizada correctamente.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteCategory(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de categoría inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query('SELECT id FROM categories WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Categoría no encontrada.' });
    }

    await db.query('DELETE FROM categories WHERE id = ?', [id]);
    res.json({
      ok: true,
      message: 'Categoría eliminada correctamente.',
    });
  } catch (err) {
    next(err);
  }
}
