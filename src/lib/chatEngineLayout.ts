import {
  AssistantMessage,
  ClarificationPayload,
  EngineCheckpointPayload,
  EngineTimelinePayload,
  StepId,
  VisualReferencePayload,
} from '../types';
import { stageLabel, VIDEO_ENGINE_STAGES } from './videoEngine';

export type EngineGate =
  | { type: 'idea_select'; message: AssistantMessage; payload: EngineCheckpointPayload }
  | { type: 'production_clarification'; message: AssistantMessage; payload: ClarificationPayload }
  | { type: 'visual_reference'; message: AssistantMessage; payload: VisualReferencePayload };

export type FeedSegment =
  | { kind: 'message'; message: AssistantMessage }
  | { kind: 'stage_complete_batch'; labels: string[]; id: string }
  | { kind: 'collapsed_engine'; message: AssistantMessage };

const STAGE_MESSAGE_KINDS = new Set([
  'engine_timeline',
  'engine_checkpoint',
  'production_clarification',
  'visual_reference',
]);

export function isStageCompleteNarration(content: string): boolean {
  const trimmed = content.trim();
  return VIDEO_ENGINE_STAGES.some((stage) => trimmed === `${stageLabel(stage)} stage complete.`);
}

export function getLatestEngineTimeline(
  messages: AssistantMessage[],
): { message: AssistantMessage; payload: EngineTimelinePayload } | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.kind === 'engine_timeline' && message.payload) {
      return { message, payload: message.payload as EngineTimelinePayload };
    }
  }
  return null;
}

export function getRunningTimelineStage(payload: EngineTimelinePayload): StepId | null {
  const running = payload.stages.find((stage) => stage.status === 'running');
  return running?.id ?? null;
}

export function getOpenEngineGate(messages: AssistantMessage[]): EngineGate | null {
  for (let i = messages.length - 1; i >= 0; i -= 1) {
    const message = messages[i];
    if (message.kind === 'engine_checkpoint' && message.payload) {
      const payload = message.payload as EngineCheckpointPayload;
      if (!payload.resolved) {
        return { type: 'idea_select', message, payload };
      }
    }
    if (message.kind === 'production_clarification' && message.payload) {
      const payload = message.payload as ClarificationPayload;
      if (!payload.question.answer?.trim()) {
        return { type: 'production_clarification', message, payload };
      }
    }
    if (message.kind === 'visual_reference' && message.payload) {
      const payload = message.payload as VisualReferencePayload;
      if (!payload.resolved) {
        return { type: 'visual_reference', message, payload };
      }
    }
  }
  return null;
}

export function isEngineGateOpen(messages: AssistantMessage[]): boolean {
  return getOpenEngineGate(messages) !== null;
}

/** Legacy sticky strip above chat — disabled; engine UI lives in the feed. */
export function shouldShowEngineStageStrip(_options: {
  isEngineRunning: boolean;
  messages: AssistantMessage[];
}): boolean {
  return false;
}

export function hideMessageFromFeedDuringStage(
  _message: AssistantMessage,
  _stripActive: boolean,
): boolean {
  return false;
}

export function shouldCollapseEngineMessageInFeed(
  message: AssistantMessage,
  _stripActive: boolean,
): boolean {
  if (!message.kind || !STAGE_MESSAGE_KINDS.has(message.kind)) return false;
  if (message.kind === 'engine_timeline') return true;
  if (message.kind === 'engine_checkpoint') {
    return Boolean((message.payload as EngineCheckpointPayload | undefined)?.resolved);
  }
  if (message.kind === 'production_clarification') {
    return Boolean((message.payload as ClarificationPayload | undefined)?.question.answer?.trim());
  }
  if (message.kind === 'visual_reference') {
    return Boolean((message.payload as VisualReferencePayload | undefined)?.resolved);
  }
  return false;
}

export function buildChatFeedSegments(
  messages: AssistantMessage[],
  stripActive: boolean,
): FeedSegment[] {
  const segments: FeedSegment[] = [];
  let stageCompleteBatch: string[] = [];

  const flushBatch = () => {
    if (!stageCompleteBatch.length) return;
    segments.push({
      kind: 'stage_complete_batch',
      labels: [...stageCompleteBatch],
      id: `batch-${stageCompleteBatch.join('-')}`,
    });
    stageCompleteBatch = [];
  };

  for (const message of messages) {
    if (hideMessageFromFeedDuringStage(message, stripActive)) continue;

    if (shouldCollapseEngineMessageInFeed(message, stripActive)) {
      flushBatch();
      segments.push({ kind: 'collapsed_engine', message });
      continue;
    }

    if (isStageCompleteNarration(message.content)) {
      flushBatch();
      segments.push({ kind: 'message', message });
      continue;
    }

    flushBatch();
    segments.push({ kind: 'message', message });
  }

  flushBatch();
  return segments;
}

export const ENGINE_STAGE_SURFACE: Record<
  StepId,
  { rail: string; glow: string; label: string }
> = {
  research: {
    rail: 'from-sky-400/90 via-blue-300/80 to-sky-500/70',
    glow: 'radial-gradient(ellipse 80% 60% at 12% 0%, rgba(131,183,216,0.22), transparent 55%)',
    label: 'Research',
  },
  ideas: {
    rail: 'from-accent via-amber-300/90 to-[#f0c060]/80',
    glow: 'radial-gradient(ellipse 85% 65% at 10% 0%, rgba(217,119,87,0.28), transparent 58%)',
    label: 'Ideas',
  },
  scripts: {
    rail: 'from-accent/90 via-[#e8a84a]/80 to-accent-hover/70',
    glow: 'radial-gradient(ellipse 80% 60% at 14% 0%, rgba(217,119,87,0.18), transparent 55%)',
    label: 'Script',
  },
  visuals: {
    rail: 'from-violet-400/85 via-purple-300/75 to-violet-500/65',
    glow: 'radial-gradient(ellipse 82% 62% at 12% 0%, rgba(167,139,250,0.22), transparent 56%)',
    label: 'Visuals',
  },
  package: {
    rail: 'from-emerald-500/85 via-green-400/75 to-emerald-600/70',
    glow: 'radial-gradient(ellipse 80% 60% at 12% 0%, rgba(85,122,93,0.2), transparent 55%)',
    label: 'Package',
  },
};

export function resolveStripFocusStage(options: {
  isEngineRunning: boolean;
  runningStage: StepId | null;
  openGate: EngineGate | null;
  activeStage: StepId | null;
}): StepId {
  if (options.openGate?.type === 'idea_select') return 'ideas';
  if (options.openGate?.type === 'visual_reference') return 'visuals';
  if (options.runningStage) return options.runningStage;
  if (options.activeStage) return options.activeStage;
  return 'research';
}
