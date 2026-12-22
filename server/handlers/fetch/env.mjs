/**
 * Resolve env from Cloudflare context.env or Node process.env.
 */
export function resolveEnv(contextEnv = {}) {
  const fromProcess = typeof process !== 'undefined' ? process.env : {};
  const rawKey = contextEnv.OPENROUTER_API_KEY ?? fromProcess.OPENROUTER_API_KEY ?? '';
  return {
    OPENROUTER_API_KEY: typeof rawKey === 'string' ? rawKey.trim() : '',
    OPENROUTER_SITE_URL:
      contextEnv.OPENROUTER_SITE_URL ??
      fromProcess.OPENROUTER_SITE_URL ??
      (fromProcess.VERCEL_URL ? `https://${fromProcess.VERCEL_URL}` : '') ??
      'http://localhost:8787',
    OPENROUTER_SITE_TITLE:
      contextEnv.OPENROUTER_SITE_TITLE ?? fromProcess.OPENROUTER_SITE_TITLE ?? 'Spot',
    SPOT_PUBLIC_URL:
      contextEnv.SPOT_PUBLIC_URL ?? fromProcess.SPOT_PUBLIC_URL ?? '',
    SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY:
      (contextEnv.SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY ??
        fromProcess.SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY ??
        'false') === 'true',
    runtime: contextEnv.CF_PAGES === '1' || contextEnv.CLOUDFLARE === '1'
      ? 'cloudflare'
      : fromProcess.VERCEL
        ? 'vercel'
        : 'node',
  };
}
