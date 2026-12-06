import crypto from 'node:crypto';
import { getPool } from '../config/db.js';

async function fetchUserSnapshot(db, userId) {
  const [lists] = await db.query(
    `SELECT id, client_id, user_id, name, description,
            CAST(is_archived AS UNSIGNED) AS is_archived,
            created_at, updated_at
     FROM shopping_lists
     WHERE user_id = ?
     ORDER BY is_archived ASC, created_at ASC`,
    [userId]
  );

  // Asegura que cada lista tenga un client_id estable para sync offline
  for (const list of lists) {
    if (!list.client_id) {
      const generated = crypto.randomUUID();
      await db.query('UPDATE shopping_lists SET client_id = ? WHERE id = ?', [generated, list.id]);
      list.client_id = generated;
    }
    list.is_archived = Boolean(list.is_archived);
  }

  const listIds = lists.map((l) => l.id);
  let items = [];
  if (listIds.length > 0) {
    const [itemRows] = await db.query(
      `SELECT i.id, i.client_id, i.list_id, l.client_id AS list_client_id,
              i.category_id, i.catalog_product_id, i.name, i.quantity, i.unit,
              i.notes, i.estimated_price,
              CAST(i.is_purchased AS UNSIGNED) AS is_purchased,
              i.purchased_at, i.created_at, i.updated_at
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.list_id IN (?)
       ORDER BY i.is_purchased ASC, i.created_at DESC`,
      [listIds]
    );

    items = itemRows.map((item) => ({
      ...item,
      is_purchased: Boolean(item.is_purchased),
    }));
  }

  const [categories] = await db.query(
    `SELECT id, name, icon, color, aisle_order, CAST(active AS UNSIGNED) AS active
     FROM categories
     WHERE active = 1
     ORDER BY aisle_order ASC, name ASC`
  );

  const [catalog] = await db.query(
    `SELECT p.id, p.name, p.category_id, p.default_unit, p.estimated_price,
            c.name AS category_name, c.icon AS category_icon, c.color AS category_color
     FROM catalog_products p
     INNER JOIN categories c ON c.id = p.category_id
     WHERE p.active = 1 AND c.active = 1
     ORDER BY c.aisle_order ASC, p.name ASC`
  );

  return {
    lists,
    items,
    categories: categories.map((c) => ({ ...c, active: Boolean(c.active) })),
    catalog,
    syncedAt: new Date().toISOString(),
  };
}

export async function getBootstrapSnapshot(req, res, next) {
  try {
    const db = getPool();
    const snapshot = await fetchUserSnapshot(db, req.user.id);
    res.json({ ok: true, data: snapshot });
  } catch (err) {
    next(err);
  }
}

