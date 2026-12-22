import {
  applyStudioClientUpdate,
  getChatById,
  getProjectById,
  toStudioClient,
} from './workspaceSelectors';
import { ClientWorkspace, ProductionChat, SpotProject, WorkspaceStore } from '../types';

export function updateProjectInStore(
  store: WorkspaceStore,
  projectId: string,
  updater: (project: SpotProject) => SpotProject,
): WorkspaceStore {
  const now = new Date().toISOString();
  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId ? updater({ ...project, updatedAt: now }) : project,
    ),
  };
}

export function updateChatInStore(
  store: WorkspaceStore,
  projectId: string,
  chatId: string,
  updater: (chat: ProductionChat) => ProductionChat,
): WorkspaceStore {
  const now = new Date().toISOString();
  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            updatedAt: now,
            chats: project.chats.map((chat) =>
              chat.id === chatId ? updater({ ...chat, updatedAt: now }) : chat,
            ),
          }
        : project,
    ),
  };
}

export function updateStudioInStore(
  store: WorkspaceStore,
  projectId: string,
  chatId: string,
  updater: (session: ClientWorkspace) => ClientWorkspace,
): WorkspaceStore {
  const project = getProjectById(store, projectId);
  const chat = project ? getChatById(project, chatId) : undefined;
  if (!project || !chat) return store;

  const { project: nextProject, chat: nextChat } = applyStudioClientUpdate(
    project,
    chat,
    updater(toStudioClient(project, chat)),
  );

  return {
    ...store,
    projects: store.projects.map((p) =>
      p.id === projectId ? { ...nextProject, chats: p.chats.map((c) => (c.id === chatId ? nextChat : c)) } : p,
    ),
  };
}
