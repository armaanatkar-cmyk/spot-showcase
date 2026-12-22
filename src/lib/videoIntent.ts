import { AssistantMessage, ProjectBrief, VideoFormat, VideoPlatform } from '../types';
import { VIDEO_PLATFORM_OPTIONS } from '../config';

export type ParsedVideoIntent = {
  targetPlatform?: VideoPlatform;
  videoFormat?: VideoFormat;
  businessObjective?: string;
  targetLength?: string;
  videoIntentNote: string;
};

function detectPlatform(text: string): VideoPlatform | undefined {
  if (/\blinked[\s-]?in\b/i.test(text)) return 'LinkedIn';
  if (/\btik\s*tok\b/i.test(text)) return 'TikTok';
  if (/\binstagram\b/i.test(text) || /\breels\b/i.test(text)) return 'Instagram Reels';
  if (/\byoutube\s+shorts?\b/i.test(text) || (/\bshorts\b/i.test(text) && /\byoutube\b/i.test(text))) {
    return 'YouTube Shorts';
  }
  if (/\byoutube\b/i.test(text)) return 'YouTube';
  return undefined;
}

function detectGoals(text: string): string[] {
  const goals: string[] = [];
  if (/\bbrand\s*awareness\b/i.test(text)) goals.push('Brand awareness');
  if (/\bcuriosity\b/i.test(text)) goals.push('Curiosity');
  if (/\bleads?\b/i.test(text) || /\bsign[\s-]?ups?\b/i.test(text)) goals.push('Leads');
  if (/\bconversions?\b/i.test(text)) goals.push('Conversions');
  if (/\bengagement\b/i.test(text)) goals.push('Engagement');
  return goals;
}

function detectFormat(text: string, platform?: VideoPlatform): VideoFormat | undefined {
  if (/\blong[\s-]?form\b/i.test(text)) return 'Long-form';
  if (/\bshort[\s-]?form\b/i.test(text)) return 'Short-form';
  if (platform === 'YouTube Shorts' || platform === 'TikTok' || platform === 'Instagram Reels') {
    return 'Short-form';
  }
  if (platform === 'LinkedIn') return 'Short-form';
  return undefined;
}

function detectLength(text: string): string | undefined {
  const match = text.match(/\b(\d+)\s*(sec(?:onds?)?|s|min(?:utes?)?|m)\b/i);
  if (!match) return undefined;
  const num = Number.parseInt(match[1], 10);
  const unit = match[2].toLowerCase();
  if (unit.startsWith('min') || unit === 'm') {
    return `${num} min`;
  }
  if (num <= 15) return '15 sec';
  if (num <= 30) return '30 sec';
  if (num <= 45) return '45 sec';
  if (num <= 60) return '60 sec';
  if (num <= 90) return '90 sec';
  return undefined;
}

/** Platform/format/length/goal inferred ONLY from the user's videoBrief text — never from legacy structured fields. */
export function getVideoSpecsFromUserBrief(brief: ProjectBrief) {
  if (!brief.videoBrief.trim()) {
    return {
      targetPlatform: '' as VideoPlatform | '',
      videoFormat: '' as VideoFormat | '',
      targetLength: '',
      businessObjective: '',
    };
  }
  const intent = parseVideoIntent(brief.videoBrief);
  return {
    targetPlatform: intent.targetPlatform ?? '',
    videoFormat: intent.videoFormat ?? '',
    targetLength: intent.targetLength ?? '',
    businessObjective: intent.businessObjective ?? '',
  };
}

export function parseVideoIntent(text: string): ParsedVideoIntent {
  const videoIntentNote = text.trim();
  if (!videoIntentNote) return { videoIntentNote: '' };

  const targetPlatform = detectPlatform(videoIntentNote);
  const goals = detectGoals(videoIntentNote);
  const videoFormat = detectFormat(videoIntentNote, targetPlatform);
  const targetLength = detectLength(videoIntentNote);

  return {
    targetPlatform,
    videoFormat,
    businessObjective: goals.length ? goals.join(' + ') : undefined,
    targetLength,
    videoIntentNote,
  };
}

/**
 * The video production field is the only user-authored brief.
 * Do not copy parsed platform/format/length into structured fields — those leak into AI prompts.
 */
export function applyVideoIntentToBrief(brief: ProjectBrief, intent: ParsedVideoIntent): ProjectBrief {
  if (!intent.videoIntentNote) return brief;
  return { ...brief, videoBrief: intent.videoIntentNote };
}