export async function listShoppingLists(req, res, next) {
  try {
    const db = getPool();
    const [rows] = await db.query(
      `SELECT l.id, l.client_id, l.name, l.description,
              CAST(l.is_archived AS UNSIGNED) AS is_archived,
              COUNT(i.id) AS total_items,
              SUM(CASE WHEN i.is_purchased = 1 THEN 1 ELSE 0 END) AS purchased_items,
              l.created_at, l.updated_at
       FROM shopping_lists l
       LEFT JOIN list_items i ON i.list_id = l.id
       WHERE l.user_id = ?
       GROUP BY l.id
       ORDER BY l.is_archived ASC, l.created_at ASC`,
      [req.user.id]
    );

    res.json({
      ok: true,
      data: rows.map((r) => ({
        ...r,
        is_archived: Boolean(r.is_archived),
        total_items: Number(r.total_items || 0),
        purchased_items: Number(r.purchased_items || 0),
      })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createShoppingList(req, res, next) {
  try {
    const { name, description } = req.body;
    const clientId = req.body.client_id || crypto.randomUUID();
    const db = getPool();

    const [result] = await db.query(
      'INSERT INTO shopping_lists (client_id, user_id, name, description) VALUES (?, ?, ?, ?)',
      [clientId, req.user.id, name, description || '']
    );

    const [rows] = await db.query('SELECT * FROM shopping_lists WHERE id = ?', [result.insertId]);
    res.status(201).json({
      ok: true,
      message: 'Lista creada correctamente.',
      data: { ...rows[0], is_archived: Boolean(rows[0].is_archived) },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateShoppingList(req, res, next) {
  try {
    const listId = Number(req.params.listId);
    if (!Number.isInteger(listId) || listId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de lista inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query(
      'SELECT id FROM shopping_lists WHERE id = ? AND user_id = ?',
      [listId, req.user.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Lista no encontrada.' });
    }

    const fields = [];
    const values = [];
    if (req.body.name !== undefined) {
      fields.push('name = ?');
      values.push(req.body.name);
    }
    if (req.body.description !== undefined) {
      fields.push('description = ?');
      values.push(req.body.description);
    }
    if (req.body.is_archived !== undefined) {
      fields.push('is_archived = ?');
      values.push(req.body.is_archived ? 1 : 0);
    }

    values.push(listId);
    await db.query(`UPDATE shopping_lists SET ${fields.join(', ')} WHERE id = ?`, values);

    const [rows] = await db.query('SELECT * FROM shopping_lists WHERE id = ?', [listId]);
    res.json({
      ok: true,
      message: 'Lista actualizada.',
      data: { ...rows[0], is_archived: Boolean(rows[0].is_archived) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteShoppingList(req, res, next) {
  try {
    const listId = Number(req.params.listId);
    if (!Number.isInteger(listId) || listId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de lista inválido.' });
    }

    const db = getPool();
    const [result] = await db.query(
      'DELETE FROM shopping_lists WHERE id = ? AND user_id = ?',
      [listId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Lista no encontrada.' });
    }

    res.json({ ok: true, message: 'Lista eliminada correctamente.' });
  } catch (err) {
    next(err);
  }
}

export async function getListItems(req, res, next) {
  try {
    const listId = Number(req.params.listId);
    if (!Number.isInteger(listId) || listId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de lista inválido.' });
    }

    const db = getPool();
    const [listRows] = await db.query(
      'SELECT id, client_id FROM shopping_lists WHERE id = ? AND user_id = ?',
      [listId, req.user.id]
    );
    if (listRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Lista no encontrada.' });
    }

    const [rows] = await db.query(
      `SELECT i.*, l.client_id AS list_client_id,
              c.name AS category_name, c.icon AS category_icon, c.color AS category_color, c.aisle_order
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       INNER JOIN categories c ON c.id = i.category_id
       WHERE i.list_id = ?
       ORDER BY c.aisle_order ASC, i.is_purchased ASC, i.created_at DESC`,
      [listId]
    );

    res.json({
      ok: true,
      data: rows.map((r) => ({ ...r, is_purchased: Boolean(r.is_purchased) })),
    });
  } catch (err) {
    next(err);
  }
}

export async function addListItem(req, res, next) {
  try {
    const listId = Number(req.params.listId);
    if (!Number.isInteger(listId) || listId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de lista inválido.' });
    }

    const db = getPool();
    const [listRows] = await db.query(
      'SELECT id, client_id FROM shopping_lists WHERE id = ? AND user_id = ?',
      [listId, req.user.id]
    );
    if (listRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Lista no encontrada.' });
    }

    const {
      category_id,
      catalog_product_id,
      name,
      quantity,
      unit,
      notes,
      estimated_price,
      is_purchased,
    } = req.body;
    const clientId = req.body.client_id || crypto.randomUUID();

    const [catRows] = await db.query('SELECT id FROM categories WHERE id = ?', [category_id]);
    if (catRows.length === 0) {
      return res.status(400).json({ ok: false, message: 'La categoría no existe.' });
    }

    const [result] = await db.query(
      `INSERT INTO list_items
        (client_id, list_id, category_id, catalog_product_id, name, quantity, unit, notes, estimated_price, is_purchased, purchased_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        clientId,
        listId,
        category_id,
        catalog_product_id ?? null,
        name,
        quantity,
        unit,
        notes || '',
        estimated_price ?? null,
        is_purchased ? 1 : 0,
        is_purchased ? new Date() : null,
      ]
    );

    const [rows] = await db.query(
      `SELECT i.*, l.client_id AS list_client_id
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ?`,
      [result.insertId]
    );

    res.status(201).json({
      ok: true,
      message: 'Producto agregado a la lista.',
      data: { ...rows[0], is_purchased: Boolean(rows[0].is_purchased) },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateListItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query(
      `SELECT i.id
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ? AND l.user_id = ?`,
      [itemId, req.user.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Producto no encontrado en tus listas.' });
    }

    const fields = [];
    const values = [];
    const allowed = ['category_id', 'name', 'quantity', 'unit', 'notes', 'estimated_price'];
    for (const key of allowed) {
      if (req.body[key] !== undefined) {
        fields.push(`${key} = ?`);
        values.push(req.body[key]);
      }
    }

    if (req.body.is_purchased !== undefined) {
      fields.push('is_purchased = ?', 'purchased_at = ?');
      values.push(req.body.is_purchased ? 1 : 0, req.body.is_purchased ? new Date() : null);
    }

    values.push(itemId);
    await db.query(`UPDATE list_items SET ${fields.join(', ')} WHERE id = ?`, values);

    const [rows] = await db.query(
      `SELECT i.*, l.client_id AS list_client_id
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ?`,
      [itemId]
    );

    res.json({
      ok: true,
      message: 'Producto actualizado.',
      data: { ...rows[0], is_purchased: Boolean(rows[0].is_purchased) },
    });
  } catch (err) {
    next(err);
  }
}

export async function toggleListItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido.' });
    }

    const db = getPool();
    const [existing] = await db.query(
      `SELECT i.id, i.is_purchased
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ? AND l.user_id = ?`,
      [itemId, req.user.id]
    );
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Producto no encontrado.' });
    }

    const nextState = existing[0].is_purchased ? 0 : 1;
    await db.query('UPDATE list_items SET is_purchased = ?, purchased_at = ? WHERE id = ?', [
      nextState,
      nextState ? new Date() : null,
      itemId,
    ]);

    const [rows] = await db.query(
      `SELECT i.*, l.client_id AS list_client_id
       FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ?`,
      [itemId]
    );

    res.json({
      ok: true,
      data: { ...rows[0], is_purchased: Boolean(rows[0].is_purchased) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteListItem(req, res, next) {
  try {
    const itemId = Number(req.params.itemId);
    if (!Number.isInteger(itemId) || itemId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de producto inválido.' });
    }

    const db = getPool();
    const [result] = await db.query(
      `DELETE i FROM list_items i
       INNER JOIN shopping_lists l ON l.id = i.list_id
       WHERE i.id = ? AND l.user_id = ?`,
      [itemId, req.user.id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Producto no encontrado.' });
    }

    res.json({ ok: true, message: 'Producto eliminado de la lista.' });
  } catch (err) {
    next(err);
  }
}

export async function clearPurchasedItems(req, res, next) {
  try {
    const listId = Number(req.params.listId);
    if (!Number.isInteger(listId) || listId <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de lista inválido.' });
    }

    const db = getPool();
    const [listRows] = await db.query(
      'SELECT id FROM shopping_lists WHERE id = ? AND user_id = ?',
      [listId, req.user.id]
    );
    if (listRows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Lista no encontrada.' });
    }

    const [result] = await db.query(
      'DELETE FROM list_items WHERE list_id = ? AND is_purchased = 1',
      [listId]
    );

    res.json({
      ok: true,
      message: `${result.affectedRows} productos comprados eliminados.`,
      data: { removed: result.affectedRows },
    });
  } catch (err) {
    next(err);
  }
}

/**
 * Sincronizacion por lotes para la cola offline de la PWA.
 * Procesa cada operacion de forma idempotente por client_id y devuelve el snapshot actualizado.
 */
export async function syncBatch(req, res, next) {
  const db = getPool();
  const conn = await db.getConnection();
  try {
    const { operations } = req.body;
    const userId = req.user.id;
    let applied = 0;

    await conn.beginTransaction();

    // Obtiene una categoria de respaldo en caso de que una categoria haya sido borrada mientras estuvo offline
    const [fallbackCats] = await conn.query(
      'SELECT id FROM categories ORDER BY active DESC, aisle_order ASC LIMIT 1'
    );
    const fallbackCategoryId = fallbackCats[0]?.id || null;

    for (const op of operations) {
      if (op.type === 'UPSERT_LIST') {
        const [existing] = await conn.query(
          'SELECT id, user_id FROM shopping_lists WHERE client_id = ? LIMIT 1',
          [op.client_id]
        );
        if (existing.length > 0) {
          if (existing[0].user_id === userId) {
            await conn.query(
              'UPDATE shopping_lists SET name = ?, description = ?, is_archived = ? WHERE id = ?',
              [
                op.payload.name,
                op.payload.description || '',
                op.payload.is_archived ? 1 : 0,
                existing[0].id,
              ]
            );
            applied++;
          }
        } else {
          await conn.query(
            'INSERT INTO shopping_lists (client_id, user_id, name, description, is_archived) VALUES (?, ?, ?, ?, ?)',
            [
              op.client_id,
              userId,
              op.payload.name,
              op.payload.description || '',
              op.payload.is_archived ? 1 : 0,
            ]
          );
          applied++;
        }
      } else if (op.type === 'DELETE_LIST') {
        const [delRes] = await conn.query(
          'DELETE FROM shopping_lists WHERE client_id = ? AND user_id = ?',
          [op.client_id, userId]
        );
        if (delRes.affectedRows > 0) applied++;
      } else if (op.type === 'UPSERT_ITEM') {
        const [listRows] = await conn.query(
          'SELECT id FROM shopping_lists WHERE client_id = ? AND user_id = ? LIMIT 1',
          [op.list_client_id, userId]
        );
        if (listRows.length === 0) continue;
        const listId = listRows[0].id;

        // Valida categoria o usa respaldo
        let categoryId = op.payload.category_id;
        const [catCheck] = await conn.query('SELECT id FROM categories WHERE id = ? LIMIT 1', [
          categoryId,
        ]);
        if (catCheck.length === 0) {
          if (!fallbackCategoryId) continue;
          categoryId = fallbackCategoryId;
        }

        // Valida catalog_product_id opcional
        let catalogId = op.payload.catalog_product_id ?? null;
        if (catalogId !== null) {
          const [prodCheck] = await conn.query(
            'SELECT id FROM catalog_products WHERE id = ? LIMIT 1',
            [catalogId]
          );
          if (prodCheck.length === 0) catalogId = null;
        }

        const [existingItem] = await conn.query(
          `SELECT i.id, l.user_id
           FROM list_items i
           INNER JOIN shopping_lists l ON l.id = i.list_id
           WHERE i.client_id = ? LIMIT 1`,
          [op.client_id]
        );

        if (existingItem.length > 0) {
          if (existingItem[0].user_id === userId) {
            await conn.query(
              `UPDATE list_items
               SET list_id = ?, category_id = ?, name = ?, quantity = ?, unit = ?,
                   notes = ?, estimated_price = ?, is_purchased = ?, purchased_at = ?
               WHERE id = ?`,
              [
                listId,
                categoryId,
                op.payload.name,
                op.payload.quantity,
                op.payload.unit,
                op.payload.notes || '',
                op.payload.estimated_price ?? null,
                op.payload.is_purchased ? 1 : 0,
                op.payload.is_purchased ? new Date() : null,
                existingItem[0].id,
              ]
            );
            applied++;
          }
        } else {
          await conn.query(
            `INSERT INTO list_items
              (client_id, list_id, category_id, catalog_product_id, name, quantity, unit, notes, estimated_price, is_purchased, purchased_at)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
              op.client_id,
              listId,
              categoryId,
              catalogId,
              op.payload.name,
              op.payload.quantity,
              op.payload.unit,
              op.payload.notes || '',
              op.payload.estimated_price ?? null,
              op.payload.is_purchased ? 1 : 0,
              op.payload.is_purchased ? new Date() : null,
            ]
          );
          applied++;
        }
      } else if (op.type === 'DELETE_ITEM') {
        const [delRes] = await conn.query(
          `DELETE i FROM list_items i
           INNER JOIN shopping_lists l ON l.id = i.list_id
           WHERE i.client_id = ? AND l.user_id = ?`,
          [op.client_id, userId]
        );
        if (delRes.affectedRows > 0) applied++;
      } else if (op.type === 'CLEAR_PURCHASED') {
        const [listRows] = await conn.query(
          'SELECT id FROM shopping_lists WHERE client_id = ? AND user_id = ? LIMIT 1',
          [op.list_client_id, userId]
        );
        if (listRows.length > 0) {
          await conn.query('DELETE FROM list_items WHERE list_id = ? AND is_purchased = 1', [
            listRows[0].id,
          ]);
          applied++;
        }
      }
    }

    await conn.commit();
    const snapshot = await fetchUserSnapshot(db, userId);

    res.json({
      ok: true,
      message: `Sincronización completada (${applied} operaciones aplicadas).`,
      data: {
        applied,
        ...snapshot,
      },
    });
  } catch (err) {
    await conn.rollback();
    next(err);
  } finally {
    conn.release();
  }
}
