import { loadSpotEnv, rootDir } from './loadEnv.mjs';
import { hasOpenRouterApiKey } from './openrouterEnv.mjs';

loadSpotEnv();

import express from 'express';
import { registerOpenClawRoutes } from './openclaw.mjs';
import { handleCrawl } from './handlers/crawl.mjs';
import { handleOpenRouter } from './handlers/openrouter.mjs';
import { handleWorkspace } from './handlers/workspace.mjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const app = express();
const port = Number(process.env.PORT || 8787);
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// rootDir from loadEnv.mjs
const distDir = path.join(rootDir, 'dist');
const dataDir = path.join(rootDir, '.spot-data');
const workspaceFile = path.join(dataDir, 'workspace-store.json');

app.use(express.json({ limit: '12mb' }));

registerOpenClawRoutes(app);

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    hasApiKey: hasOpenRouterApiKey(),
  });
});

app.get('/api/workspace', (req, res) => handleWorkspace(req, res));
app.post('/api/workspace', (req, res) => handleWorkspace(req, res));
app.delete('/api/workspace', (req, res) => handleWorkspace(req, res));

app.post('/api/crawl', (req, res) => handleCrawl(req, res));

app.post('/api/openrouter', (req, res) => handleOpenRouter(req, res));

app.use(express.static(distDir));

app.get('/{*splat}', (req, res, next) => {
  if (req.path.startsWith('/api/')) {
    next();
    return;
  }

  res.sendFile(path.join(distDir, 'index.html'), (error) => {
    if (error) {
      next();
    }
  });
});

const server = app.listen(port, () => {
  console.log(`Spot server listening on http://localhost:${port}`);
  console.log(`Spot workspace persistence: ${workspaceFile}`);
  if (!hasOpenRouterApiKey()) {
    console.warn(
      'OPENROUTER_API_KEY is not set — brand analysis and pipeline steps will fail until you add it to .env (see .env.example).',
    );
  }
});

server.on('error', (error) => {
  console.error('Spot server failed to start.', error);
  process.exit(1);
});

// Keep the dev server alive reliably in local terminal sessions.
process.stdin.resume();

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => {
    server.close(() => {
      process.exit(0);
    });
  });
}
