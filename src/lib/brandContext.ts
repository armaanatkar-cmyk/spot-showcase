import { applyBrandProfileToBrief } from './brandOnboarding';
import { AssistantMessage, ProductionChat, SpotProject } from '../types';

const ONBOARDING_MESSAGE_KINDS = new Set(['thinking', 'clarification', 'brand_review']);

export function isOnboardingMessage(message: AssistantMessage): boolean {
  if (message.kind && ONBOARDING_MESSAGE_KINDS.has(message.kind)) {
    return true;
  }
  if (
    message.role === 'assistant' &&
    message.content.includes('fresh project') &&
    message.content.includes('learn the brand')
  ) {
    return true;
  }
  return false;
}

export function isBrandGhostChat(chat: ProductionChat): boolean {
  if (!chat.chatMessages.some(isOnboardingMessage)) {
    return false;
  }
  const pipelineIdle = Object.values(chat.pipeline).every((step) => step.status === 'idle');
  const outputsEmpty =
    !chat.outputs ||
    Object.values(chat.outputs).every((value) => value === null || value === undefined);
  return pipelineIdle && outputsEmpty;
}

function isStubOnboardingMessages(messages: AssistantMessage[]): boolean {
  if (messages.length === 0) return true;
  if (messages.length === 1) {
    const content = messages[0]?.content ?? '';
    return content.includes('Brand onboarding is complete') || content.includes('onboarding is complete');
  }
  return false;
}

/** Persist correct onboarding phase when a brand profile already exists. */
export function reconcileOnboardingStatus(project: SpotProject): SpotProject {
  if (!project.brandProfile) return project;

  const pendingClarifications = project.pendingClarifications.filter(
    (question) => !question.answer?.trim(),
  );

  if (pendingClarifications.length > 0) {
    return project.onboardingStatus === 'clarifying'
      ? project
      : { ...project, onboardingStatus: 'clarifying' };
  }

  return project.onboardingStatus === 'complete'
    ? project
    : { ...project, onboardingStatus: 'complete' };
}

/** Move onboarding-only chats into project.onboardingMessages and drop them from chats[]. */
export function repairProjectBrandChats(project: SpotProject): SpotProject {
  const ghostChats = project.chats.filter(isBrandGhostChat);
  if (!ghostChats.length) return project;

  let onboardingMessages = project.onboardingMessages;
  for (const ghost of ghostChats) {
    if (isStubOnboardingMessages(onboardingMessages) || ghost.chatMessages.length > onboardingMessages.length) {
      onboardingMessages = ghost.chatMessages;
    }
  }

  const ghostIds = new Set(ghostChats.map((chat) => chat.id));
  return reconcileOnboardingStatus(
    syncProjectChatsWithBrandProfile({
      ...project,
      onboardingMessages,
      chats: project.chats.filter((chat) => !ghostIds.has(chat.id)),
    }),
  );
}

/** Merge project brand profile into every production chat brief. */
export function syncProjectChatsWithBrandProfile(project: SpotProject): SpotProject {
  if (!project.brandProfile) return project;
  return {
    ...project,
    chats: project.chats.map((chat) => ({
      ...chat,
      brief: applyBrandProfileToBrief(chat.brief, project.brandProfile!, project.title),
    })),
  };
}

export function splitOnboardingMessages(messages: AssistantMessage[]): {
  onboardingMessages: AssistantMessage[];
  productionMessages: AssistantMessage[];
} {
  const onboardingMessages: AssistantMessage[] = [];
  const productionMessages: AssistantMessage[] = [];

  for (const message of messages) {
    if (isOnboardingMessage(message)) {
      onboardingMessages.push(message);
    } else {
      productionMessages.push(message);
    }
  }

  return { onboardingMessages, productionMessages };
}

export function legacyHasProductionActivity(legacy: {
  pipeline: ProductionChat['pipeline'];
  outputs: ProductionChat['outputs'];
}): boolean {
  if (legacy.outputs && Object.keys(legacy.outputs).length > 0) {
    return Object.values(legacy.outputs).some((value) => value !== null && value !== undefined);
  }
  return Object.values(legacy.pipeline).some((step) => step.status !== 'idle');
}
