import { getVideoSpecsFromUserBrief, parseVideoIntent } from './videoIntent';
import {
  buildScriptTimingModelFromBlueprint,
  formatSecondsAsTimestamp,
  parseTargetLengthToSeconds,
} from './scriptTiming';
import { ProjectBrief, ScriptPackage, ScriptSeries, ScriptSeriesPart, VideoFormat } from '../types';
import type { ScriptTimingModel } from './scriptTiming';

/** Spoken runtime above this → multi-document script series. */
export const SCRIPT_SERIES_SPOKEN_BREAKPOINT_SECONDS = 120;

const SPOKEN_RATIO = 0.88;
const TARGET_PART_SPOKEN_SECONDS = 105;
const MAX_PARTS = 12;
const MIN_PARTS = 2;

export type ScriptSeriesPartPlan = {
  partIndex: number;
  partCount: number;
  id: string;
  title: string;
  startSeconds: number;
  endSeconds: number;
  targetSeconds: number;
  timeRange: string;
  seriesRole: 'opening' | 'middle' | 'closing';
};

function resolveScriptVideoFormat(
  specFormat: string | undefined,
  briefFormat: string | undefined,
  lengthHint: string,
): VideoFormat {
  if (specFormat === 'Long-form' || specFormat === 'Short-form') return specFormat;
  if (briefFormat === 'Long-form' || briefFormat === 'Short-form') return briefFormat;
  return lengthHint.toLowerCase().includes('min') ? 'Long-form' : 'Short-form';
}

export function resolveTargetDurationSeconds(brief: ProjectBrief): number {
  const specs = getVideoSpecsFromUserBrief(brief);
  const lengthLabel = specs.targetLength || brief.targetLength;
  const format = resolveScriptVideoFormat(specs.videoFormat, brief.videoFormat, lengthLabel);
  return parseTargetLengthToSeconds(lengthLabel, format);
}

export function resolveEffectiveScriptBrief(brief: ProjectBrief): ProjectBrief {
  const specs = getVideoSpecsFromUserBrief(brief);
  const targetDurationSeconds = resolveTargetDurationSeconds(brief);
  const format = resolveScriptVideoFormat(
    specs.videoFormat,
    brief.videoFormat,
    targetDurationSeconds > SCRIPT_SERIES_SPOKEN_BREAKPOINT_SECONDS ? '10 min' : '60 sec',
  );

  let targetLength = specs.targetLength || brief.targetLength;
  if (!targetLength.trim() && brief.videoBrief.trim()) {
    const parsed = parseVideoIntent(brief.videoBrief);
    targetLength = parsed.targetLength ?? '';
  }
  if (!targetLength.trim()) {
    targetLength =
      targetDurationSeconds >= 60
        ? `${Math.round(targetDurationSeconds / 60)} min`
        : `${targetDurationSeconds} sec`;
  }

  return {
    ...brief,
    targetLength,
    videoFormat: format,
  };
}

export function shouldUseScriptSeries(targetDurationSeconds: number): boolean {
  const targetSpoken = Math.round(targetDurationSeconds * SPOKEN_RATIO);
  return targetSpoken > SCRIPT_SERIES_SPOKEN_BREAKPOINT_SECONDS;
}

const PART_TITLE_OPEN = ['Cold open', 'Hook & setup'];
const PART_TITLE_MIDDLE = ['Problem & stakes', 'Core story', 'Product depth', 'Proof & demo', 'Insight beat'];
const PART_TITLE_CLOSE = ['Close & CTA'];

function titleForPart(index: number, total: number): string {
  if (index === 0) return PART_TITLE_OPEN[0];
  if (index === total - 1) return PART_TITLE_CLOSE[0];
  return PART_TITLE_MIDDLE[(index - 1) % PART_TITLE_MIDDLE.length];
}

