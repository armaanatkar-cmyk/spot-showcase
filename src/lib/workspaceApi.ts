import { WorkspaceStore } from '../types';
import { normalizeWorkspaceStore } from './workspaceStorage';

export async function loadWorkspaceStoreFromServer() {
  const response = await fetch('/api/workspace');
  if (!response.ok) {
    throw new Error('Could not load saved clients from the server.');
  }

  const payload = await response.json();
  return normalizeWorkspaceStore(payload);
}

export async function saveWorkspaceStoreToServer(store: WorkspaceStore) {
  const response = await fetch('/api/workspace', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(store),
  });

  if (!response.ok) {
    throw new Error('Could not save clients to the server.');
  }
}

/** Persist the current store before advancing the pipeline or reloading from the server. */
export async function flushWorkspaceStoreToServer(store: WorkspaceStore) {
  await saveWorkspaceStoreToServer(store);
}

export async function clearWorkspaceStoreOnServer() {
  const response = await fetch('/api/workspace', {
    method: 'DELETE',
  });

  if (!response.ok) {
    throw new Error('Could not clear saved clients on the server.');
  }
}
