import { stageLabel } from '../videoEngine';
import {
  ClarificationQuestion,
  OpenClawEventPayload,
  OpenClawEventType,
  SpotProject,
  StepId,
  WorkspaceStore,
} from '../../types';

export function buildDeepLink(
  appView: WorkspaceStore['appView'],
  projectId: string,
  chatId?: string,
): string {
  const params = new URLSearchParams();
  params.set('project', projectId);
  if (chatId) params.set('chat', chatId);
  params.set('view', appView === 'studio' && chatId ? 'studio' : appView);
  return `?${params.toString()}`;
}

export function hasUnansweredClarification(questions: ClarificationQuestion[]): boolean {
  return questions.some((q) => !q.answer?.trim());
}

export function buildOpenClawEventPayload(input: {
  event: OpenClawEventType;
  store: WorkspaceStore;
  project: SpotProject;
  chatId?: string;
  chatTitle?: string;
  stage?: StepId;
  extraSummary?: string;
}): OpenClawEventPayload {
  const { event, store, project, chatId, chatTitle, stage, extraSummary } = input;
  const timestamp = new Date().toISOString();
  const deepLink = buildDeepLink(store.appView, project.id, chatId);

  let summary = extraSummary ?? '';

  if (!summary) {
    switch (event) {
      case 'clarification_needed':
        summary = chatId
          ? `Spot needs an answer for **${chatTitle ?? 'this video'}** (${project.title}).`
          : `Spot needs an answer about brand setup for **${project.title}**.`;
        break;
      case 'stage_complete':
        summary = stage
          ? `${stageLabel(stage)} ready for **${chatTitle ?? 'video'}** (${project.title}).`
          : `A pipeline stage finished for **${chatTitle ?? 'video'}** (${project.title}).`;
        break;
      case 'onboarding_complete':
        summary = `Brand setup finished for **${project.title}** — add a video chat when you're ready.`;
        break;
      case 'approval_needed':
        summary = `Spot needs your approval on **${chatTitle ?? 'video'}** (${project.title}).`;
        break;
      case 'pipeline_stuck':
        summary = `Pipeline may be stuck on **${chatTitle ?? 'video'}** (${project.title}).`;
        break;
      case 'error':
        summary = `Spot hit an error on **${chatTitle ?? 'video'}** (${project.title}).`;
        break;
      default:
        summary = `Update for **${project.title}**.`;
    }
  }

  return {
    event,
    timestamp,
    projectId: project.id,
    projectTitle: project.title,
    chatId,
    chatTitle,
    stage,
    deepLink,
    summary,
  };
}

export function openClawEventKey(payload: OpenClawEventPayload): string {
  return [payload.event, payload.projectId, payload.chatId ?? '', payload.stage ?? ''].join(':');
}

export function scanWorkspaceForClarificationEvents(store: WorkspaceStore): OpenClawEventPayload[] {
  const events: OpenClawEventPayload[] = [];

  for (const project of store.projects) {
    if (hasUnansweredClarification(project.pendingClarifications)) {
      events.push(
        buildOpenClawEventPayload({
          event: 'clarification_needed',
          store,
          project,
        }),
      );
    }

    for (const chat of project.chats) {
      if (hasUnansweredClarification(chat.pendingEngineClarifications)) {
        events.push(
          buildOpenClawEventPayload({
            event: 'clarification_needed',
            store,
            project,
            chatId: chat.id,
            chatTitle: chat.title,
          }),
        );
      }
    }
  }

  return events;
}
