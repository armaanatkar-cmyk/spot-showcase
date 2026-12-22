import { OpenClawPendingAction, SpotProject, StepId, WorkspaceStore } from '../../types';
import { toStudioClient } from '../workspaceSelectors';

export const PIPELINE_STUCK_MS = 20 * 60 * 1000;

export type PendingWorkItem = {
  projectId: string;
  chatId: string;
  action: OpenClawPendingAction;
};

export function findOpenClawPendingWork(store: WorkspaceStore): PendingWorkItem[] {
  const items: PendingWorkItem[] = [];
  for (const project of store.projects) {
    for (const chat of project.chats) {
      if (chat.openClawPending) {
        items.push({ projectId: project.id, chatId: chat.id, action: chat.openClawPending });
      }
    }
  }
  return items;
}

export function clearChatPending(
  store: WorkspaceStore,
  projectId: string,
  chatId: string,
): WorkspaceStore {
  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            chats: project.chats.map((chat) =>
              chat.id === chatId ? { ...chat, openClawPending: null } : chat,
            ),
          }
        : project,
    ),
  };
}

export function scanStuckPipelineEvents(store: WorkspaceStore): Array<{
  project: SpotProject;
  chatId: string;
  chatTitle: string;
  stage: StepId;
  startedAt: string;
}> {
  const stuck: Array<{
    project: SpotProject;
    chatId: string;
    chatTitle: string;
    stage: StepId;
    startedAt: string;
  }> = [];
  const now = Date.now();
  const steps: StepId[] = ['research', 'ideas', 'scripts', 'visuals', 'package'];

  for (const project of store.projects) {
    for (const chat of project.chats) {
      for (const stage of steps) {
        const step = chat.pipeline[stage];
        if (step.status !== 'running' || !step.startedAt) continue;
        const elapsed = now - new Date(step.startedAt).getTime();
        if (elapsed >= PIPELINE_STUCK_MS) {
          stuck.push({
            project,
            chatId: chat.id,
            chatTitle: chat.title,
            stage,
            startedAt: step.startedAt,
          });
        }
      }
    }
  }
  return stuck;
}

export function buildApprovedOutputSnapshotFromClient(client: ReturnType<typeof toStudioClient>) {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    strategySummary:
      client.outputs.thinkingChain?.strategySummary ||
      client.outputs.strategy?.rationale ||
      'Approved strategy snapshot',
    scriptTitle: client.outputs.script?.scriptTitle || 'Untitled script',
    scriptHook: client.outputs.script?.hook || '',
    thumbnailConcept: client.outputs.visuals?.thumbnailConcept,
  };
}
