# Spot ↔ OpenClaw

Production integration between **Spot** (video studio) and **OpenClaw** (personal agent).

## Requirements

- Spot server running (`npm run dev` or production build on port 8787)
- OpenClaw gateway on the same machine (typical: `http://127.0.0.1:18789`)
- Gateway token configured in OpenClaw
- Spot workspace saved at least once (`.spot-data/workspace-store.json`)

## Quick test

1. Spot → **Connect OpenClaw** → turn on → test gateway → copy command secret.
2. Terminal:

```bash
export SPOT_BASE_URL=http://localhost:8787
export SPOT_OPENCLAW_SECRET=paste-from-spot-settings

curl -s -X POST "$SPOT_BASE_URL/api/openclaw/command" \
  -H "Authorization: Bearer $SPOT_OPENCLAW_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"command":"list_projects","args":{}}'
```

3. Reopen OpenClaw settings in Spot — you should see an inbound activity line.

## Install skill in OpenClaw

Copy or symlink this folder into your OpenClaw skills directory. See `SKILL.md` for env vars and commands.

## Files

| File | Purpose |
|------|---------|
| `SKILL.md` | Agent instructions + metadata |
| `CRON.md` | Weekly digest cron example |
| `spot-client.mjs` | Optional Node helper |