/** Drop legacy structured fields so stale TikTok/60-sec values cannot reach the pipeline. */
export function clearStructuredVideoFields(brief: ProjectBrief): ProjectBrief {
  return {
    ...brief,
    targetPlatform: '',
    videoFormat: '',
    targetLength: '',
    businessObjective: '',
    briefSnapshot: '',
  };
}

/**
 * Remove platform/duration claims from AI text unless the user wrote them in videoBrief.
 */
export function alignTextToUserBrief(text: string, videoBrief: string): string {
  if (!text.trim()) return text;
  const briefLower = videoBrief.toLowerCase();
  let result = text;

  for (const platform of VIDEO_PLATFORM_OPTIONS) {
    if (platform === 'Other') continue;
    const inBrief = briefLower.includes(platform.toLowerCase());
    if (!inBrief) {
      const pattern = platform.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      result = result.replace(new RegExp(`\\b${pattern}\\b`, 'gi'), 'this video');
    }
  }

  if (!/\btik\s*tok\b/i.test(briefLower)) {
    result = result.replace(/\btik\s*tok\b/gi, 'this video');
  }

  const briefMentionsDuration =
    /\b\d+\s*[-]?\s*(?:sec(?:onds?)?|s|min(?:utes?)?|m)\b/i.test(videoBrief) ||
    /\b\d{2,3}\b/.test(videoBrief);
  if (!briefMentionsDuration) {
    result = result
      .replace(/\b\d+[\s-]?sec(?:ond)?s?\b/gi, '')
      .replace(/\b\d+[\s-]?second\b/gi, '')
      .replace(/\s{2,}/g, ' ')
      .replace(/\s+([,.?!])/g, '$1')
      .trim();
  }

  return result;
}

/** @deprecated Structured fields are not synced from brand context — only videoBrief is authoritative. */
export function syncBriefFromVideoIntentText(brief: ProjectBrief): ProjectBrief {
  return clearStructuredVideoFields(brief);
}

/**
 * The production-engine field (`brief.videoBrief`) is authoritative.
 * If it was never persisted, recover the latest user message after the engine welcome card.
 */
export function resolveAuthoritativeVideoBrief(
  brief: ProjectBrief,
  chatMessages: AssistantMessage[] = [],
): string {
  if (brief.videoBrief.trim()) return brief.videoBrief.trim();

  let welcomeIndex = -1;
  for (let i = chatMessages.length - 1; i >= 0; i -= 1) {
    if (chatMessages[i]?.kind === 'engine_welcome') {
      welcomeIndex = i;
      break;
    }
  }
  const searchFrom = welcomeIndex >= 0 ? chatMessages.slice(welcomeIndex + 1) : chatMessages;
  const userIntent = searchFrom.find((message) => message.role === 'user' && message.content.trim());
  return userIntent?.content.trim() ?? '';
}

export function ensureBriefHasVideoIntent(
  brief: ProjectBrief,
  chatMessages: AssistantMessage[] = [],
): ProjectBrief {
  const resolved = resolveAuthoritativeVideoBrief(brief, chatMessages);
  if (!resolved || resolved === brief.videoBrief.trim()) return brief;
  return applyVideoIntentToBrief(clearStructuredVideoFields(brief), parseVideoIntent(resolved));
}

/** Reject check-in questions that assume a different video topic than the user's brief. */
export function isQuestionOffBrief(question: string, videoBrief: string): boolean {
  if (!videoBrief.trim() || !question.trim()) return false;

  const briefLower = videoBrief.toLowerCase();
  const questionLower = question.toLowerCase();

  const aboutMatch = questionLower.match(
    /(?:this video is (?:for|about)|video is about|focused on|covering)\s+([^?.!—–-]+)/i,
  );
  if (aboutMatch) {
    const claimed = aboutMatch[1]
      .replace(/['"]/g, '')
      .replace(/\b(the|new|feature|product)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (claimed.length >= 4) {
      const tokens = claimed.split(' ').filter((t) => t.length >= 4);
      const matchesBrief = tokens.some((token) => briefLower.includes(token));
      if (tokens.length > 0 && !matchesBrief) return true;
    }
  }

  if (/\bmagic\s*moments?\b/i.test(questionLower) && !/\bmagic\s*moments?\b/i.test(briefLower)) {
    return true;
  }

  return false;
}
