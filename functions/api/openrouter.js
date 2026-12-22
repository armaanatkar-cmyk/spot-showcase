import { handleOpenRouterFetch } from '../../server/handlers/fetch/openrouter.mjs';

export function onRequestPost(context) {
  return handleOpenRouterFetch(context.request, context.env);
}
