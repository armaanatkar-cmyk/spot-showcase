const GATEWAY_TIMEOUT_MS = 12_000;

function trimUrl(url) {
  return url.replace(/\/+$/, '');
}

function allowRemoteGateway(runtimeEnv) {
  if (runtimeEnv?.SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY === true) {
    return true;
  }
  return process.env.SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY === 'true';
}

export function assertGatewayUrlAllowed(gatewayUrl, runtimeEnv) {
  let parsed;
  try {
    parsed = new URL(gatewayUrl);
  } catch {
    throw new Error('Gateway URL is not valid.');
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Gateway URL must use http or https.');
  }

  const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);
  if (localHosts.has(parsed.hostname)) {
    return parsed;
  }

  if (allowRemoteGateway(runtimeEnv)) {
    return parsed;
  }

  throw new Error(
    'Remote gateway URLs are blocked. Use localhost or set SPOT_OPENCLAW_ALLOW_REMOTE_GATEWAY=true.',
  );
}

async function gatewayFetch(connection, path, init = {}, runtimeEnv) {
  const base = trimUrl(connection.gatewayUrl);
  assertGatewayUrlAllowed(base, runtimeEnv);

  const headers = {
    'Content-Type': 'application/json',
    ...(connection.gatewayToken
      ? { Authorization: `Bearer ${connection.gatewayToken}` }
      : {}),
    ...(init.headers ?? {}),
  };

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), GATEWAY_TIMEOUT_MS);

  try {
    return await fetch(`${base}${path}`, {
      ...init,
      headers,
      signal: controller.signal,
    });
  } finally {
    clearTimeout(timeout);
  }
}

async function fetchOnce(connection, path, init, runtimeEnv) {
  try {
    return await gatewayFetch(connection, path, init, runtimeEnv);
  } catch (error) {
    const message =
      error instanceof Error && error.name === 'AbortError'
        ? `OpenClaw gateway timed out after ${GATEWAY_TIMEOUT_MS / 1000}s`
        : error instanceof Error
          ? error.message
          : 'Could not reach OpenClaw gateway';
    throw new Error(message);
  }
}

export async function withGatewayRetry(run) {
  try {
    return await run();
  } catch (firstError) {
    try {
      return await run();
    } catch {
      throw firstError;
    }
  }
}

export async function checkOpenClawGateway(connection, runtimeEnv) {
  if (!connection.gatewayUrl?.trim()) {
    return { ok: false, message: 'Enter your OpenClaw gateway URL (e.g. http://127.0.0.1:18789).' };
  }

  if (!connection.gatewayToken?.trim()) {
    return {
      ok: false,
      message: 'Enter your OpenClaw gateway token (from openclaw config / gateway settings).',
    };
  }

  return withGatewayRetry(async () => {
    const response = await fetchOnce(connection, '/api/status', { method: 'GET' }, runtimeEnv);
    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }

    if (!response.ok) {
      const detail =
        body && typeof body === 'object' && 'error' in body
          ? String(body.error)
          : text.slice(0, 200) || `HTTP ${response.status}`;
      return { ok: false, message: `Gateway returned ${response.status}: ${detail}` };
    }

    const version =
      body && typeof body === 'object'
        ? body.version ?? body.gatewayVersion ?? body.build
        : undefined;

    return {
      ok: true,
      message: version
        ? `Connected to OpenClaw gateway (version: ${version}).`
        : 'Connected to OpenClaw gateway.',
      gateway: body,
    };
  });
}

function spotPublicOrigin(runtimeEnv) {
  const raw =
    runtimeEnv?.SPOT_PUBLIC_URL ||
    runtimeEnv?.OPENROUTER_SITE_URL ||
    process.env.SPOT_PUBLIC_URL ||
    process.env.OPENROUTER_SITE_URL ||
    'http://localhost:3005';
  return trimUrl(raw);
}

export function buildSpotAppUrl(deepLink, runtimeEnv) {
  const origin = spotPublicOrigin(runtimeEnv);
  if (!deepLink) return origin;
  if (deepLink.startsWith('http://') || deepLink.startsWith('https://')) return deepLink;
  const path = deepLink.startsWith('?') ? `/${deepLink}` : deepLink.startsWith('/') ? deepLink : `/${deepLink}`;
  return `${origin}${path}`;
}

export function formatSpotNotifyMessage(payload, runtimeEnv) {
  const link = buildSpotAppUrl(payload.deepLink ?? '', runtimeEnv);

  const lines = [
    `[Spot] ${payload.summary}`,
    '',
    `Event: ${payload.event}`,
    `Project: ${payload.projectTitle}`,
  ];

  if (payload.chatTitle) {
    lines.push(`Chat: ${payload.chatTitle}`);
  }
  if (payload.stage) {
    lines.push(`Stage: ${payload.stage}`);
  }

  lines.push(`Open in Spot: ${link}`);

  return lines.join('\n');
}

export async function deliverToOpenClawGateway(connection, payload, runtimeEnv) {
  if (!connection.gatewayToken?.trim()) {
    return { ok: false, error: 'Gateway token is required for live mode.' };
  }

  const message = formatSpotNotifyMessage(payload, runtimeEnv);

  return withGatewayRetry(async () => {
    const response = await fetchOnce(
      connection,
      '/api/sessions/main/messages',
      {
        method: 'POST',
        body: JSON.stringify({ message }),
      },
      runtimeEnv,
    );

    const text = await response.text();
    let body = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = { raw: text.slice(0, 500) };
    }

    if (!response.ok) {
      const detail =
        body && typeof body === 'object'
          ? body.error?.message ?? body.error ?? body.message ?? text.slice(0, 200)
          : text.slice(0, 200);
      return {
        ok: false,
        error: `Gateway notify failed (${response.status}): ${detail || 'unknown error'}`,
      };
    }

    return {
      ok: true,
      delivery: {
        channel: 'openclaw-gateway',
        message,
        sessionKey:
          body && typeof body === 'object' && typeof body.sessionKey === 'string'
            ? body.sessionKey
            : undefined,
      },
    };
  });
}
