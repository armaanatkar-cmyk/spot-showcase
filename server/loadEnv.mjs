import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const serverDir = path.dirname(fileURLToPath(import.meta.url));
export const rootDir = path.resolve(serverDir, '..');

/** Load repo-root env files regardless of process cwd. */
export function loadSpotEnv() {
  const files = ['.env.local', '.env', '.dev.vars'];
  for (const file of files) {
    dotenv.config({ path: path.join(rootDir, file), override: false });
  }
}
