import { handleOpenClawActivityFetch } from '../../../server/handlers/fetch/openclaw.mjs';

export function onRequestGet() {
  return handleOpenClawActivityFetch();
}
