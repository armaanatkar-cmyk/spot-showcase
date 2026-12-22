import { handleOpenClawStatusFetch } from '../../../server/handlers/fetch/openclaw.mjs';

export function onRequestPost(context) {
  return handleOpenClawStatusFetch(context.request, context.env);
}
