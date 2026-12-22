import { handleWorkspaceFetch } from '../../server/handlers/fetch/workspace.mjs';

export function onRequest(context) {
  return handleWorkspaceFetch(context.request, context.env);
}
