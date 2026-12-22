import { resolveEnv } from '../../server/handlers/fetch/env.mjs';
import { jsonResponse } from '../../server/handlers/fetch/http.mjs';

export function onRequestGet(context) {
  const env = resolveEnv(context.env);
  return jsonResponse({
    ok: true,
    hasApiKey: Boolean(env.OPENROUTER_API_KEY),
    runtime: 'cloudflare',
  });
}
