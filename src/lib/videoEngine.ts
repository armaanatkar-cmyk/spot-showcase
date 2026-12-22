import { formatBrandProfileForPrompt } from './brandOnboarding';
import { requestStructuredObject } from './openrouter';
import {
  ClarificationQuestion,
  ClientWorkspace,
  EngineTimelinePayload,
  EngineTimelineStage,
  StepId,
  VideoPlatform,
} from '../types';
import {
  alignTextToUserBrief,
  ensureBriefHasVideoIntent,
  isQuestionOffBrief,
  resolveAuthoritativeVideoBrief,
} from './videoIntent';
import { DEFAULT_MODELS, VIDEO_PLATFORM_OPTIONS } from '../config';

export const VIDEO_ENGINE_STAGES: StepId[] = ['research', 'ideas', 'scripts', 'visuals', 'package'];

const STAGE_LABELS: Record<StepId, string> = {
  research: 'Research',
  ideas: 'Ideas',
  scripts: 'Script',
  visuals: 'Visuals',
  package: 'Package',
};

export function stageLabel(stage: StepId): string {
  return STAGE_LABELS[stage] ?? stage;
}

export function createInitialEngineTimeline(): EngineTimelinePayload {
  return { stages: [] };
}

export function ensureEngineTimelineStage(
  payload: EngineTimelinePayload,
  stageId: StepId,
  status: EngineTimelineStage['status'],
  detail?: string,
): EngineTimelinePayload {
  if (payload.stages.some((stage) => stage.id === stageId)) {
    return patchEngineTimeline(payload, stageId, status, detail);
  }
  return {
    stages: [
      ...payload.stages,
      {
        id: stageId,
        label: STAGE_LABELS[stageId],
        status,
        detail,
      },
    ],
  };
}

export function patchEngineTimeline(
  payload: EngineTimelinePayload,
  stageId: StepId,
  status: EngineTimelineStage['status'],
  detail?: string,
): EngineTimelinePayload {
  return {
    stages: payload.stages.map((stage) => {
      if (stage.id !== stageId) return stage;
      const nextDetail =
        detail !== undefined ? detail : status === 'running' ? undefined : stage.detail;
      return { ...stage, status, detail: nextDetail };
    }),
  };
}

type ClarificationResult = {
  needed: boolean;
  question?: {
    id: string;
    question: string;
    field: string;
    options: string[];
  };
};

function normalizeClarificationQuestion(question: string, platform: VideoPlatform | ''): string {
  if (!platform) return question;
  let normalized = question;
  for (const other of VIDEO_PLATFORM_OPTIONS) {
    if (other === platform || other === 'Other') continue;
    const pattern = other.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    normalized = normalized.replace(new RegExp(`\\b${pattern}\\b`, 'gi'), platform);
  }
  if (platform !== 'TikTok') {
    normalized = normalized.replace(/\btik\s*tok\b/gi, platform);
  }
  return normalized;
}

/**
 * Normalise a saved clarification question for display using the current brief platform.
 * If a platform is set, replaces any stale platform names with the current one.
 * If no platform is set, strips all platform names out entirely (replaces with "this video").
 */
export function normalizeClarificationQuestionForDisplay(
  question: string,
  platform: VideoPlatform | '',
): string {
  if (platform) {
    return normalizeClarificationQuestion(question, platform);
  }
  // No platform set — strip any platform name so stale ones don't bleed through
  let normalized = question;
  for (const p of VIDEO_PLATFORM_OPTIONS) {
    if (p === 'Other') continue;
    const pattern = p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    normalized = normalized.replace(new RegExp(`\\b${pattern}\\b`, 'gi'), 'this video');
  }
  normalized = normalized.replace(/\btik\s*tok\b/gi, 'this video');
  return normalized;
}

