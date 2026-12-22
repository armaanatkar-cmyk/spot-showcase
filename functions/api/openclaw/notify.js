import { handleOpenClawNotifyFetch } from '../../../server/handlers/fetch/openclaw.mjs';

export function onRequestPost(context) {
  return handleOpenClawNotifyFetch(context.request, context.env);
}
