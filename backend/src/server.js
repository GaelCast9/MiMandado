import { env } from './config/env.js';
import { initDatabase } from './config/db.js';
import { createApp } from './app.js';

async function bootstrap() {
  try {
    await initDatabase();
    const app = createApp();
    app.listen(env.port, '0.0.0.0', () => {
      console.log(`[server] MiMandado API escuchando en puerto ${env.port} (${env.nodeEnv})`);
    });
  } catch (err) {
    console.error('[fatal] No se pudo iniciar MiMandado API:', err);
    process.exit(1);
  }
}

bootstrap();
