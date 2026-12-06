import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import crypto from 'node:crypto';
import { getPool } from '../config/db.js';
import { env } from '../config/env.js';

function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    env.jwt.secret,
    { expiresIn: env.jwt.expiresIn }
  );
}

export async function register(req, res, next) {
  try {
    const { name, email, password } = req.body;
    const db = getPool();

    const [existing] = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [email]);
    if (existing.length > 0) {
      return res.status(409).json({
        ok: false,
        message: 'Ya existe una cuenta registrada con ese correo electrónico.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const [result] = await db.query(
      'INSERT INTO users (name, email, password_hash, role, active) VALUES (?, ?, ?, ?, 1)',
      [name, email, passwordHash, 'USER']
    );

    const user = {
      id: result.insertId,
      name,
      email,
      role: 'USER',
    };

    // Crea una lista inicial para que el usuario empiece de inmediato
    await db.query(
      'INSERT INTO shopping_lists (client_id, user_id, name, description) VALUES (?, ?, ?, ?)',
      [crypto.randomUUID(), user.id, 'Mi Lista del Súper', 'Lista principal de compras']
    );

    const token = signToken(user);
    res.status(201).json({
      ok: true,
      message: 'Cuenta creada correctamente.',
      data: { token, user },
    });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const db = getPool();

    const [rows] = await db.query(
      'SELECT id, name, email, password_hash, role, active FROM users WHERE email = ? LIMIT 1',
      [email]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        message: 'Correo o contraseña incorrectos.',
      });
    }

    const record = rows[0];
    if (!record.active) {
      return res.status(403).json({
        ok: false,
        message: 'Tu cuenta está desactivada. Contacta al administrador.',
      });
    }

    const valid = await bcrypt.compare(password, record.password_hash);
    if (!valid) {
      return res.status(401).json({
        ok: false,
        message: 'Correo o contraseña incorrectos.',
      });
    }

    const user = {
      id: record.id,
      name: record.name,
      email: record.email,
      role: record.role,
    };

    const token = signToken(user);
    res.json({
      ok: true,
      message: 'Inicio de sesión exitoso.',
      data: { token, user },
    });
  } catch (err) {
    next(err);
  }
}

export async function me(req, res) {
  res.json({
    ok: true,
    data: { user: req.user },
  });
}

export async function changePassword(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body;
    const db = getPool();

    const [rows] = await db.query('SELECT password_hash FROM users WHERE id = ? LIMIT 1', [
      req.user.id,
    ]);
    if (rows.length === 0) {
      return res.status(404).json({ ok: false, message: 'Usuario no encontrado.' });
    }

    const valid = await bcrypt.compare(currentPassword, rows[0].password_hash);
    if (!valid) {
      return res.status(400).json({
        ok: false,
        message: 'La contraseña actual no es correcta.',
      });
    }

    const newHash = await bcrypt.hash(newPassword, 10);
    await db.query('UPDATE users SET password_hash = ? WHERE id = ?', [newHash, req.user.id]);

    res.json({
      ok: true,
      message: 'Contraseña actualizada correctamente.',
    });
  } catch (err) {
    next(err);
  }
}
