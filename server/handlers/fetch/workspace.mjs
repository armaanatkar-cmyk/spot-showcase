import { jsonResponse, methodNotAllowed } from './http.mjs';

const KV_KEY = 'workspace-store';

export const EMPTY_STORE = {
  version: 3,
  activeProjectId: '',
  projects: [],
};

export async function readKv(env) {
  const kv = env?.SPOT_WORKSPACE;
  if (!kv) return null;
  try {
    return await kv.get(KV_KEY, 'json');
  } catch {
    return null;
  }
}

export async function writeKv(env, store) {
  const kv = env?.SPOT_WORKSPACE;
  if (!kv) return false;
  await kv.put(KV_KEY, JSON.stringify(store));
  return true;
}

export async function handleWorkspaceFetch(request, contextEnv = {}) {
  if (request.method === 'GET') {
    const stored = await readKv(contextEnv);
    return jsonResponse(stored ?? EMPTY_STORE);
  }

  if (request.method === 'POST') {
    let body;
    try {
      body = await request.json();
    } catch {
      return jsonResponse({ error: { message: 'Invalid JSON body' } }, 400);
    }

    const saved = await writeKv(contextEnv, body);
    return jsonResponse({
      ok: true,
      savedTo: saved ? 'kv' : 'localStorage',
    });
  }

  if (request.method === 'DELETE') {
    const kv = contextEnv?.SPOT_WORKSPACE;
    if (kv) {
      await kv.delete(KV_KEY);
    }
    return jsonResponse({ ok: true });
  }

  return methodNotAllowed();
}
