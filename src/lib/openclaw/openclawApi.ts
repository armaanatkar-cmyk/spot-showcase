import { OpenClawConnection, OpenClawEventPayload } from '../../types';

export type OpenClawNotifyResponse = {
  ok: boolean;
  mode: OpenClawConnection['mode'];
  summary: string;
  delivery?: {
    channel: string;
    message: string;
  };
  error?: string;
};

export type OpenClawStatusResponse = {
  ok: boolean;
  mode: OpenClawConnection['mode'];
  active: boolean;
  message: string;
  gatewayOk?: boolean;
};

export async function postOpenClawNotify(
  connection: OpenClawConnection,
  payload: OpenClawEventPayload,
): Promise<OpenClawNotifyResponse> {
  const response = await fetch('/api/openclaw/notify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ connection, payload }),
  });

  const body = (await response.json()) as OpenClawNotifyResponse & { error?: string };
  if (!response.ok) {
    return {
      ok: false,
      mode: connection.mode,
      summary: payload.summary,
      error: body.error ?? 'OpenClaw notify failed',
    };
  }
  return body;
}

export async function fetchOpenClawStatus(connection: OpenClawConnection): Promise<OpenClawStatusResponse> {
  const response = await fetch('/api/openclaw/status', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ connection }),
  });
  return (await response.json()) as OpenClawStatusResponse;
}

export type OpenClawCommandResponse = {
  ok: boolean;
  command?: string;
  text?: string;
  data?: unknown;
  error?: string;
};

export async function postOpenClawCommand(
  secret: string,
  command: string,
  args: Record<string, unknown> = {},
): Promise<OpenClawCommandResponse> {
  const response = await fetch('/api/openclaw/command', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${secret}`,
    },
    body: JSON.stringify({ command, args }),
  });
  return (await response.json()) as OpenClawCommandResponse;
}
