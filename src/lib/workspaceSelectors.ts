import { applyBrandProfileToBrief } from './brandOnboarding';
import { ClientWorkspace, ProductionChat, SpotProject, WorkspaceStore } from '../types';

export function getProjectById(store: WorkspaceStore, projectId: string): SpotProject | undefined {
  return store.projects.find((project) => project.id === projectId);
}

export function getChatById(project: SpotProject, chatId: string): ProductionChat | undefined {
  return project.chats.find((chat) => chat.id === chatId);
}

export function getActiveProject(store: WorkspaceStore): SpotProject | undefined {
  if (!store.activeProjectId) return undefined;
  return getProjectById(store, store.activeProjectId);
}

export function getActiveChat(store: WorkspaceStore, project = getActiveProject(store)): ProductionChat | undefined {
  if (!project || store.appView !== 'studio') return undefined;
  if (!store.activeChatId) return project.chats[0];
  return getChatById(project, store.activeChatId) ?? project.chats[0];
}

export function toStudioClient(project: SpotProject, chat: ProductionChat): ClientWorkspace {
  const brief = project.brandProfile
    ? applyBrandProfileToBrief(chat.brief, project.brandProfile, project.title)
    : chat.brief;

  return {
    ...chat,
    brief,
    models: project.models,
    referenceImages: project.referenceImages,
    brandNotes: project.brandNotes ?? [],
    onboardingStatus: project.onboardingStatus,
    brandProfile: project.brandProfile,
    onboardingSources: project.onboardingSources,
    onboardingThinkingLog: project.onboardingThinkingLog,
    pendingClarifications: project.pendingClarifications,
  };
}

export function applyStudioClientUpdate(
  project: SpotProject,
  chat: ProductionChat,
  next: ClientWorkspace,
): { project: SpotProject; chat: ProductionChat } {
  const now = new Date().toISOString();
  return {
    project: {
      ...project,
      updatedAt: now,
      models: next.models,
      referenceImages: next.referenceImages,
      brandNotes: next.brandNotes ?? project.brandNotes ?? [],
      onboardingStatus: next.onboardingStatus,
      brandProfile: next.brandProfile,
      onboardingSources: next.onboardingSources,
      onboardingThinkingLog: next.onboardingThinkingLog,
      pendingClarifications: next.pendingClarifications,
    },
    chat: {
      ...chat,
      updatedAt: now,
      title: next.title,
      activeTab: next.activeTab,
      brief: next.brief,
      pipeline: next.pipeline,
      outputs: next.outputs,
      chatMessages: next.chatMessages,
      visualMessages: next.visualMessages,
      approvedOutputs: next.approvedOutputs,
      savedVariations: next.savedVariations,
      workspaceError: next.workspaceError,
      sourceDigest: next.sourceDigest,
      pendingEngineClarifications: next.pendingEngineClarifications ?? chat.pendingEngineClarifications,
    },
  };
}

export function getStudioSnapshot(
  store: WorkspaceStore | null,
  projectId: string,
  chatId: string,
): ClientWorkspace | null {
  if (!store) return null;
  const project = getProjectById(store, projectId);
  if (!project) return null;
  const chat = getChatById(project, chatId);
  if (!chat) return null;
  return toStudioClient(project, chat);
}

export function patchStoreWithProject(
  store: WorkspaceStore,
  projectId: string,
  updater: (project: SpotProject) => SpotProject,
): WorkspaceStore {
  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId ? updater({ ...project, updatedAt: new Date().toISOString() }) : project,
    ),
  };
}

export function patchStoreWithChat(
  store: WorkspaceStore,
  projectId: string,
  chatId: string,
  updater: (chat: ProductionChat) => ProductionChat,
): WorkspaceStore {
  return patchStoreWithProject(store, projectId, (project) => ({
    ...project,
    chats: project.chats.map((chat) =>
      chat.id === chatId ? updater({ ...chat, updatedAt: new Date().toISOString() }) : chat,
    ),
  }));
}

export function resolveAppViewForProject(
  project: SpotProject,
  preferred: WorkspaceStore['appView'] = 'hub',
): WorkspaceStore['appView'] {
  if (project.onboardingStatus !== 'complete') {
    return 'onboarding';
  }
  return preferred;
}
