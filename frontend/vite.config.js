import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

function collectFiles(dir, baseDir = dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(fullPath, baseDir));
    } else {
      const rel = path.relative(baseDir, fullPath).replace(/\\/g, '/');
      if (rel !== 'sw.js' && rel !== 'precache-manifest.json') {
        results.push(`./${rel}`);
      }
    }
  }
  return results;
}

function precacheManifestPlugin() {
  let outDir = 'dist';
  return {
    name: 'mimandado-precache-manifest',
    configResolved(config) {
      outDir = path.resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      if (!fs.existsSync(outDir)) return;
      const files = ['./', ...collectFiles(outDir)];
      const version = crypto
        .createHash('sha1')
        .update(files.join('|') + Date.now())
        .digest('hex')
        .slice(0, 10);

      const manifest = {
        version,
        generatedAt: new Date().toISOString(),
        files: Array.from(new Set(files)),
      };

      fs.writeFileSync(
        path.join(outDir, 'precache-manifest.json'),
        JSON.stringify(manifest, null, 2),
        'utf-8'
      );

      // Inyecta el hash unico del build dentro de dist/sw.js para que iOS/Chrome
      // detecten siempre una nueva version del Service Worker automaticamente.
      const swPath = path.join(outDir, 'sw.js');
      if (fs.existsSync(swPath)) {
        const swContent = fs.readFileSync(swPath, 'utf-8');
        fs.writeFileSync(swPath, swContent.replace(/__SW_BUILD_VERSION__/g, version), 'utf-8');
      }
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  let basePath = env.VITE_BASE_PATH || process.env.VITE_BASE_PATH || '/';
  if (!basePath.startsWith('/')) basePath = `/${basePath}`;
  if (!basePath.endsWith('/')) basePath = `${basePath}/`;

  return {
    base: basePath,
    plugins: [react(), precacheManifestPlugin()],
    server: {
      port: 5173,
      proxy: {
        '/api': {
          target: 'http://localhost:3000',
          changeOrigin: true,
        },
      },
    },
  };
});
