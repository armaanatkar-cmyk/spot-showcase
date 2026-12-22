import { Dispatch, MutableRefObject, SetStateAction, useEffect, useRef } from 'react';
import { updateStudioInStore } from '../lib/appStoreUpdates';
import {
  buildApprovedOutputSnapshotFromClient,
  clearChatPending,
  findOpenClawPendingWork,
} from '../lib/openclaw/pending';
import { getProjectById, getChatById, toStudioClient } from '../lib/workspaceSelectors';
import { StepId, WorkspaceStore } from '../types';

export function useOpenClawExecutor(
  store: WorkspaceStore,
  setStore: Dispatch<SetStateAction<WorkspaceStore>>,
  storeRef: MutableRefObject<WorkspaceStore>,
  executeStage: (stage: StepId, chatId: string) => Promise<void>,
) {
  const processingIds = useRef(new Set<string>());

  useEffect(() => {
    const work = findOpenClawPendingWork(store);
    if (!work.length) return;

    for (const item of work) {
      const actionId = item.action.id;
      if (processingIds.current.has(actionId)) continue;
      processingIds.current.add(actionId);

      void (async () => {
        let next = clearChatPending(storeRef.current, item.projectId, item.chatId);
        storeRef.current = next;
        setStore(next);

        try {
          if (item.action.type === 'run_stage' && item.action.stage) {
            const project = getProjectById(storeRef.current, item.projectId);
            if (project) {
              setStore((current) => ({
                ...current,
                activeProjectId: item.projectId,
                activeChatId: item.chatId,
                appView: 'studio',
              }));
            }
            await executeStage(item.action.stage, item.chatId);
          } else if (item.action.type === 'approve_output') {
            const project = getProjectById(storeRef.current, item.projectId);
            const chat = project ? getChatById(project, item.chatId) : undefined;
            if (!project || !chat) return;

            if (item.action.artifact === 'package') {
              const client = toStudioClient(project, chat);
              const snap = buildApprovedOutputSnapshotFromClient(client);
              next = updateStudioInStore(storeRef.current, item.projectId, item.chatId, (session) => ({
                ...session,
                approvedOutputs: [
                  snap,
                  ...session.approvedOutputs.filter((row) => row.scriptTitle !== snap.scriptTitle),
                ].slice(0, 5),
              }));
            } else if (item.action.artifact === 'idea' && item.action.ideaId) {
              const ideaId = item.action.ideaId;
              next = updateStudioInStore(storeRef.current, item.projectId, item.chatId, (session) =>
                session.outputs.ideas
                  ? {
                      ...session,
                      outputs: {
                        ...session.outputs,
                        ideas: {
                          ...session.outputs.ideas,
                          selectedIdeaId: ideaId,
                        },
                      },
                    }
                  : session,
              );
            }
            storeRef.current = next;
            setStore(next);
          }
        } catch {
          // Stage errors are written on the chat by executeStage.
        } finally {
          processingIds.current.delete(actionId);
        }
      })();
    }
  }, [store, executeStage, setStore, storeRef]);
}
