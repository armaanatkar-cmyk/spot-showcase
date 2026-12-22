import { getVideoSpecsFromUserBrief, parseVideoIntent } from './videoIntent';
import { ProjectBrief, ScriptDurationFit, ScriptPackage, ScriptSection, VideoFormat } from '../types';

export type SectionTimingPlan = {
  id: string;
  title: string;
  timeRange: string;
  startSeconds: number;
  endSeconds: number;
  totalSeconds: number;
  targetSeconds: number;
  minWords: number;
  maxWords: number;
};

export type ScriptTimingModel = {
  targetDurationSeconds: number;
  targetSpokenSeconds: number;
  minSpokenSeconds: number;
  maxSpokenSeconds: number;
  spokenWordBudget: { min: number; max: number };
  wpm: number;
  hookMaxWords: number;
  ctaMaxWords: number;
  sectionPlans: SectionTimingPlan[];
};

export type ScriptTimingAnalysis = {
  spokenWordCount: number;
  estimatedSpokenSeconds: number;
  targetDurationSeconds: number;
  durationFit: ScriptDurationFit;
  sections: ScriptSection[];
};

const SHORT_WPM = 150;
const LONG_WPM = 135;
const SHORT_TOLERANCE = 0.1;
const LONG_TOLERANCE = 0.12;

const SHORT_SECTION_PLAN = [
  { id: '01', title: 'Hook', fraction: 0.14 },
  { id: '02', title: 'Pain and Pattern', fraction: 0.28 },
  { id: '03', title: 'Insight and Proof', fraction: 0.32 },
  { id: '04', title: 'Close and CTA', fraction: 0.26 },
] as const;

const LONG_SECTION_PLAN = [
  { id: '01', title: 'Hook - Cold Open', fraction: 0.12 },
  { id: '02', title: 'The Problem', fraction: 0.2 },
  { id: '03', title: 'The Reframe', fraction: 0.22 },
  { id: '04', title: 'Proof and Product', fraction: 0.28 },
  { id: '05', title: 'Close and CTA', fraction: 0.18 },
] as const;

export function parseTargetLengthToSeconds(targetLength: string, videoFormat: VideoFormat): number {
  const normalized = targetLength.trim().toLowerCase();
  const fallback = videoFormat === 'Long-form' ? 300 : 60;

  if (!normalized || normalized === 'custom') {
    return fallback;
  }

  const clockRangeMatch = normalized.match(/^(\d+:\d{2})\s*[-–]\s*(\d+:\d{2})$/);
  if (clockRangeMatch) {
    const end = parseTimestampToSeconds(clockRangeMatch[2]);
    if (end != null) return end;
  }

  const rangeMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(sec|second|seconds|min|minute|minutes)\s*[-–]\s*(\d+(?:\.\d+)?)\s*(sec|second|seconds|min|minute|minutes)?/i);
  if (rangeMatch) {
    const first = convertUnitToSeconds(Number(rangeMatch[1]), rangeMatch[2] || 'sec');
    const second = convertUnitToSeconds(Number(rangeMatch[3]), rangeMatch[4] || rangeMatch[2] || 'sec');
    return Math.round((first + second) / 2);
  }

  const simpleMatch = normalized.match(/(\d+(?:\.\d+)?)\s*(sec|second|seconds|min|minute|minutes)/i);
  if (simpleMatch) {
    return convertUnitToSeconds(Number(simpleMatch[1]), simpleMatch[2]);
  }

  const compactMatch = normalized.match(/^(\d+(?:\.\d+)?)(s|m)$/i);
  if (compactMatch) {
    return convertUnitToSeconds(Number(compactMatch[1]), compactMatch[2] === 'm' ? 'min' : 'sec');
  }

  return fallback;
}

export function estimateSpeechDuration(wordCount: number, wpm: number): number {
  if (!wordCount || !wpm) return 0;
  return (wordCount / wpm) * 60;
}

