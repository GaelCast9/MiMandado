import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import { getPool } from '../config/db.js';

export async function listUsers(req, res, next) {
  try {
    const db = getPool();
    const [rows] = await db.query(
      `SELECT u.id, u.name, u.email, u.role, CAST(u.active AS UNSIGNED) AS active,
              (SELECT COUNT(*) FROM shopping_lists l WHERE l.user_id = u.id) AS lists_count,
              u.created_at, u.updated_at
       FROM users u
       ORDER BY u.role ASC, u.created_at DESC`
    );

    res.json({
      ok: true,
      data: rows.map((u) => ({ ...u, active: Boolean(u.active) })),
    });
  } catch (err) {
    next(err);
  }
}

export async function createUser(req, res, next) {
  try {
    const { name, email, password, role, active } = req.body;
    const db = getPool();

    const [exists] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (exists.length > 0) {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe un usuario con ese correo electrónico.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, ?)',
      [name, email, passwordHash, role, active ? 1 : 0]
    );

    // Crea lista inicial para el usuario nuevo
    await db.query(
      'INSERT INTO shopping_lists (client_id, user_id, name, description) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), result.insertId, 'Mi Lista del Súper', 'Lista principal de compras']
    );

    const [rows] = await db.query(
      'SELECT id, name, email, role, active, created_at FROM users WHERE id = ?',
      [result.insertId]
    );

    res.status(201).json({
      ok: true,
      message: 'Usuario creado correctamente.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function updateUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de usuario inválido.' });
    }

    if (id === req.user.id) {
      if (req.body.active === false) {
        return res.status(400).json({
          ok: false,
          message: 'No puedes desactivar tu propia cuenta de SuperAdmin.',
        });
      }
      if (req.body.role && req.body.role !== 'SUPERADMIN') {
        return res.status(400).json({
          ok: false,
          message: 'No puedes quitarte a ti mismo el rol de SuperAdmin.',
        });
      }
    }

    const db = getPool();
    const [existing] = await db.query('SELECT id FROM users WHERE id = ?', [id]);
    if (existing.length === 0) {
      return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });
    }

    const fields = [];
    const values = [];

    if (req.body.name !== undefined) {
      fields.push('name = ?');
      values.push(req.body.name);
    }
    if (req.body.email !== undefined) {
      fields.push('email = ?');
      values.push(req.body.email);
    }
    if (req.body.role !== undefined) {
      fields.push('role = ?');
      values.push(req.body.role);
    }
    if (req.body.active !== undefined) {
      fields.push('active = ?');
      values.push(req.body.active ? 1 : 0);
    }
    if (req.body.password !== undefined) {
      const hash = await bcrypt.hash(req.body.password, 10);
      fields.push('password_hash = ?');
      values.push(hash);
    }

    values.push(id);
    await db.query(`UPDATE users SET ${fields.join(', ')} WHERE id = ?`, values);

    const [rows] = await db.query(
      'SELECT id, name, email, role, active, created_at, updated_at FROM users WHERE id = ?',
      [id]
    );

    res.json({
      ok: true,
      message: 'Usuario actualizado correctamente.',
      data: { ...rows[0], active: Boolean(rows[0].active) },
    });
  } catch (err) {
    next(err);
  }
}

export async function deleteUser(req, res, next) {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ ok: false, message: 'ID de usuario inválido.' });
    }

    if (id === req.user.id) {
      return res.status(400).json({
        ok: false,
        message: 'No puedes eliminar tu propia cuenta.',
      });
    }

    const db = getPool();
    const [result] = await db.query('DELETE FROM users WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });
    }

    res.json({
      ok: true,
      message: 'Usuario eliminado correctamente.',
    });
  } catch (err) {
    next(err);
  }
}
