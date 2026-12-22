import { loadSpotEnv, rootDir } from '../server/loadEnv.mjs';
import { hasOpenRouterApiKey } from '../server/openrouterEnv.mjs';

loadSpotEnv();

if (hasOpenRouterApiKey()) {
  console.log('OK: OPENROUTER_API_KEY is set.');
  process.exit(0);
}

console.error(`Missing OPENROUTER_API_KEY in ${rootDir}/.env`);
console.error('1. cp .env.example .env');
console.error('2. Paste your key from https://openrouter.ai/keys');
console.error('3. npm run dev');
process.exit(1);