function effectiveBriefTiming(brief: Pick<ProjectBrief, 'videoFormat' | 'targetLength' | 'videoBrief'>) {
  const full = brief as ProjectBrief;
  const specs = getVideoSpecsFromUserBrief(full);
  let targetLength = specs.targetLength || brief.targetLength || '';
  const rawFormat = specs.videoFormat || brief.videoFormat;
  const videoFormat: VideoFormat =
    rawFormat === 'Long-form' || rawFormat === 'Short-form'
      ? rawFormat
      : targetLength.toLowerCase().includes('min')
        ? 'Long-form'
        : 'Short-form';
  if (!targetLength.trim() && brief.videoBrief?.trim()) {
    targetLength = parseVideoIntent(brief.videoBrief).targetLength ?? targetLength;
  }
  return { targetLength, videoFormat };
}

type SectionBlueprint = ReadonlyArray<{ id: string; title: string; fraction: number }>;

export function buildScriptTimingModelFromBlueprint(
  targetDurationSeconds: number,
  videoFormat: VideoFormat,
  sectionBlueprint: SectionBlueprint,
): ScriptTimingModel {
  const isLongForm = videoFormat === 'Long-form';
  const wpm = isLongForm ? LONG_WPM : SHORT_WPM;
  const tolerance = isLongForm ? LONG_TOLERANCE : SHORT_TOLERANCE;
  const spokenRatio = isLongForm ? 0.88 : 0.82;
  const targetSpokenSeconds = Math.max(10, Math.round(targetDurationSeconds * spokenRatio));
  const minSpokenSeconds = Math.round(targetSpokenSeconds * (1 - tolerance));
  const maxSpokenSeconds = Math.round(targetSpokenSeconds * (1 + tolerance));

  let cursor = 0;
  const sectionPlans = sectionBlueprint.map((section, index) => {
    const totalSeconds =
      index === sectionBlueprint.length - 1
        ? targetDurationSeconds - cursor
        : Math.max(4, Math.round(targetDurationSeconds * section.fraction));
    const startSeconds = cursor;
    const endSeconds = cursor + totalSeconds;
    cursor = endSeconds;
    const targetSeconds = Math.max(3, Math.round(totalSeconds * spokenRatio));
    const minWords = Math.max(10, Math.round((targetSeconds / 60) * (wpm - 5)));
    const maxWords = Math.max(minWords + 4, Math.round((targetSeconds / 60) * (wpm + 5)));

    return {
      id: section.id,
      title: section.title,
      timeRange: `${formatSecondsAsTimestamp(startSeconds)} - ${formatSecondsAsTimestamp(endSeconds)}`,
      startSeconds,
      endSeconds,
      totalSeconds,
      targetSeconds,
      minWords,
      maxWords,
    };
  });

  return {
    targetDurationSeconds,
    targetSpokenSeconds,
    minSpokenSeconds,
    maxSpokenSeconds,
    spokenWordBudget: {
      min: Math.round((minSpokenSeconds / 60) * (wpm - 5)),
      max: Math.round((maxSpokenSeconds / 60) * (wpm + 5)),
    },
    wpm,
    hookMaxWords: sectionPlans[0]?.maxWords ?? 20,
    ctaMaxWords: sectionPlans[sectionPlans.length - 1]?.maxWords ?? 32,
    sectionPlans,
  };
}

export function buildScriptTimingModel(
  brief: Pick<ProjectBrief, 'videoFormat' | 'targetLength' | 'videoBrief'>,
): ScriptTimingModel {
  const { targetLength, videoFormat } = effectiveBriefTiming(brief);
  const targetDurationSeconds = parseTargetLengthToSeconds(targetLength, videoFormat);
  const sectionBlueprint = videoFormat === 'Long-form' ? LONG_SECTION_PLAN : SHORT_SECTION_PLAN;
  return buildScriptTimingModelFromBlueprint(targetDurationSeconds, videoFormat, sectionBlueprint);
}

