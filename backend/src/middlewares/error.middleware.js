import { env } from '../config/env.js';

export function notFoundHandler(req, res) {
  res.status(404).json({
    ok: false,
    message: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err?.code === 'ER_DUP_ENTRY') {
    return res.status(409).json({
      ok: false,
      message: 'Ya existe un registro con los mismos datos únicos.',
    });
  }

  if (err?.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({
      ok: false,
      message: 'No se puede eliminar porque está en uso por otros registros. Puedes desactivarlo en su lugar.',
    });
  }

  const status = err.status || 500;
  if (status >= 500) {
    console.error('[error]', err);
  }

  res.status(status).json({
    ok: false,
    message: status >= 500 && env.nodeEnv === 'production'
      ? 'Error interno del servidor.'
      : err.message || 'Ocurrió un error inesperado.',
  });
}
