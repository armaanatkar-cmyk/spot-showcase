import { loadSpotEnv, rootDir } from '../server/loadEnv.mjs';
import { getAiProvider } from '../server/aiProvider.mjs';

loadSpotEnv();

const provider = getAiProvider();
if (provider) {
  console.log(`OK: AI key found (${provider.name}).`);
  process.exit(0);
}

console.error(`Missing AI key in ${rootDir}/.env`);
console.error('1. cp .env.example .env');
console.error('2. Set AI_GATEWAY_API_KEY (Vercel) or OPENROUTER_API_KEY');
console.error('3. npm run dev');
process.exit(1);