export function planScriptSeriesParts(targetDurationSeconds: number): ScriptSeriesPartPlan[] {
  const targetSpoken = Math.round(targetDurationSeconds * SPOKEN_RATIO);
  const partCount = Math.min(
    MAX_PARTS,
    Math.max(MIN_PARTS, Math.ceil(targetSpoken / TARGET_PART_SPOKEN_SECONDS)),
  );
  const partDuration = Math.round(targetDurationSeconds / partCount);

  let cursor = 0;
  return Array.from({ length: partCount }, (_, index) => {
    const isLast = index === partCount - 1;
    const totalSeconds = isLast ? targetDurationSeconds - cursor : partDuration;
    const startSeconds = cursor;
    const endSeconds = cursor + totalSeconds;
    cursor = endSeconds;

    const seriesRole: ScriptSeriesPartPlan['seriesRole'] =
      index === 0 ? 'opening' : isLast ? 'closing' : 'middle';

    return {
      partIndex: index + 1,
      partCount,
      id: `P${String(index + 1).padStart(2, '0')}`,
      title: titleForPart(index, partCount),
      startSeconds,
      endSeconds,
      targetSeconds: totalSeconds,
      timeRange: `${formatSecondsAsTimestamp(startSeconds)} - ${formatSecondsAsTimestamp(endSeconds)}`,
      seriesRole,
    };
  });
}

const SERIES_OPENING_SECTIONS = [
  { id: '01', title: 'Cold open', fraction: 0.42 },
  { id: '02', title: 'Stakes setup', fraction: 0.58 },
] as const;

const SERIES_MIDDLE_SECTIONS = [
  { id: '01', title: 'Story beat', fraction: 0.52 },
  { id: '02', title: 'Proof beat', fraction: 0.48 },
] as const;

const SERIES_CLOSING_SECTIONS = [
  { id: '01', title: 'Product proof', fraction: 0.58 },
  { id: '02', title: 'Close and CTA', fraction: 0.42 },
] as const;

export function buildPartScopedBrief(brief: ProjectBrief, part: ScriptSeriesPartPlan): ProjectBrief {
  const base = resolveEffectiveScriptBrief(brief);
  const scopeNote = `[Write ONLY Part ${part.partIndex}/${part.partCount}: "${part.title}" (${part.timeRange}). Timestamps start at 0:00 within this part.]`;
  return {
    ...base,
    targetLength: part.timeRange,
    videoFormat: 'Long-form',
    videoBrief: base.videoBrief.trim()
      ? `${scopeNote}\n\n${base.videoBrief.trim()}`
      : scopeNote,
  };
}

