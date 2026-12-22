import { Dispatch, SetStateAction, useEffect, useRef } from 'react';
import {
  OpenClawEventPayload,
  SpotProject,
  StepId,
  WorkspaceStore,
} from '../types';
import { buildOpenClawEventPayload, openClawEventKey, scanWorkspaceForClarificationEvents } from '../lib/openclaw/events';
import { notifyOpenClaw } from '../lib/openclaw/notify';
import { scanStuckPipelineEvents } from '../lib/openclaw/pending';
import { isOpenClawActive } from '../lib/openclaw/connection';

type EmitOptions = {
  project: SpotProject;
  chatId?: string;
  chatTitle?: string;
  stage?: StepId;
};

export function useOpenClawNotifications(
  store: WorkspaceStore,
  setStore: Dispatch<SetStateAction<WorkspaceStore>>,
) {
  const storeRef = useRef(store);
  const clarFingerprintRef = useRef('');
  const stuckKeysRef = useRef(new Set<string>());

  storeRef.current = store;

  async function emit(
    event: OpenClawEventPayload['event'],
    options: EmitOptions,
    extraSummary?: string,
  ) {
    const current = storeRef.current;
    const payload = buildOpenClawEventPayload({
      event,
      store: current,
      project: options.project,
      chatId: options.chatId,
      chatTitle: options.chatTitle,
      stage: options.stage,
      extraSummary,
    });

    const next = await notifyOpenClaw(current, payload);
    storeRef.current = next;
    setStore(next);
  }

  const onboardingStatusRef = useRef<Record<string, string>>({});

  useEffect(() => {
    void (async () => {
      let next = storeRef.current;
      let changed = false;

      for (const project of store.projects) {
        const prev = onboardingStatusRef.current[project.id];
        if (prev !== 'complete' && project.onboardingStatus === 'complete') {
          const payload = buildOpenClawEventPayload({
            event: 'onboarding_complete',
            store: next,
            project,
          });
          next = await notifyOpenClaw(next, payload);
          changed = true;
        }
        onboardingStatusRef.current[project.id] = project.onboardingStatus;
      }

      if (changed) {
        storeRef.current = next;
        setStore(next);
      }
    })();
  }, [store.projects, setStore]);

  useEffect(() => {
    const clarificationEvents = scanWorkspaceForClarificationEvents(store);
    const fingerprint = clarificationEvents.map((e) => `${e.projectId}:${e.chatId ?? 'brand'}`).sort().join('|');

    if (!fingerprint || fingerprint === clarFingerprintRef.current) {
      return;
    }

    clarFingerprintRef.current = fingerprint;

    void (async () => {
      let next = storeRef.current;
      for (const payload of clarificationEvents) {
        next = await notifyOpenClaw(next, payload);
      }
      storeRef.current = next;
      setStore(next);
    })();
  }, [store.projects, setStore]);

  useEffect(() => {
    if (!isOpenClawActive(store.openClawConnection)) return;
    if (store.openClawConnection.notifyOn.pipeline_stuck === false) return;

    void (async () => {
      let next = storeRef.current;
      let changed = false;

      for (const item of scanStuckPipelineEvents(store)) {
        const payload = buildOpenClawEventPayload({
          event: 'pipeline_stuck',
          store: next,
          project: item.project,
          chatId: item.chatId,
          chatTitle: item.chatTitle,
          stage: item.stage,
          extraSummary: `Pipeline stage "${item.stage}" has been running since ${new Date(item.startedAt).toLocaleString()} on **${item.chatTitle}** (${item.project.title}).`,
        });
        const key = openClawEventKey(payload);
        if (stuckKeysRef.current.has(key)) continue;
        stuckKeysRef.current.add(key);
        next = await notifyOpenClaw(next, payload);
        changed = true;
      }

      if (changed) {
        storeRef.current = next;
        setStore(next);
      }
    })();
  }, [store.projects, store.openClawConnection, setStore]);

  useEffect(() => {
    if (!isOpenClawActive(store.openClawConnection)) {
      stuckKeysRef.current.clear();
    }
  }, [store.openClawConnection.mode]);

  return { emitOpenClawEvent: emit };
}
