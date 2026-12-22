import { OpenClawActivityEntry, OpenClawConnection, OpenClawMode, WorkspaceStore } from '../../types';
import { OPENCLAW_ACTIVITY_CAP } from './constants';

export function redactOpenClawPayload(payload: unknown): unknown {
  if (!payload || typeof payload !== 'object') {
    return payload;
  }

  const clone = { ...(payload as Record<string, unknown>) };
  for (const key of ['gatewayToken', 'spotCommandSecret', 'token', 'secret']) {
    if (key in clone) {
      clone[key] = '[redacted]';
    }
  }
  return clone;
}

export function appendOpenClawActivity(
  store: WorkspaceStore,
  entry: Omit<OpenClawActivityEntry, 'id' | 'at'> & { id?: string; at?: string },
): WorkspaceStore {
  const full: OpenClawActivityEntry = {
    id: entry.id ?? crypto.randomUUID(),
    at: entry.at ?? new Date().toISOString(),
    direction: entry.direction,
    mode: entry.mode === 'live' ? 'live' : 'off',
    summary: entry.summary,
    payload: entry.payload !== undefined ? redactOpenClawPayload(entry.payload) : undefined,
    ok: entry.ok,
    error: entry.error,
  };

  return {
    ...store,
    openClawActivity: [full, ...store.openClawActivity].slice(0, OPENCLAW_ACTIVITY_CAP),
  };
}

export function activitySummaryForNotify(
  payload: { summary: string; event: string },
  mode: OpenClawMode,
  ok: boolean,
  error?: string,
): string {
  if (!ok && error) {
    return `Failed: ${payload.summary} — ${error}`;
  }
  if (mode !== 'live') {
    return payload.summary;
  }
  return ok ? `Sent: ${payload.summary}` : `Send failed: ${payload.summary}`;
}

export function connectionModeLabel(connection: OpenClawConnection): string {
  return connection.mode === 'live' ? 'On' : 'Off';
}