/** Turn idea hook directions into speakable on-camera lines. */
export function extractSpeakableHook(hook: string): string {
  const quoted = [...hook.matchAll(/"([^"]+)"/g)].map((match) => match[1].trim()).filter(Boolean);
  if (quoted.length >= 2) {
    return quoted.join(' ');
  }
  if (quoted.length === 1) {
    return quoted[0];
  }

  return hook
    .replace(/^text on screen,?\s*no music:?\s*/i, '')
    .replace(/^open on\s+/i, '')
    .replace(/\.\s*one beat of silence\.?\s*/i, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function extractSpeakableCta(conversionPath: string): string {
  const quoted = conversionPath.match(/"([^"]+)"/);
  if (quoted?.[1]) {
    return quoted[1];
  }
  const firstSentence = conversionPath.split(/[.!?]/).map((s) => s.trim()).find((s) => s.length > 12);
  return firstSentence || 'Book a demo to see how this works for your team.';
}

export function buildScriptTimingModelForPart(
  _brief: ProjectBrief,
  part: ScriptSeriesPartPlan,
): ScriptTimingModel {
  const blueprint =
    part.seriesRole === 'opening'
      ? SERIES_OPENING_SECTIONS
      : part.seriesRole === 'closing'
        ? SERIES_CLOSING_SECTIONS
        : SERIES_MIDDLE_SECTIONS;

  return buildScriptTimingModelFromBlueprint(part.targetSeconds, 'Long-form', blueprint);
}

export function stitchScriptSeriesParts(
  parts: ScriptSeriesPart[],
  brief: ProjectBrief,
  targetDurationSeconds: number,
): ScriptPackage {
  const first = parts[0]?.script;
  const last = parts[parts.length - 1]?.script;
  if (!first) {
    throw new Error('Script series has no parts to stitch.');
  }

  let sectionOffset = 0;
  const sections = parts.flatMap((part) => {
    const mapped = part.script.sections.map((section, index) => ({
      ...section,
      id: `${part.id}-${section.id}`,
      title:
        parts.length > 1 && index === 0
          ? `${part.title} — ${section.title}`
          : section.title,
    }));
    sectionOffset += part.script.sections.length;
    return mapped;
  });

  const spokenWordCount = parts.reduce((sum, part) => sum + part.script.spokenWordCount, 0);
  const estimatedSpokenSeconds = parts.reduce(
    (sum, part) => sum + part.script.estimatedSpokenSeconds,
    0,
  );

  const targetLength =
    resolveEffectiveScriptBrief(brief).targetLength ||
    (targetDurationSeconds >= 60
      ? `${Math.round(targetDurationSeconds / 60)} min`
      : `${targetDurationSeconds} sec`);

  const documentText = parts
    .map(
      (part) =>
        `=== Part ${part.partIndex} of ${part.partCount}: ${part.title} (${part.timeRange}) ===\n\n${part.script.documentText || ''}`,
    )
    .join('\n\n');

  return {
    selectedIdeaId: first.selectedIdeaId,
    selectedIdeaTitle: first.selectedIdeaTitle,
    scriptTitle: first.scriptTitle,
    presenter: first.presenter,
    targetLength,
    documentText,
    targetDurationSeconds,
    spokenWordCount,
    estimatedSpokenSeconds,
    durationFit: 'fit',
    formatLens: first.formatLens,
    narrativeStructure: first.narrativeStructure,
    hook: first.hook,
    cta: last?.cta ?? first.cta,
    readingGuide: first.readingGuide,
    sections,
    overlayText: parts.flatMap((part) => part.script.overlayText),
    visualMoments: Array.from(new Set(parts.flatMap((part) => part.script.visualMoments))),
    editingNotes: Array.from(new Set(parts.flatMap((part) => part.script.editingNotes))),
    sourceAppendix: first.sourceAppendix,
    clipMap: parts.flatMap((part) => part.script.clipMap),
  };
}

export function createScriptSeriesFromParts(
  parts: ScriptSeriesPart[],
  brief: ProjectBrief,
  plannedPartCount?: number,
): ScriptSeries {
  const targetDurationSeconds = resolveTargetDurationSeconds(brief);
  const partCount = plannedPartCount ?? parts.length;
  const complete = parts.length >= partCount && parts.every((p) => p.script.sections.length > 0);
  return {
    mode: partCount > 1 ? 'series' : 'single',
    targetDurationSeconds,
    partCount,
    targetLength: resolveEffectiveScriptBrief(brief).targetLength,
    parts,
    combinedScript: complete
      ? stitchScriptSeriesParts(parts, brief, targetDurationSeconds)
      : undefined,
  };
}

export function createSingleScriptSeries(script: ScriptPackage): ScriptSeries {
  return {
    mode: 'single',
    targetDurationSeconds: script.targetDurationSeconds,
    partCount: 1,
    targetLength: script.targetLength,
    parts: [
      {
        partIndex: 1,
        partCount: 1,
        id: 'P01',
        title: 'Full script',
        timeRange: `00:00 - ${formatSecondsAsTimestamp(script.targetDurationSeconds)}`,
        startSeconds: 0,
        endSeconds: script.targetDurationSeconds,
        script,
      },
    ],
    combinedScript: script,
  };
}
