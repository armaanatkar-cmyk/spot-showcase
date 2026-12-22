import { OpenClawConnection, OpenClawEventType } from '../../types';

export const OPENCLAW_ACTIVITY_CAP = 100;

export const DEFAULT_OPENCLAW_GATEWAY_URL = 'http://127.0.0.1:18789';

export const DEFAULT_NOTIFY_ON: Record<OpenClawEventType, boolean> = {
  clarification_needed: true,
  stage_complete: true,
  approval_needed: true,
  pipeline_stuck: true,
  onboarding_complete: true,
  error: true,
};

export function createDefaultOpenClawConnection(): OpenClawConnection {
  return {
    mode: 'off',
    gatewayUrl: DEFAULT_OPENCLAW_GATEWAY_URL,
    gatewayToken: '',
    spotCommandSecret: '',
    notifyOn: { ...DEFAULT_NOTIFY_ON },
  };
}