export function parseTimeRangeEndSeconds(timeRange: string): number | null {
  const match = timeRange.match(/(\d+:\d{2})\s*[-–]\s*(\d+:\d{2})/);
  if (!match) return null;
  const end = parseTimestampToSeconds(match[2]);
  return end;
}

export function analyzeScriptTiming(
  script: Pick<ScriptPackage, 'targetLength' | 'sections'>,
  brief: Pick<ProjectBrief, 'videoFormat' | 'targetLength' | 'videoBrief'>,
  timingModel?: ScriptTimingModel,
): ScriptTimingAnalysis {
  const model = timingModel ?? buildScriptTimingModel(brief);
  const sections = script.sections.map((section, index) => {
    const plan = model.sectionPlans[index];
    const targetSeconds =
      parseTimeRangeToSeconds(section.timeRange) ??
      plan?.targetSeconds ??
      0;
    const spokenWordCount = countSpokenWords(section);
    const estimatedSpokenSeconds = Math.round(estimateSpeechDuration(spokenWordCount, model.wpm));
    const durationFit = classifyDurationFit(
      estimatedSpokenSeconds,
      plan?.targetSeconds ?? targetSeconds,
      brief.videoFormat === 'Long-form' ? 0.28 : 0.35,
    );

    return {
      ...section,
      targetSeconds: plan?.targetSeconds ?? targetSeconds,
      spokenWordCount,
      estimatedSpokenSeconds,
      durationFit,
    };
  });

  const spokenWordCount = sections.reduce((total, section) => total + (section.spokenWordCount ?? 0), 0);
  const estimatedSpokenSeconds = Math.round(estimateSpeechDuration(spokenWordCount, model.wpm));

  return {
    sections,
    spokenWordCount,
    estimatedSpokenSeconds,
    targetDurationSeconds: model.targetDurationSeconds,
    durationFit: classifyDurationFit(estimatedSpokenSeconds, model.targetSpokenSeconds, brief.videoFormat === 'Long-form' ? LONG_TOLERANCE : SHORT_TOLERANCE),
  };
}

export function validateScriptDialogue(
  script: Pick<ScriptPackage, 'hook' | 'cta' | 'sections' | 'targetLength'>,
  brief: Pick<ProjectBrief, 'videoFormat' | 'targetLength' | 'videoBrief'>,
  timingModel?: ScriptTimingModel,
): string[] {
  const errors: string[] = [];
  const model = timingModel ?? buildScriptTimingModel(brief);
  const analysis = analyzeScriptTiming(script, brief, timingModel);

  if (analysis.durationFit === 'short') {
    errors.push(`The spoken script is too short for the requested ${brief.targetLength}. Add more real dialogue so the spoken runtime lands closer to ${model.targetSpokenSeconds} seconds.`);
  }
  if (analysis.durationFit === 'long') {
    errors.push(`The spoken script is too long for the requested ${brief.targetLength}. Cut dialogue until the spoken runtime lands closer to ${model.targetSpokenSeconds} seconds.`);
  }

  analysis.sections.forEach((section, index) => {
    const spokenBlocks = section.blocks.filter((block) => block.type === 'spoken');
    if (!spokenBlocks.length) {
      errors.push(`Section ${index + 1} is missing a real YOU SAY THIS block.`);
      return;
    }

    if (!parseTimeRangeToSeconds(section.timeRange)) {
      errors.push(`Section ${index + 1} needs a valid time range so Spot can match the script to the target length.`);
    }

    for (const block of spokenBlocks) {
      const normalized = block.content.trim();
      if (hasInstructionalLanguage(normalized)) {
        errors.push(`Section ${index + 1} still contains instruction-style language instead of spoken dialogue.`);
        break;
      }

      if (/\[[^\]]+\]/.test(normalized)) {
        errors.push(`Section ${index + 1} contains placeholder text inside a spoken block.`);
        break;
      }
    }

    if (section.durationFit === 'short') {
      errors.push(`Section ${index + 1} is underwritten for its time range.`);
    }
    if (section.durationFit === 'long') {
      errors.push(`Section ${index + 1} is overwritten for its time range.`);
    }
  });

  if (countWords(script.hook) > model.hookMaxWords + 6) {
    errors.push('The hook is too long to land cleanly in the opening beat.');
  }

  if (hasInstructionalLanguage(script.hook)) {
    errors.push('The hook still sounds like an instruction, not a spoken opening line.');
  }

  if (hasInstructionalLanguage(script.cta)) {
    errors.push('The CTA still sounds like a summary or instruction, not a spoken close.');
  }

  return Array.from(new Set(errors));
}

