import {
  checkOpenClawGateway,
  deliverToOpenClawGateway,
} from './openclawGateway.mjs';
import {
  appendInboundActivity,
  executeOpenClawCommand,
  verifyCommandSecret,
} from './openclawCommands.mjs';
import { readWorkspaceFile, writeWorkspaceFile } from './workspaceFile.mjs';

const commandRateByIp = new Map();
const COMMAND_RATE_WINDOW_MS = 60_000;
const COMMAND_RATE_MAX = 60;

function getBearerToken(req) {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  if (typeof req.body?.secret === 'string') {
    return req.body.secret.trim();
  }
  return '';
}

function rateLimitCommand(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'unknown';
  const now = Date.now();
  let bucket = commandRateByIp.get(ip);
  if (!bucket || now - bucket.start > COMMAND_RATE_WINDOW_MS) {
    bucket = { start: now, count: 0 };
    commandRateByIp.set(ip, bucket);
  }
  bucket.count += 1;
  if (bucket.count > COMMAND_RATE_MAX) {
    return 'Too many OpenClaw commands. Try again in a minute.';
  }
  return null;
}

function normalizeConnection(raw) {
  let mode = raw?.mode === 'live' ? 'live' : 'off';
  if (raw?.mode === 'demo' || raw?.mode === 'dry_run') {
    mode = 'off';
  }
  return {
    mode,
    gatewayUrl:
      typeof raw?.gatewayUrl === 'string' && raw.gatewayUrl.trim()
        ? raw.gatewayUrl.trim()
        : 'http://127.0.0.1:18789',
    gatewayToken: typeof raw?.gatewayToken === 'string' ? raw.gatewayToken : '',
    spotCommandSecret: typeof raw?.spotCommandSecret === 'string' ? raw.spotCommandSecret : '',
    notifyOn: raw?.notifyOn && typeof raw.notifyOn === 'object' ? raw.notifyOn : {},
  };
}

function validatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    return { ok: false, error: 'payload is required' };
  }
  if (typeof payload.event !== 'string' || typeof payload.summary !== 'string') {
    return { ok: false, error: 'invalid payload' };
  }
  return { ok: true };
}

export function registerOpenClawRoutes(app) {
  app.post('/api/openclaw/status', async (req, res) => {
    const connection = normalizeConnection(req.body?.connection);
    const active = connection.mode === 'live';

    if (connection.mode !== 'live') {
      res.json({
        ok: true,
        mode: connection.mode,
        active: false,
        message: 'OpenClaw is off. Turn it on and add your gateway URL and token.',
      });
      return;
    }

    try {
      const gateway = await checkOpenClawGateway(connection);
      res.json({
        ok: gateway.ok,
        mode: connection.mode,
        active,
        message: gateway.message,
        gatewayOk: gateway.ok,
      });
    } catch (error) {
      res.json({
        ok: false,
        mode: connection.mode,
        active,
        message: error instanceof Error ? error.message : 'Gateway check failed',
        gatewayOk: false,
      });
    }
  });

  app.post('/api/openclaw/notify', async (req, res) => {
    const connection = normalizeConnection(req.body?.connection);
    const payload = req.body?.payload;
    const check = validatePayload(payload);

    if (!check.ok) {
      res.status(400).json({ ok: false, mode: connection.mode, summary: '', error: check.error });
      return;
    }

    if (connection.mode !== 'live') {
      res.json({
        ok: false,
        mode: connection.mode,
        summary: payload.summary,
        error: 'OpenClaw is off. Enable it in Spot settings to send notifications.',
      });
      return;
    }

    if (!connection.gatewayToken?.trim()) {
      res.json({
        ok: false,
        mode: connection.mode,
        summary: payload.summary,
        error: 'Add your OpenClaw gateway token in Spot settings.',
      });
      return;
    }

    try {
      const result = await deliverToOpenClawGateway(connection, payload);
      if (!result.ok) {
        res.json({
          ok: false,
          mode: connection.mode,
          summary: payload.summary,
          error: result.error ?? 'Could not deliver to OpenClaw',
        });
        return;
      }

      res.json({
        ok: true,
        mode: connection.mode,
        summary: payload.summary,
        delivery: result.delivery,
      });
    } catch (error) {
      res.json({
        ok: false,
        mode: connection.mode,
        summary: payload.summary,
        error: error instanceof Error ? error.message : 'Could not deliver to OpenClaw',
      });
    }
  });

  app.get('/api/openclaw/activity', (_req, res) => {
    res.json({
      ok: true,
      message: 'Activity is stored in the Spot workspace.',
    });
  });

  app.post('/api/openclaw/command', async (req, res) => {
    const rateError = rateLimitCommand(req);
    if (rateError) {
      res.status(429).json({ ok: false, error: rateError });
      return;
    }

    let store = await readWorkspaceFile();
    if (!store || !Array.isArray(store.projects)) {
      res.status(503).json({
        ok: false,
        error: 'No Spot workspace on the server yet. Open Spot in the browser and save a project first.',
      });
      return;
    }

    const authError = verifyCommandSecret(store, getBearerToken(req));
    if (authError) {
      res.status(401).json({ ok: false, error: authError });
      return;
    }

    const command = typeof req.body?.command === 'string' ? req.body.command : '';
    const result = executeOpenClawCommand(store, req.body);

    let nextStore = result.store ?? store;
    const summary = result.ok
      ? `Command ${command}: ${result.text?.split('\n')[0] ?? 'ok'}`
      : `Command ${command} failed`;

    nextStore = appendInboundActivity(nextStore, {
      summary,
      ok: result.ok,
      error: result.error,
      payload: { command, args: req.body?.args },
    });

    try {
      await writeWorkspaceFile(nextStore);
    } catch {
      res.status(500).json({ ok: false, error: 'Could not save workspace after command.' });
      return;
    }

    res.status(result.ok ? 200 : 400).json({
      ok: result.ok,
      command,
      text: result.text,
      data: result.data,
      error: result.error,
    });
  });
}
