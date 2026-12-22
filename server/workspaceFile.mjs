import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const workspaceFile = path.join(path.resolve(__dirname, '..'), '.spot-data', 'workspace-store.json');

export function getWorkspaceFilePath() {
  return workspaceFile;
}

export async function readWorkspaceFile() {
  try {
    const content = await fs.readFile(workspaceFile, 'utf8');
    return JSON.parse(content);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT') {
      return null;
    }
    throw error;
  }
}

export async function writeWorkspaceFile(store) {
  await fs.mkdir(path.dirname(workspaceFile), { recursive: true });
  await fs.writeFile(workspaceFile, JSON.stringify(store, null, 2), 'utf8');
}
