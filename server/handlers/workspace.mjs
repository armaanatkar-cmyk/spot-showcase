import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const dataDir = path.join(path.resolve(__dirname, '../..'), '.spot-data');
const workspaceFile = path.join(dataDir, 'workspace-store.json');

const EMPTY_STORE = {
  version: 3,
  activeProjectId: '',
  projects: [],
};

function isMissingFile(error) {
  return error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT';
}

function isVercelRuntime() {
  return Boolean(process.env.VERCEL);
}

/**
 * Workspace API — file-backed locally; no-op read/write on Vercel (client uses localStorage).
 */
export async function handleWorkspace(req, res) {
  if (isVercelRuntime()) {
    if (req.method === 'GET') {
      res.json(EMPTY_STORE);
      return;
    }
    if (req.method === 'POST') {
      res.json({ ok: true, savedTo: 'localStorage' });
      return;
    }
    if (req.method === 'DELETE') {
      res.json({ ok: true });
      return;
    }
    res.status(405).json({ error: { message: 'Method not allowed' } });
    return;
  }

  if (req.method === 'GET') {
    try {
      const content = await fs.readFile(workspaceFile, 'utf8');
      res.json(JSON.parse(content));
    } catch (error) {
      if (isMissingFile(error)) {
        res.json(EMPTY_STORE);
        return;
      }
      res.status(500).json({
        error: { message: 'Could not load the saved Spot workspace file.' },
      });
    }
    return;
  }

  if (req.method === 'POST') {
    try {
      await fs.mkdir(dataDir, { recursive: true });
      await fs.writeFile(workspaceFile, JSON.stringify(req.body, null, 2), 'utf8');
      res.json({ ok: true, savedTo: workspaceFile });
    } catch {
      res.status(500).json({
        error: { message: 'Could not save the Spot workspace file.' },
      });
    }
    return;
  }

  if (req.method === 'DELETE') {
    try {
      await fs.rm(workspaceFile, { force: true });
      res.json({ ok: true });
    } catch {
      res.status(500).json({
        error: { message: 'Could not clear the Spot workspace file.' },
      });
    }
    return;
  }

  res.status(405).json({ error: { message: 'Method not allowed' } });
}
