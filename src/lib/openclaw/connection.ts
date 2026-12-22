import { OpenClawConnection, OpenClawMode } from '../../types';
import { createDefaultOpenClawConnection, DEFAULT_NOTIFY_ON } from './constants';

const MODES: OpenClawMode[] = ['off', 'live'];

function coerceMode(value: unknown): OpenClawMode {
  if (value === 'live') return 'live';
  // Migrate removed dev modes
  if (value === 'demo' || value === 'dry_run') return 'off';
  return 'off';
}

export function isOpenClawMode(value: unknown): value is OpenClawMode {
  return typeof value === 'string' && MODES.includes(value as OpenClawMode);
}

export function normalizeOpenClawConnection(value: unknown): OpenClawConnection {
  const defaults = createDefaultOpenClawConnection();
  if (!value || typeof value !== 'object') {
    return defaults;
  }

  const raw = value as Partial<OpenClawConnection>;
  const notifyOn = { ...DEFAULT_NOTIFY_ON };

  if (raw.notifyOn && typeof raw.notifyOn === 'object') {
    for (const key of Object.keys(DEFAULT_NOTIFY_ON) as Array<keyof typeof DEFAULT_NOTIFY_ON>) {
      if (typeof raw.notifyOn[key] === 'boolean') {
        notifyOn[key] = raw.notifyOn[key];
      }
    }
  }

  let mode = coerceMode(raw.mode);
  let spotCommandSecret = typeof raw.spotCommandSecret === 'string' ? raw.spotCommandSecret : '';

  if (mode === 'live' && !spotCommandSecret.trim()) {
    spotCommandSecret = crypto.randomUUID().replace(/-/g, '');
  }
  if (mode === 'off') {
    spotCommandSecret = spotCommandSecret || '';
  }

  return {
    mode,
    gatewayUrl:
      typeof raw.gatewayUrl === 'string' && raw.gatewayUrl.trim()
        ? raw.gatewayUrl.trim()
        : defaults.gatewayUrl,
    gatewayToken: typeof raw.gatewayToken === 'string' ? raw.gatewayToken : '',
    spotCommandSecret,
    notifyOn,
    lastTestAt: typeof raw.lastTestAt === 'string' ? raw.lastTestAt : undefined,
    lastTestOk: typeof raw.lastTestOk === 'boolean' ? raw.lastTestOk : undefined,
  };
}

export function ensureOpenClawSecret(connection: OpenClawConnection): OpenClawConnection {
  if (connection.spotCommandSecret.trim()) {
    return connection;
  }
  return {
    ...connection,
    spotCommandSecret: crypto.randomUUID().replace(/-/g, ''),
  };
}

export function enableOpenClawLive(connection: OpenClawConnection): OpenClawConnection {
  return ensureOpenClawSecret({ ...connection, mode: 'live' });
}

export function isOpenClawActive(connection: OpenClawConnection): boolean {
  return connection.mode === 'live';
}

export function isOpenClawReadyToNotify(connection: OpenClawConnection): boolean {
  return (
    connection.mode === 'live' &&
    Boolean(connection.gatewayUrl.trim()) &&
    Boolean(connection.gatewayToken.trim())
  );
}
