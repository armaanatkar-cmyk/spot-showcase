import { handleOpenClawCommandFetch } from '../../../server/handlers/fetch/openclaw.mjs';

export function onRequestPost(context) {
  return handleOpenClawCommandFetch(context.request, context.env);
}
