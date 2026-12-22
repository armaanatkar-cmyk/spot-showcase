import {
  checkOpenClawGateway,
  deliverToOpenClawGateway,
} from '../../openclawGateway.mjs';
import {
  appendInboundActivity,
  executeOpenClawCommand,
  verifyCommandSecret,
} from '../../openclawCommands.mjs';
import { resolveEnv } from './env.mjs';
import { jsonResponse, readJsonBody } from './http.mjs';
import { readKv, writeKv } from './workspace.mjs';

const commandRateByIp = new Map();
const COMMAND_RATE_WINDOW_MS = 60_000;
const COMMAND_RATE_MAX = 60;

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

function getBearerToken(request, body) {
  const auth = request.headers.get('authorization');
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    return auth.slice(7).trim();
  }
  if (typeof body?.secret === 'string') {
    return body.secret.trim();
  }
  return '';
}

function rateLimitCommand(request) {
  const ip =
    request.headers.get('cf-connecting-ip') ||
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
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

export async function handleOpenClawStatusFetch(request, contextEnv = {}) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: { message: 'Method not allowed' } }, 405);
  }

  const runtimeEnv = resolveEnv(contextEnv);
  const body = await readJsonBody(request);
  const connection = normalizeConnection(body?.connection);
  const active = connection.mode === 'live';

  if (connection.mode !== 'live') {
    return jsonResponse({
      ok: true,
      mode: connection.mode,
      active: false,
      message: 'OpenClaw is off. Turn it on and add your gateway URL and token.',
    });
  }

  try {
    const gateway = await checkOpenClawGateway(connection, runtimeEnv);
    return jsonResponse({
      ok: gateway.ok,
      mode: connection.mode,
      active,
      message: gateway.message,
      gatewayOk: gateway.ok,
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      mode: connection.mode,
      active,
      message: error instanceof Error ? error.message : 'Gateway check failed',
      gatewayOk: false,
    });
  }
}

export async function handleOpenClawNotifyFetch(request, contextEnv = {}) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: { message: 'Method not allowed' } }, 405);
  }

  const runtimeEnv = resolveEnv(contextEnv);
  const body = await readJsonBody(request);
  const connection = normalizeConnection(body?.connection);
  const payload = body?.payload;
  const check = validatePayload(payload);

  if (!check.ok) {
    return jsonResponse({ ok: false, mode: connection.mode, summary: '', error: check.error }, 400);
  }

  if (connection.mode !== 'live') {
    return jsonResponse({
      ok: false,
      mode: connection.mode,
      summary: payload.summary,
      error: 'OpenClaw is off. Enable it in Spot settings to send notifications.',
    });
  }

  if (!connection.gatewayToken?.trim()) {
    return jsonResponse({
      ok: false,
      mode: connection.mode,
      summary: payload.summary,
      error: 'Add your OpenClaw gateway token in Spot settings.',
    });
  }

  try {
    const result = await deliverToOpenClawGateway(connection, payload, runtimeEnv);
    if (!result.ok) {
      return jsonResponse({
        ok: false,
        mode: connection.mode,
        summary: payload.summary,
        error: result.error ?? 'Could not deliver to OpenClaw',
      });
    }

    return jsonResponse({
      ok: true,
      mode: connection.mode,
      summary: payload.summary,
      delivery: result.delivery,
    });
  } catch (error) {
    return jsonResponse({
      ok: false,
      mode: connection.mode,
      summary: payload.summary,
      error: error instanceof Error ? error.message : 'Could not deliver to OpenClaw',
    });
  }
}

export async function handleOpenClawActivityFetch() {
  return jsonResponse({
    ok: true,
    message: 'Activity is stored in the Spot workspace.',
  });
}

export async function handleOpenClawCommandFetch(request, contextEnv = {}) {
  if (request.method !== 'POST') {
    return jsonResponse({ error: { message: 'Method not allowed' } }, 405);
  }

  const rateError = rateLimitCommand(request);
  if (rateError) {
    return jsonResponse({ ok: false, error: rateError }, 429);
  }

  let store = await readKv(contextEnv);
  if (!store || !Array.isArray(store.projects)) {
    return jsonResponse(
      {
        ok: false,
        error:
          'No Spot workspace on the server yet. Bind KV (SPOT_WORKSPACE) and save a project, or use Spot in the browser first.',
      },
      503,
    );
  }

  const body = await readJsonBody(request);
  const authError = verifyCommandSecret(store, getBearerToken(request, body));
  if (authError) {
    return jsonResponse({ ok: false, error: authError }, 401);
  }

  const command = typeof body?.command === 'string' ? body.command : '';
  const result = executeOpenClawCommand(store, body);

  let nextStore = result.store ?? store;
  const summary = result.ok
    ? `Command ${command}: ${result.text?.split('\n')[0] ?? 'ok'}`
    : `Command ${command} failed`;

  nextStore = appendInboundActivity(nextStore, {
    summary,
    ok: result.ok,
    error: result.error,
    payload: { command, args: body?.args },
  });

  const saved = await writeKv(contextEnv, nextStore);
  if (!saved) {
    return jsonResponse({ ok: false, error: 'Could not save workspace after command (KV not bound).' }, 500);
  }

  return jsonResponse(
    {
      ok: result.ok,
      command,
      text: result.text,
      data: result.data,
      error: result.error,
    },
    result.ok ? 200 : 400,
  );
}
