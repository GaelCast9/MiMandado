import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';
import { getPool } from '../config/db.js';

export async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization || '';
    if (!authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        ok: false,
        message: 'Token de autenticación requerido.',
      });
    }

    const token = authHeader.slice(7).trim();
    if (!token) {
      return res.status(401).json({
        ok: false,
        message: 'Token de autenticación vacío.',
      });
    }

    let payload;
    try {
      payload = jwt.verify(token, env.jwt.secret);
    } catch {
      return res.status(401).json({
        ok: false,
        message: 'Sesión inválida o expirada. Inicia sesión nuevamente.',
      });
    }

    const db = getPool();
    const [rows] = await db.query(
      'SELECT id, name, email, role, active FROM users WHERE id = ? LIMIT 1',
      [payload.sub]
    );

    if (rows.length === 0) {
      return res.status(401).json({
        ok: false,
        message: 'Usuario no encontrado.',
      });
    }

    const user = rows[0];
    if (!user.active) {
      return res.status(403).json({
        ok: false,
        message: 'Tu cuenta está desactivada. Contacta al administrador.',
      });
    }

    req.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    };
    next();
  } catch (err) {
    next(err);
  }
}