export function countWords(text: string): number {
  const matches = text.match(/[A-Za-z0-9']+/g);
  return matches ? matches.length : 0;
}

export function parseTimeRangeToSeconds(timeRange: string): number | null {
  const match = timeRange.match(/(\d+:\d{2})\s*[-–]\s*(\d+:\d{2})/);
  if (!match) {
    return null;
  }

  const start = parseTimestampToSeconds(match[1]);
  const end = parseTimestampToSeconds(match[2]);
  if (start == null || end == null || end <= start) {
    return null;
  }

  return end - start;
}

function parseTimestampToSeconds(value: string): number | null {
  const match = value.match(/^(\d+):(\d{2})$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function formatSecondsAsTimestamp(totalSeconds: number) {
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function convertUnitToSeconds(value: number, unit: string) {
  return /min/i.test(unit) ? Math.round(value * 60) : Math.round(value);
}

function countSpokenWords(section: ScriptSection) {
  return section.blocks
    .filter((block) => block.type === 'spoken')
    .reduce((total, block) => total + countWords(block.content), 0);
}

function classifyDurationFit(actualSeconds: number, targetSeconds: number, tolerance: number): ScriptDurationFit {
  if (!targetSeconds) return 'fit';
  if (actualSeconds < targetSeconds * (1 - tolerance)) return 'short';
  if (actualSeconds > targetSeconds * (1 + tolerance)) return 'long';
  return 'fit';
}

function hasInstructionalLanguage(text: string) {
  const normalized = text.toLowerCase().replace(/\s+/g, ' ').trim();
  const bannedPhrases = [
    'walk through',
    'talk about',
    'name the real cost',
    'explain why',
    'close with',
    'show why',
    'describe how',
    'mention that',
    'recreate the exact moment',
    'end card:',
    'phone screen recording',
    'screen recording.',
    'slack thread titled',
    'workflow automation platform',
    'b-roll',
    'broll',
    'stat card',
    'live demo',
    'overlay text',
    'editing notes',
    'clip map',
    'cutaway',
  ];

  if (bannedPhrases.some((phrase) => normalized.includes(phrase))) {
    return true;
  }

  const firstSentence = normalized.split(/[.!?]/)[0]?.trim() || normalized;
  const sceneDescriptionStarts = [
    'screen recording',
    'phone screen',
    'close up',
    'wide shot',
    'cut to',
    'show ',
    'end card',
    'on screen',
  ];

  return sceneDescriptionStarts.some((phrase) => firstSentence.startsWith(phrase));
}

export function validatePass1Purity(script: Pick<ScriptPackage, 'sections'>): string[] {
  const leakedBlocks = script.sections.flatMap((section) =>
    section.blocks.filter((block) => block.type !== 'spoken' && block.type !== 'delivery-note'),
  );

  if (leakedBlocks.length > 0) {
    const labels = [...new Set(leakedBlocks.map((b) => b.label))].join(', ');
    return [`The spoken script pass contains production blocks that should not appear yet: ${labels}. Remove all B-ROLL, STAT CARD, LIVE DEMO, and END CARD blocks — only YOU SAY THIS and DELIVERY NOTE are allowed in this pass.`];
  }

  return [];
}
