import { handleWorkspace } from '../server/handlers/workspace.mjs';

export default async function handler(req, res) {
  await handleWorkspace(req, res);
}
