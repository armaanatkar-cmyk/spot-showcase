#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

echo "→ Building Spot…"
npm run build

echo ""
echo "→ Cloudflare login (browser opens if needed)…"
npx wrangler login

echo ""
echo "→ Creating KV namespace for workspace (skip if already exists)…"
KV_ID=$(npx wrangler kv namespace create spot-workspace 2>&1 | grep -oE 'id = "[^"]+"' | head -1 | cut -d'"' -f2 || true)
if [ -n "${KV_ID:-}" ]; then
  echo "  Created KV id: $KV_ID"
  echo "  Add to wrangler.toml under [[kv_namespaces]] and redeploy."
else
  echo "  (Namespace may already exist — bind manually in wrangler.toml or dashboard)"
fi

echo ""
echo "→ Deploying to Cloudflare Pages…"
npx wrangler pages deploy dist --project-name=spot

echo ""
echo "Done. In Cloudflare Dashboard → Pages → spot → Settings → Environment variables, set:"
echo "  OPENROUTER_API_KEY"
echo "  OPENROUTER_SITE_URL=https://<your-pages-url>"
echo "  SPOT_PUBLIC_URL=https://<your-pages-url>"
echo ""
echo "Verify: curl https://<your-pages-url>/api/health"
