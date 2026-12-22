import {
  OpenClawConnection,
  OpenClawEventPayload,
  OpenClawEventType,
  WorkspaceStore,
} from '../../types';
import { appendOpenClawActivity, activitySummaryForNotify } from './activity';
import { isOpenClawReadyToNotify } from './connection';
import { openClawEventKey } from './events';
import { postOpenClawNotify } from './openclawApi';

const recentEventKeys = new Map<string, number>();
const DEDUPE_MS = 60_000;

function shouldNotify(connection: OpenClawConnection, event: OpenClawEventType): boolean {
  if (!isOpenClawReadyToNotify(connection)) return false;
  return connection.notifyOn[event] !== false;
}

function isDuplicateEvent(payload: OpenClawEventPayload): boolean {
  const key = openClawEventKey(payload);
  const last = recentEventKeys.get(key);
  const now = Date.now();
  if (last && now - last < DEDUPE_MS) {
    return true;
  }
  recentEventKeys.set(key, now);
  return false;
}

export async function notifyOpenClaw(
  store: WorkspaceStore,
  payload: OpenClawEventPayload,
): Promise<WorkspaceStore> {
  const connection = store.openClawConnection;

  if (!shouldNotify(connection, payload.event)) {
    return store;
  }

  if (isDuplicateEvent(payload)) {
    return store;
  }

  const response = await postOpenClawNotify(connection, payload);

  return appendOpenClawActivity(store, {
    direction: 'outbound',
    mode: connection.mode,
    summary: activitySummaryForNotify(payload, connection.mode, response.ok, response.error),
    payload: {
      event: payload.event,
      projectId: payload.projectId,
      chatId: payload.chatId,
      stage: payload.stage,
      deepLink: payload.deepLink,
      delivery: response.delivery,
    },
    ok: response.ok,
    error: response.error,
  });
}
