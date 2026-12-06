import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Carga .env de la raiz del monorepo o de backend/ en desarrollo local
dotenv.config({ path: path.resolve(__dirname, '../../.env') });
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const pick = (...keys) => {
  for (const key of keys) {
    if (process.env[key] !== undefined && process.env[key] !== '') {
      return process.env[key];
    }
  }
  return undefined;
};

export const env = {
  nodeEnv: pick('NODE_ENV') || 'development',
  port: Number(pick('DC_SERVER_PORT', 'ENV_SERVER_PORT', 'PORT') || 3000),
  db: {
    host: pick('DC_DB_HOST', 'ENV_DB_HOST', 'DB_HOST') || '127.0.0.1',
    port: Number(pick('DC_DB_PORT', 'ENV_DB_PORT', 'DB_PORT') || 3306),
    name: pick('DC_DB_NAME', 'ENV_DB_NAME', 'DB_NAME') || 'mimandado_dev',
    user: pick('DC_DB_USER', 'ENV_DB_USER', 'DB_USER') || 'root',
    password: pick('DC_DB_PASS', 'ENV_DB_PASS', 'DB_PASS') ?? '',
  },
  jwt: {
    secret: pick('DC_JWT_SECRET', 'ENV_JWT_SECRET', 'JWT_SECRET') || 'mimandado_dev_jwt_secret_change_me',
    expiresIn: pick('DC_JWT_EXPIRES_IN', 'ENV_JWT_EXPIRES_IN', 'JWT_EXPIRES_IN') || '7d',
  },
  corsOrigin: pick('DC_CORS_ORIGIN', 'ENV_CORS_ORIGIN', 'CORS_ORIGIN') || '*',
  seed: {
    adminEmail: pick('DC_SUPERADMIN_EMAIL', 'ENV_SUPERADMIN_EMAIL') || 'admin@mimandado.com',
    adminPass: pick('DC_SUPERADMIN_PASS', 'ENV_SUPERADMIN_PASS') || 'Admin1234!',
    adminName: pick('DC_SUPERADMIN_NAME', 'ENV_SUPERADMIN_NAME') || 'Administrador General',
  },
};
