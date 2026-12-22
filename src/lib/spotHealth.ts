export type SpotHealth = {
  ok: boolean;
  hasApiKey: boolean;
  reachable: boolean;
};

export async function fetchSpotHealth(): Promise<SpotHealth> {
  try {
    const response = await fetch('/api/health');
    if (!response.ok) {
      return { ok: false, hasApiKey: false, reachable: true };
    }
    const payload = (await response.json()) as { ok?: boolean; hasApiKey?: boolean };
    return {
      ok: Boolean(payload.ok),
      hasApiKey: Boolean(payload.hasApiKey),
      reachable: true,
    };
  } catch {
    return { ok: false, hasApiKey: false, reachable: false };
  }
}

export function describeApiSetupIssue(health: SpotHealth | null): string | null {
  if (!health) return null;
  if (!health.reachable) {
    return 'Spot cannot reach the API. Locally: `npm run dev`. On Cloudflare: deploy Pages Functions and set OPENROUTER_API_KEY (see CLOUDFLARE_MIGRATION.md).';
  }
  if (!health.hasApiKey) {
    return 'Set AI_GATEWAY_API_KEY or OPENROUTER_API_KEY in `.env` (local) or Cloudflare Pages → Environment variables (production), then restart or redeploy.';
  }
  return null;
}
