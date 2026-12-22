import type { AppView, WorkspaceStore } from '../types';

export type ViewReturnTarget = {
  appView: AppView;
  activeChatId: string;
};

export const DEFAULT_VIEW_RETURN: ViewReturnTarget = {
  appView: 'hub',
  activeChatId: '',
};

export function captureViewReturn(store: WorkspaceStore): ViewReturnTarget {
  return {
    appView: store.appView,
    activeChatId: store.activeChatId,
  };
}

export function buildViewReturnPatch(target: ViewReturnTarget): Partial<WorkspaceStore> {
  const patch: Partial<WorkspaceStore> = { appView: target.appView };

  if (target.appView === 'studio' && target.activeChatId) {
    patch.activeChatId = target.activeChatId;
  } else if (target.appView === 'hub') {
    patch.activeChatId = '';
  } else if (target.appView === 'board') {
    patch.activeProjectId = '';
    patch.activeChatId = '';
  }

  return patch;
}

export function viewReturnBackLabel(target: ViewReturnTarget): string {
  switch (target.appView) {
    case 'studio':
      return '← Chat';
    case 'hub':
      return '← Chats';
    case 'board':
      return '← Projects';
    default:
      return '← Back';
  }
}
