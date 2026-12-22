# OpenClaw scheduled digest

Use OpenClaw cron to pull a Spot summary on a schedule.

## Weekly status digest

```bash
# Every Monday 9:00 — adjust timezone in your OpenClaw cron config
0 9 * * 1 curl -s -X POST "$SPOT_BASE_URL/api/openclaw/command" \
  -H "Authorization: Bearer $SPOT_OPENCLAW_SECRET" \
  -H "Content-Type: application/json" \
  -d '{"command":"digest","args":{}}'
```

OpenClaw can relay the `text` field from the JSON response to WhatsApp/Slack.

## Run a pipeline stage from chat

Stages are **queued** and run when the Spot browser app is open:

```json
{
  "command": "run_stage",
  "args": {
    "projectTitle": "Acme",
    "chatId": "uuid",
    "stage": "research",
    "confirmed": true
  }
}
```

First call **without** `confirmed: true` returns a preview and asks for confirmation.

## Approve package or pick idea

```json
{
  "command": "approve_output",
  "args": {
    "projectId": "uuid",
    "chatId": "uuid",
    "artifact": "package",
    "confirmed": true
  }
}
```

```json
{
  "command": "approve_output",
  "args": {
    "projectTitle": "Acme",
    "chatId": "uuid",
    "artifact": "idea",
    "ideaIndex": 0,
    "confirmed": true
  }
}
```
