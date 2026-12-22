---
name: spot
description: Control Spot video production — list projects, check status, create video chats, run pipeline stages, open studio links.
version: 1.0.0
metadata:
  openclaw:
    requires:
      env:
        - SPOT_OPENCLAW_SECRET
      bins:
        - curl
    primaryEnv: SPOT_OPENCLAW_SECRET
    envVars:
      - name: SPOT_BASE_URL
        required: false
        description: Spot server URL (default http://localhost:8787)
      - name: SPOT_OPENCLAW_SECRET
        required: true
        description: Command secret from Spot → OpenClaw settings
      - name: SPOT_PUBLIC_URL
        required: false
        description: Spot app URL for deep links in notifications (default http://localhost:3005)
---

# Spot video production

Control Spot from OpenClaw chat (WhatsApp, Slack, Telegram, etc.).

## Setup

1. In Spot, open **Connect OpenClaw** on the project board.
2. Turn the integration **on**, enter gateway URL + token, **Test gateway connection**.
3. Copy **SPOT_OPENCLAW_SECRET** into OpenClaw.
4. Set `SPOT_BASE_URL` to your Spot server (where `/api/openclaw/command` lives).
5. Install this skill folder into OpenClaw and restart the gateway.

Spot must have saved workspace data (use Spot once so `.spot-data/workspace-store.json` exists).

## HTTP API

```bash
curl -s -X POST "$SPOT_BASE_URL/api/openclaw/command" \
  -H "Authorization: Bearer $SPOT_OPENCLAW_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"command":"COMMAND","args":{}}'
```

### list_projects

```json
{"command":"list_projects","args":{}}
```

### status

```json
{"command":"status","args":{"projectTitle":"Acme Corp"}}
```

### create_chat

```json
{
  "command": "create_chat",
  "args": {
    "projectTitle": "Acme Corp",
    "seedMessage": "30s TikTok about our summer sale"
  }
}
```

### open_chat

```json
{"command":"open_chat","args":{"projectId":"uuid","chatId":"uuid"}}
```

### run_stage (confirmation required)

Preview:

```json
{"command":"run_stage","args":{"projectTitle":"Acme","chatId":"uuid","stage":"research"}}
```

Confirm (Spot app must be open):

```json
{"command":"run_stage","args":{"projectTitle":"Acme","chatId":"uuid","stage":"research","confirmed":true}}
```

Stages: `research`, `ideas`, `scripts`, `visuals`, `package`.

### approve_output (confirmation required)

```json
{"command":"approve_output","args":{"projectId":"uuid","chatId":"uuid","artifact":"package","confirmed":true}}
```

```json
{"command":"approve_output","args":{"projectTitle":"Acme","chatId":"uuid","artifact":"idea","ideaIndex":0,"confirmed":true}}
```

### digest (weekly cron)

```json
{"command":"digest","args":{}}
```

See `CRON.md`.

## Natural language

- "What is Spot working on?" → `status`
- "List Spot projects" → `list_projects`
- "Start a Spot video for Northwind about refunds" → `create_chat`
- "Run research on my summer sale video" → `run_stage` (preview, then confirm)
