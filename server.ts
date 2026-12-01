import 'dotenv/config';
import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp, ensureSupabaseStorageBucket } from './server/app.ts';
import { getSupabaseConfig, isProductionRuntime } from './server/config.ts';

const ROOT_DIR = path.dirname(fileURLToPath(import.meta.url));

async function startServer() {
  const app = createApp();
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(ROOT_DIR, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  const configuredSupabase = getSupabaseConfig();
  if (configuredSupabase) {
    void ensureSupabaseStorageBucket(configuredSupabase);
  } else if (isProductionRuntime()) {
    console.warn(
      'WARNING: SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY is missing in production mode. API endpoints will return HTTP 503.'
    );
  }

  app.listen(port, '0.0.0.0', () => {
    console.log(`ӨНӨӨДӨР. server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server startup error:', err);
  process.exit(1);
});