export async function maybeGenerateProductionClarification(
  stage: StepId,
  client: ClientWorkspace,
  projectTitle: string,
  questionsAsked: number,
): Promise<ClarificationQuestion | null> {
  if (questionsAsked >= 3) return null;
  if (!['research', 'ideas', 'scripts'].includes(stage)) return null;

  const brief = ensureBriefHasVideoIntent(client.brief, client.chatMessages);
  const videoBrief = resolveAuthoritativeVideoBrief(brief, client.chatMessages);
  if (!videoBrief.trim()) return null;

  const brandBlock = formatBrandProfileForPrompt(client.brandProfile, projectTitle, client.brandNotes);
  const ideasSummary =
    client.outputs.ideas?.ideas
      .slice(0, 3)
      .map((idea, index) => `${index + 1}. ${idea.title}: ${idea.angle}`)
      .join('\n') ?? '';

  const result = await requestStructuredObject<ClarificationResult>(
    {
      model: DEFAULT_MODELS.assistant,
      max_completion_tokens: 500,
      messages: [
        {
          role: 'user',
          content: `You are Spot's video production engine. The "${stageLabel(stage)}" stage just finished.

The user's video production engine brief below is the ONLY topic for this video. Treat it as the single source of truth for what this video is about.

CRITICAL — ignore stale context:
- Project brand notes, old chats, and research outputs may mention OTHER products or features (e.g. "Magic Moments"). This video is ONLY about what the user wrote in their brief below.
- If the brief says "mini CRM", do NOT ask about Magic Moments or any other feature unless the user wrote it in the brief.
- Strategy, research, and ideas stages may mention platforms or features the user did not request. IGNORE those unless the same words appear in the user's brief below.

Do NOT assume any platform, format, length, goal, or product feature that the user did not write in their brief.

USER'S VIDEO BRIEF (verbatim — sole authority for what this video covers):
"""
${videoBrief}
"""

${brandBlock ? `${brandBlock}\n(Use brand context only for tone and audience — not to change what this video is about.)\n` : ''}

${stage === 'ideas' && ideasSummary ? `Ideas generated (only reference ideas that match the user's brief above):\n${ideasSummary}` : ''}

Decide if ONE quick clarification question would materially improve the NEXT stage.
Only ask if something important for THIS VIDEO is missing or ambiguous (angle, hook, CTA, audience slice, tone for this piece).
Frame the question around the subject in the user's brief — never a different feature from brand notes or past chats.
Do NOT ask what the company does if brand context exists.
Do NOT ask if the brief is already specific enough.
Do NOT mention any platform name (TikTok, Instagram, YouTube, LinkedIn, etc.), format, or length unless the user explicitly wrote it in their brief above.

Return JSON: { "needed": true/false, "question": { "id", "question", "field", "options" } }
If needed, options must be 3-4 specific choices plus final "Something else…"`,
        },
      ],
    },
    {
      name: 'production_clarification',
      schema: {
        type: 'object',
        properties: {
          needed: { type: 'boolean' },
          question: {
            type: 'object',
            properties: {
              id: { type: 'string' },
              question: { type: 'string' },
              field: { type: 'string' },
              options: { type: 'array', items: { type: 'string' } },
            },
            required: ['id', 'question', 'field', 'options'],
            additionalProperties: false,
          },
        },
        required: ['needed'],
        additionalProperties: false,
      },
    },
  );

  if (!result.needed || !result.question) return null;

  const options = result.question.options?.length
    ? result.question.options
    : ['Use your best judgment', 'Something else…'];

  if (!options.some((o) => /something else/i.test(o))) {
    options.push('Something else…');
  }

  const rawQuestion = result.question.question;
  const alignedQuestion = alignTextToUserBrief(rawQuestion, videoBrief);

  if (isQuestionOffBrief(alignedQuestion, videoBrief)) {
    return null;
  }

  return {
    id: result.question.id || crypto.randomUUID(),
    question: alignedQuestion,
    field: result.question.field,
    options: options.map((o) => alignTextToUserBrief(o, videoBrief)),
  };
}

export function applyClarificationToBrief(
  brief: ClientWorkspace['brief'],
  question: ClarificationQuestion,
): ClientWorkspace['brief'] {
  const answer = question.answer === 'Something else…' ? question.otherText?.trim() : question.answer?.trim();
  if (!answer) return brief;

  const field = question.field.toLowerCase();
  const next = { ...brief, pastedContext: `${brief.pastedContext}\n\n[${question.field}]: ${answer}`.trim() };

  if (field.includes('platform')) next.targetPlatform = answer as typeof brief.targetPlatform;
  if (field.includes('goal') || field.includes('objective')) next.businessObjective = answer;
  if (field.includes('angle') || field.includes('hook')) next.pastedContext = `${next.pastedContext}\nVideo angle: ${answer}`;
  if (field.includes('audience') || field.includes('icp')) next.icp = answer;
  if (field.includes('cta')) next.pastedContext = `${next.pastedContext}\nCTA: ${answer}`;

  return next;
}
