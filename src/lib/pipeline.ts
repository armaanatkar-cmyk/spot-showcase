import {
  ApprovalPackage,
  ClientOutputs,
  CritiqueResult,
  ExtractedBrief,
  IdeasBoard,
  ModelConfig,
  OVERLAY_ANIMATIONS,
  OVERLAY_INTENSITIES,
  OVERLAY_LAYOUTS,
  OVERLAY_POSITIONS,
  OVERLAY_SCENE_TYPES,
  OVERLAY_VISUAL_TYPES,
  OverlayAnimation,
  OverlayBundle,
  OverlayIntensity,
  OverlayLayout,
  OverlayPosition,
  OverlayScene,
  OverlaySceneType,
  OverlaySpec,
  OverlayVisualType,
  PipelineContext,
  ProjectBrief,
  ReferenceImage,
  ResearchBoard,
  ScriptPackage,
  ScriptSeries,
  ScriptSeriesPart,
  ScriptSectionBlock,
  StrategyRecommendation,
  ThinkingChain,
  VideoIdea,
  VisualDirection,
} from '../types';
import { FriendlyPipelineError } from './openrouter';
import { requestImage, requestStructuredObject, requestText, requestTextStream } from './openrouter';
import { generateThumbnailVariations } from './thumbnailGeneration';
import { OPERATOR_PROFILE } from '../config/operatorProfile';
import { buildOverlayPreviewArtifacts } from './overlays';
import {
  analyzeScriptTiming,
  buildScriptTimingModel,
  countWords,
  parseTimeRangeEndSeconds,
  type ScriptTimingModel,
  validatePass1Purity,
  validateScriptDialogue,
} from './scriptTiming';
import {
  buildScriptTimingModelForPart,
  buildPartScopedBrief,
  createScriptSeriesFromParts,
  createSingleScriptSeries,
  extractSpeakableCta,
  extractSpeakableHook,
  planScriptSeriesParts,
  resolveEffectiveScriptBrief,
  resolveTargetDurationSeconds,
  shouldUseScriptSeries,
  type ScriptSeriesPartPlan,
} from './scriptSeries';
import { OPENROUTER_SCRIPT_PRIMARY_MODEL, OPENROUTER_SCRIPT_RESCUE_MODEL } from '../config';
import { getVideoSpecsFromUserBrief, parseVideoIntent } from './videoIntent';

/**
 * Neutral platform phrase for prompts and fallbacks.
 * Returns the user-specified platform if set, otherwise a neutral phrase that
 * does NOT bias the model toward any specific platform (TikTok, etc.).
 */
function platformPhrase(brief: ProjectBrief, fallback = 'not specified by the user'): string {
  return getVideoSpecsFromUserBrief(brief).targetPlatform || fallback;
}

function formatPhrase(brief: ProjectBrief, fallback = 'not specified by the user'): string {
  return getVideoSpecsFromUserBrief(brief).videoFormat || fallback;
}

function lengthPhrase(brief: ProjectBrief, fallback = 'not specified by the user'): string {
  return getVideoSpecsFromUserBrief(brief).targetLength || fallback;
}

function objectivePhrase(brief: ProjectBrief, fallback = 'not specified by the user'): string {
  return getVideoSpecsFromUserBrief(brief).businessObjective || fallback;
}

/**
 * Build a curated text summary of the brief for AI prompts.
 * Only includes user-written content — NEVER dumps structured platform/format/length
 * fields that could leak default values (like TikTok) into the model.
 */
function briefContextForPrompt(brief: ProjectBrief): string {
  const parts: string[] = [];
  if (brief.videoBrief?.trim()) parts.push(`USER'S VIDEO BRIEF (verbatim — single source of truth):\n"""\n${brief.videoBrief.trim()}\n"""`);
  if (brief.clientName?.trim()) parts.push(`Client: ${brief.clientName.trim()}`);
  if (brief.product?.trim()) parts.push(`Product: ${brief.product.trim()}`);
  if (brief.industry?.trim()) parts.push(`Industry: ${brief.industry.trim()}`);
  if (brief.icp?.trim()) parts.push(`Target audience: ${brief.icp.trim()}`);
  if (brief.keyPainPoints?.trim()) parts.push(`Pain points: ${brief.keyPainPoints.trim()}`);
  const specs = getVideoSpecsFromUserBrief(brief);
  if (specs.targetPlatform) parts.push(`Platform (from user's brief): ${specs.targetPlatform}`);
  if (specs.videoFormat) parts.push(`Format (from user's brief): ${specs.videoFormat}`);
  if (specs.targetLength) parts.push(`Length (from user's brief): ${specs.targetLength}`);
  if (specs.businessObjective) parts.push(`Goal (from user's brief): ${specs.businessObjective}`);
  if (brief.visualPreferences?.trim()) parts.push(`Visual preferences: ${brief.visualPreferences.trim()}`);
  if (brief.editingStyle?.trim()) parts.push(`Editing style: ${brief.editingStyle.trim()}`);
  if (brief.brandColors?.trim()) parts.push(`Brand colors: ${brief.brandColors.trim()}`);
  if (brief.brandFonts?.trim()) parts.push(`Brand fonts: ${brief.brandFonts.trim()}`);
  if (brief.constraints?.trim()) parts.push(`Constraints/avoid: ${brief.constraints.trim()}`);
  if (brief.pastedContext?.trim()) parts.push(`Brand context:\n${brief.pastedContext.trim()}`);
  parts.push('IMPORTANT: If platform/format/length/goal are not listed above, the user has NOT specified them. Do not assume TikTok, Instagram, YouTube, or any specific platform. Do not invent a duration or format. Ask if needed.');
  return parts.join('\n\n');
}

type RunResearchInput = {
  brief: ProjectBrief;
  briefText: string;
  extractModel: ModelConfig['extract'];
  researchModel: ModelConfig['research'];
  onStrategyChunk?: (chunk: string) => void;
};

type RunIdeasInput = {
  brief: ProjectBrief;
  extract: ExtractedBrief;
  strategy: StrategyRecommendation;
  research: ResearchBoard;
  thinkingChain?: ThinkingChain;
  model: ModelConfig['script'];
};

type RunScriptInput = {
  brief: ProjectBrief;
  extract: ExtractedBrief;
  strategy: StrategyRecommendation;
  research: ResearchBoard;
  ideas: IdeasBoard;
  thinkingChain?: ThinkingChain;
  model: ModelConfig['script'];
  onScriptPartProgress?: (series: ScriptSeries) => void;
};

export type RunScriptsStageResult = {
  script: ScriptPackage;
  scriptSeries: ScriptSeries;
  thinkingChain: ThinkingChain;
};



type RunVisualsInput = {
  brief: ProjectBrief;
  strategy: StrategyRecommendation;
  script: ScriptPackage;
  thinkingChain?: ThinkingChain;
  model: ModelConfig['thumbnail'];
  visualFeedback?: string[];
  referenceImages?: ReferenceImage[];
};

export async function runResearchStage(input: RunResearchInput) {
  const extract = await runExtractBrief(input.briefText, input.brief, input.extractModel);
  const strategyReasoning = await runStrategyThinking(
    input.brief,
    input.briefText,
    input.extractModel,
    input.onStrategyChunk,
  );
  const strategy = buildStrategyRecommendation(input.brief, extract);
  const researchDecision = determineResearchDecision(strategyReasoning);
  const research = researchDecision === 'needed'
    ? await runResearchBoard(
        {
          brief: input.brief,
          briefText: input.briefText,
          extract,
          strategy,
        },
        input.researchModel,
      )
    : buildResearchFallbackBoard({
        brief: input.brief,
        extract,
        strategy,
      });
  const insightSynthesis = await runInsightSynthesis(
    {
      brief: input.brief,
      briefText: input.briefText,
      extract,
      strategy,
      research,
    },
    input.extractModel,
    strategyReasoning,
  );
  const thinkingChain: ThinkingChain = {
    strategyReasoning,
    researchDecision,
    strategySummary: buildStrategySummary(strategyReasoning),
    researchFindings: research.overview,
    insightSynthesis,
    selectedOutputDirection: buildStrategySummary(strategyReasoning),
  };

  return { extract, strategy, research, thinkingChain };
}

export async function runIdeasStage(input: RunIdeasInput) {
  return runIdeasBoard(
    {
      brief: input.brief,
      extract: input.extract,
      strategy: input.strategy,
      research: input.research,
      thinkingChain: input.thinkingChain,
    },
    input.model,
  );
}

export async function runScriptsStage(input: RunScriptInput): Promise<RunScriptsStageResult> {
  const effectiveBrief = resolveEffectiveScriptBrief(input.brief);
  const context = {
    brief: effectiveBrief,
    extract: input.extract,
    strategy: input.strategy,
    research: input.research,
    ideas: input.ideas,
    thinkingChain: input.thinkingChain,
  };
  const targetSeconds = resolveTargetDurationSeconds(effectiveBrief);

  if (shouldUseScriptSeries(targetSeconds)) {
    return runScriptSeriesBoard(context, input.model, input.onScriptPartProgress);
  }

  const single = await runScriptBoard(context, input.model);
  return {
    ...single,
    scriptSeries: createSingleScriptSeries(single.script),
  };
}

export async function runVisualsStage(input: RunVisualsInput) {
  return runVisualBoard(
    {
      brief: input.brief,
      strategy: input.strategy,
      script: input.script,
      thinkingChain: input.thinkingChain,
      visualFeedback: input.visualFeedback ?? [],
      referenceImages: input.referenceImages ?? [],
    },
    input.model,
  );
}

export async function runApprovalPackage(
  brief: ProjectBrief,
  outputs: ClientOutputs,
  model: ModelConfig['script'],
): Promise<ApprovalPackage> {
  const selectedIdea =
    outputs.ideas?.ideas.find((idea) => idea.id === outputs.ideas?.selectedIdeaId) ??
    outputs.ideas?.ideas[0];

  const result = await requestStructuredObject<ApprovalPackage>(
    {
      model,
      temperature: 0.3,
      max_completion_tokens: 2000,
      messages: [
        {
          role: 'system',
          content:
            'You are the client package writer inside Spot. Write a compelling, executive-level approval document that tells a coherent story across research, concept, script, and visual direction. This is a real deliverable that a marketing agency sends to a client for sign-off. Write in confident, professional agency voice — not as a template summary, but as a curated narrative that earns approval.',
        },
        {
          role: 'user',
          content: `CLIENT PACKAGE REQUEST
Client: ${brief.clientName || 'Client'}
Product: ${brief.product || 'Not specified'}
Industry: ${brief.industry || 'Not specified'}
Platform: ${platformPhrase(brief)}
Format: ${formatPhrase(brief)}
Objective: ${objectivePhrase(brief)}

STRATEGY
${outputs.strategy ? `${outputs.strategy.recommendedScriptLayout} — ${outputs.strategy.recommendedContentStyle}. ${outputs.strategy.anglePriority}` : 'Pending.'}

RESEARCH HIGHLIGHTS
What's working: ${outputs.research?.whatsWorking.slice(0, 3).join(' | ') || 'Pending.'}
Algorithm signals: ${outputs.research?.algorithmSignals.slice(0, 2).join(' | ') || 'Pending.'}
Priority angles: ${outputs.research?.contentAngles.slice(0, 2).join(' | ') || 'Pending.'}

SELECTED IDEA
${selectedIdea ? `${selectedIdea.title}: ${selectedIdea.angle}\nWhy it works: ${selectedIdea.whyItWorks}\nConversion path: ${selectedIdea.conversionPath}` : 'Pending.'}

SCRIPT
${outputs.script ? `Title: ${outputs.script.scriptTitle}\nHook: ${outputs.script.hook}\nCTA: ${outputs.script.cta}` : 'Pending.'}

VISUAL DIRECTION
${outputs.visuals ? `${outputs.visuals.thumbnailConcept}\nBrand application: ${outputs.visuals.brandApplication}` : 'Pending.'}

EDITING
${outputs.script?.editingNotes.join(' | ') || brief.editingStyle || 'Pending.'}

Write the full approval package as a genuine client-facing document. The executive summary should be a compelling single narrative (not a bullet list). The approval checklist should be specific to this project, not generic.`,
        },
      ],
    },
    {
      name: 'spot_approval_package',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          title: { type: 'string' },
          executiveSummary: { type: 'string' },
          strategySummary: { type: 'string' },
          researchHighlights: { type: 'array', minItems: 1, items: { type: 'string' } },
          ideaSummary: { type: 'string' },
          scriptSummary: { type: 'string' },
          visualSummary: { type: 'string' },
          editingSummary: { type: 'string' },
          approvalChecklist: { type: 'array', minItems: 1, items: { type: 'string' } },
        },
        required: [
          'title',
          'executiveSummary',
          'strategySummary',
          'researchHighlights',
          'ideaSummary',
          'scriptSummary',
          'visualSummary',
          'editingSummary',
          'approvalChecklist',
        ],
      },
    },
  );

  const template = buildApprovalPackage(brief, outputs);
  return {
    title: ensureString(result.title, template.title),
    executiveSummary: ensureString(result.executiveSummary, template.executiveSummary),
    strategySummary: ensureString(result.strategySummary, template.strategySummary),
    researchHighlights: ensureArray(result.researchHighlights, template.researchHighlights, 3),
    ideaSummary: ensureString(result.ideaSummary, template.ideaSummary),
    scriptSummary: ensureString(result.scriptSummary, template.scriptSummary),
    visualSummary: ensureString(result.visualSummary, template.visualSummary),
    editingSummary: ensureString(result.editingSummary, template.editingSummary),
    approvalChecklist: ensureArray(result.approvalChecklist, template.approvalChecklist, 3),
  };
}

export function buildApprovalPackage(
  brief: ProjectBrief,
  outputs: ClientOutputs,
): ApprovalPackage {
  const selectedIdea =
    outputs.ideas?.ideas.find((idea) => idea.id === outputs.ideas?.selectedIdeaId) ??
    outputs.ideas?.ideas[0];

  return {
    title: `${brief.clientName || 'Client'} content approval package`,
    executiveSummary: `${brief.clientName || 'This client'} is targeting ${platformPhrase(brief)} with a ${formatPhrase(brief).toLowerCase()} content plan built for ${brief.industry || 'their category'}. The package is designed to drive ${objectivePhrase(brief).toLowerCase()} by aligning platform behavior, competitor signals, and a branded execution approach.`,
    strategySummary: outputs.strategy
      ? `${outputs.strategy.recommendedScriptLayout} with a ${outputs.strategy.recommendedContentStyle.toLowerCase()} delivery. Priority angle: ${outputs.strategy.anglePriority}.`
      : 'Strategy recommendation is still pending.',
    researchHighlights: outputs.research
      ? [
          ...outputs.research.whatsWorking.slice(0, 2),
          ...outputs.research.algorithmSignals.slice(0, 2),
        ]
      : ['Research highlights are pending.'],
    ideaSummary: selectedIdea
      ? `${selectedIdea.title}: ${selectedIdea.angle} This concept earns attention through ${selectedIdea.whyItWorks.toLowerCase()} and drives action through ${selectedIdea.conversionPath.toLowerCase()}.`
      : 'A final video idea has not been selected yet.',
    scriptSummary: outputs.script
      ? `${outputs.script.scriptTitle}. Hook: ${outputs.script.hook} CTA: ${outputs.script.cta}`
      : 'The final script package is pending.',
    visualSummary: outputs.visuals
      ? `${outputs.visuals.thumbnailConcept} ${outputs.visuals.brandApplication}`
      : 'Visual direction is pending.',
    editingSummary: outputs.script
      ? outputs.script.editingNotes.join(' | ')
      : brief.editingStyle || 'Editing direction is pending.',
    approvalChecklist: [
      'Confirm the selected video idea and angle.',
      'Approve the final script and CTA.',
      'Approve thumbnail direction and brand application.',
      'Approve editing treatment before production starts.',
    ],
  };
}

async function runExtractBrief(
  briefText: string,
  brief: ProjectBrief,
  model: ModelConfig['extract'],
): Promise<ExtractedBrief> {
  const heuristic = buildBriefHeuristics(briefText, brief);
  const result = await requestStructuredObject<ExtractedBrief>(
    {
      model,
      temperature: 0.25,
      max_completion_tokens: 1600,
      messages: [
        {
          role: 'system',
          content:
            'You are the intake extraction engine inside Spot. Read the client context and return a clean, commercially useful extract for downstream research and scripting. When the user already supplied a field directly, treat it as stronger than an uncertain inference.',
        },
        {
          role: 'user',
          content: `PROJECT BRIEF
${briefText}

KNOWN CONTEXT
${briefContextForPrompt(brief)}

HEURISTIC SIGNALS (best-effort extraction; not authoritative)
${JSON.stringify(heuristic, null, 2)}`,
        },
      ],
    },
    {
      name: 'spot_extract_v2',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          clientName: { type: 'string' },
          product: { type: 'string' },
          icp: { type: 'string' },
          businessObjective: { type: 'string' },
          keyPainPoints: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          contentStylePreferences: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          avoid: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          brandContext: { type: 'string' },
        },
        required: [
          'clientName',
          'product',
          'icp',
          'businessObjective',
          'keyPainPoints',
          'contentStylePreferences',
          'avoid',
          'brandContext',
        ],
      },
    },
  );

  return {
    clientName: chooseString(result.clientName, heuristic.clientName, 'Unknown client'),
    product: chooseString(result.product, heuristic.product, 'Unknown product'),
    icp: chooseString(result.icp, heuristic.icp, 'ICP not provided'),
    businessObjective: chooseString(
      result.businessObjective,
      heuristic.businessObjective,
      'Objective not provided',
    ),
    keyPainPoints: chooseArray(result.keyPainPoints, heuristic.keyPainPoints, 3),
    contentStylePreferences: chooseArray(
      result.contentStylePreferences,
      heuristic.contentStylePreferences,
      2,
    ),
    avoid: chooseArray(result.avoid, heuristic.avoid, 2),
    brandContext: chooseString(result.brandContext, heuristic.brandContext, 'No brand context provided'),
  };
}

function buildStrategyRecommendation(
  brief: ProjectBrief,
  extract: ExtractedBrief,
): StrategyRecommendation {
  const specs = getVideoSpecsFromUserBrief(brief);
  const userPlatform = specs.targetPlatform;
  const userFormat = specs.videoFormat;
  const isLongForm = userFormat === 'Long-form';
  const isYouTube = userPlatform === 'YouTube';

  const recommendedScriptLayout =
    brief.scriptLayoutOverride ||
    (isLongForm && isYouTube
      ? 'CEO authority narrative'
      : isLongForm
        ? 'Authority explainer'
        : userPlatform === 'LinkedIn'
          ? 'Founder talk-to-camera'
          : userPlatform === 'YouTube Shorts'
            ? 'Proof-driven short-form'
            : 'Punchy short-form');

  const recommendedContentStyle =
    brief.contentStyleOverride ||
    (isLongForm
      ? 'Authority-led'
      : userPlatform === 'LinkedIn'
        ? 'Proof-heavy'
        : 'Algorithm-native');

  const anglePriority = isLongForm
    ? `Position ${extract.clientName || brief.clientName || 'the brand'} as the authoritative operator voice in ${brief.industry || 'the category'}, using founder or CEO-level framing and real problem diagnosis.`
    : `Prioritize scroll-stopping, conversion-friendly angles rooted in ${brief.industry || 'the industry'} pain points and what resonates with the target audience for this video.`;

  const visualDirectionBias = isLongForm
    ? 'Use premium authority cues, cleaner compositions, controlled pacing, and restrained on-screen graphics.'
    : 'Use fast pattern interrupts, proof-oriented captions, strong contrast, and branded overlays that feel native to the platform.';

  const rationale = isLongForm
    ? `Long-form content needs authority and retention, so Spot should lead with a sharp thesis, executive confidence, and a clear narrative spine instead of trend-first pacing.`
    : `Short-form video rewards native pacing, specific hooks, and proof that lands instantly. The strategy should adapt the brand to what fits the user's brief instead of forcing a rigid corporate format.`;

  const platformPlaybook = isLongForm
    ? 'Open with a decisive thesis, stack insight before promotion, use examples to earn trust, and convert with a proof-backed close.'
    : 'Open with tension or a hard truth, keep beats tight, show one proof artifact quickly, and close with a direct conversion or follow action.';

  return {
    recommendedScriptLayout,
    recommendedContentStyle,
    anglePriority,
    visualDirectionBias,
    rationale,
    platformPlaybook,
  };
}

async function runStrategyThinking(
  brief: ProjectBrief,
  briefText: string,
  model: ModelConfig['extract'],
  onChunk?: (chunk: string) => void,
) {
  const systemPrompt = `You are Spot's lead creative strategist. Think clearly and explain your reasoning in plain English.

Operator voice:
${OPERATOR_PROFILE.voice.join(', ')}

Non-negotiable standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Avoid:
${OPERATOR_PROFILE.dislikes.map((item) => `- ${item}`).join('\n')}

Write a concise strategy memo with these headings exactly:
ANGLE:
HOOK DIRECTION:
PACING:
STRUCTURE:
RESEARCH DECISION:
SUMMARY:

For RESEARCH DECISION, write either "needed" or "skip".`;

  return requestTextStream(
    {
      model,
      temperature: 0.4,
      max_completion_tokens: 1800,
      thinking: { type: 'enabled', budget_tokens: 8000 },
      messages: [
        { role: 'system', content: systemPrompt },
        {
          role: 'user',
          content: `CLIENT BRIEF
${briefText}

Video specs (parsed from the user's video brief text ONLY — if "not specified by the user", do NOT assume TikTok, Instagram, YouTube, LinkedIn, 60 seconds, or short-form):
- Client: ${brief.clientName || 'Unknown'}
- Platform: ${platformPhrase(brief)}
- Format: ${formatPhrase(brief)}
- Target length: ${lengthPhrase(brief)}
- Goal: ${objectivePhrase(brief)}
- Industry: ${brief.industry || 'Not specified'}
- Product: ${brief.product || 'Not specified'}
- ICP: ${brief.icp || 'Not specified'}

If platform/format/length are not specified, write the strategy memo without naming any platform or duration.`,
        },
      ],
    },
    (chunk) => onChunk?.(chunk),
  );
}

function determineResearchDecision(strategyReasoning: string): 'needed' | 'skip' {
  const match = strategyReasoning.match(/RESEARCH DECISION:\s*(needed|skip)/i);
  if (match?.[1]) {
    return match[1].toLowerCase() === 'needed' ? 'needed' : 'skip';
  }

  const normalized = strategyReasoning.toLowerCase();
  return normalized.includes('trend') || normalized.includes('research') || normalized.includes('competitor')
    ? 'needed'
    : 'skip';
}

function buildStrategySummary(strategyReasoning: string) {
  const match = strategyReasoning.match(/SUMMARY:\s*([\s\S]+)$/i);
  if (match?.[1]?.trim()) {
    return match[1].trim();
  }

  return strategyReasoning.split('\n').slice(0, 4).join(' ').trim();
}

async function runResearchBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'briefText' | 'extract' | 'strategy'>>,
  model: ModelConfig['research'],
): Promise<ResearchBoard> {
  const result = await requestStructuredObject<ResearchBoard>(
    {
      model,
      temperature: 0.3,
      max_completion_tokens: 3500,
      messages: [
        {
          role: 'system',
          content:
            'You are the market and platform research engine inside Spot. Research current platform behavior, competitor content, and ICP-relevant angles for the chosen industry and platform. Output tactical findings that a marketing agency can act on immediately.',
        },
        {
          role: 'user',
          content: `CLIENT CONTEXT
Client: ${context.extract.clientName}
Product: ${context.extract.product}
Industry: ${context.brief.industry}
Target platform: ${platformPhrase(context.brief)}
Video format: ${formatPhrase(context.brief)}
Objective: ${context.extract.businessObjective}
ICP: ${context.extract.icp}
Pain points: ${context.extract.keyPainPoints.join(' | ')}
Recommended strategy: ${context.strategy.recommendedScriptLayout} / ${context.strategy.recommendedContentStyle}

Research what is currently working, what is not, how competitors are showing up, and which angles should be prioritized right now. Keep it current and platform-specific.`,
        },
      ],
    },
    {
      name: 'spot_research_board',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          overview: { type: 'string' },
          whatsWorking: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          whatsNotWorking: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          competitorPatterns: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          algorithmSignals: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          contentAngles: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          keywords: {
            type: 'array',
            minItems: 1,
            items: { type: 'string' },
          },
          sources: {
            type: 'array',
            minItems: 1,
            items: {
              type: 'object',
              additionalProperties: false,
              properties: {
                title: { type: 'string' },
                url: { type: 'string' },
              },
              required: ['title', 'url'],
            },
          },
        },
        required: [
          'overview',
          'whatsWorking',
          'whatsNotWorking',
          'competitorPatterns',
          'algorithmSignals',
          'contentAngles',
          'keywords',
          'sources',
        ],
      },
    },
  );

  return {
    overview: ensureString(result.overview, buildResearchFallbackOverview(context)),
    whatsWorking: ensureArray(result.whatsWorking, buildWorkingFallback(context), 4),
    whatsNotWorking: ensureArray(result.whatsNotWorking, buildNotWorkingFallback(context), 3),
    competitorPatterns: ensureArray(
      result.competitorPatterns,
      buildCompetitorFallback(context),
      4,
    ),
    algorithmSignals: ensureArray(
      result.algorithmSignals,
      buildAlgorithmFallback(context),
      4,
    ),
    contentAngles: ensureArray(result.contentAngles, buildAnglesFallback(context), 4),
    keywords: ensureArray(result.keywords, buildKeywordFallback(context), 5),
    sources: ensureSources(result.sources),
  };
}

function buildResearchFallbackBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy'>>,
): ResearchBoard {
  return {
    overview: `Research skipped. The brief was already specific enough to move straight into strategy and writing for ${platformPhrase(context.brief)}.`,
    whatsWorking: buildWorkingFallback(context),
    whatsNotWorking: buildNotWorkingFallback(context),
    competitorPatterns: buildCompetitorFallback(context),
    algorithmSignals: buildAlgorithmFallback(context),
    contentAngles: buildAnglesFallback(context),
    keywords: buildKeywordFallback(context),
    sources: [
      { title: 'Spot brief-led strategy', url: 'internal://strategy' },
      { title: 'Spot operator profile', url: 'internal://operator-profile' },
    ],
  };
}

async function runInsightSynthesis(
  context: Required<Pick<PipelineContext, 'brief' | 'briefText' | 'extract' | 'strategy' | 'research'>>,
  model: ModelConfig['extract'],
  strategyReasoning: string,
) {
  return requestText({
    model,
    temperature: 0.3,
    max_completion_tokens: 500,
    messages: [
      {
        role: 'system',
        content: `You are Spot's insight synthesizer. Extract only what changes the creative direction.

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}`,
      },
      {
        role: 'user',
        content: `STRATEGY THINKING
${strategyReasoning}

RESEARCH SUMMARY
${context.research.overview}

WHAT'S WORKING
${context.research.whatsWorking.join('\n')}

ALGORITHM SIGNALS
${context.research.algorithmSignals.join('\n')}

Return one short paragraph that explains the strongest creative takeaway and how it changes the script/visual direction.`,
      },
    ],
  });
}

async function runIdeasBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
): Promise<IdeasBoard> {
  const rawIdeas = await requestText({
    model,
    temperature: 0.7,
    max_completion_tokens: 3000,
    messages: [
      {
        role: 'system',
        content: `You are the concept development engine inside Spot. Generate 3-5 sharp, specific video ideas backed by real platform behavior and conversion logic.

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Avoid:
${OPERATOR_PROFILE.dislikes.map((item) => `- ${item}`).join('\n')}

Each idea must have:
- A short punchy title (5 words max)
- A one-sentence angle (creative direction, NOT a description of the ICP)
- The literal opening line or visual for the hook - what the viewer sees/hears in the first 3 seconds
- Why it works (1-2 sentences, commercially specific)
- The exact CTA and mechanism for the conversion path
- Platform fit note
- Execution notes

Format each idea exactly like this:

IDEA 1
Title: [short title]
Angle: [one sentence creative direction]
Hook: [the literal opening line or visual]
Why it works: [1-2 sentences]
Conversion path: [exact CTA mechanism]
Platform fit: [note]
Execution notes: [brief production direction]

IDEA 2
...

RECOMMENDED: [title of the best idea]`,
      },
      {
        role: 'user',
        content: `Client: ${context.extract.clientName} - ${context.extract.product}
Platform: ${platformPhrase(context.brief)} | Format: ${formatPhrase(context.brief)}
Target length: ${lengthPhrase(context.brief)}
Objective: ${context.extract.businessObjective}
ICP: ${context.extract.icp}
Layout: ${context.strategy.recommendedScriptLayout}
Style: ${context.strategy.recommendedContentStyle}
Strategy chain: ${context.thinkingChain?.strategySummary || context.thinkingChain?.strategyReasoning || 'Not available'}
Insight synthesis: ${context.thinkingChain?.insightSynthesis || 'Use the research directly'}

Research overview: ${context.research.overview}
What's working: ${context.research.whatsWorking.join(' | ')}
What's not: ${context.research.whatsNotWorking.join(' | ')}
Best angles: ${context.research.contentAngles.join(' | ')}

Generate the best 3-5 ideas for this client now.`,
      },
    ],
  });

  const parsed = parseIdeasFromText(rawIdeas);
  const fallbackIdeas = buildIdeaFallbacks(context);
  const ideas = parsed.ideas.length >= 2
    ? parsed.ideas.map(normalizeIdea)
    : fallbackIdeas;
  const selectedIdeaId = ideas.some((idea) => idea.id === parsed.selectedIdeaId)
    ? parsed.selectedIdeaId
    : ideas[0]?.id || fallbackIdeas[0].id;

  return {
    summary: ensureString(
      parsed.summary,
      `These concepts are built around ${context.research.contentAngles[0] || 'the strongest current market angle'} and shaped to convert ${context.extract.icp}.`,
    ),
    ideas,
    selectedIdeaId,
  };
}

async function runScriptSeriesBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
  onProgress?: (series: ScriptSeries) => void,
): Promise<RunScriptsStageResult> {
  const selectedIdea = selectIdea(context.ideas);
  if (!selectedIdea) {
    throw new FriendlyPipelineError('Spot needs a selected idea before scripts can run.');
  }

  const targetDurationSeconds = resolveTargetDurationSeconds(context.brief);
  const partPlans = planScriptSeriesParts(targetDurationSeconds);
  const scriptModel = resolveOpenRouterClaudeScriptModel(model);
  const parts: ScriptSeriesPart[] = [];

  const emitProgress = () => {
    onProgress?.(createScriptSeriesFromParts(parts, context.brief, partPlans.length));
  };

  for (const partPlan of partPlans) {
    const timingModel = buildScriptTimingModelForPart(context.brief, partPlan);
    let partResult = await runSimpleDocumentScriptBoard(
      context,
      scriptModel,
      timingModel,
      selectedIdea,
      partPlan,
      parts,
    );

    if (parts.length > 0 && isDuplicateSeriesPart(parts[parts.length - 1].script, partResult.script)) {
      partResult = await runSimpleDocumentScriptBoard(
        context,
        scriptModel,
        timingModel,
        selectedIdea,
        partPlan,
        parts,
        true,
      );
    }

    parts.push({
      partIndex: partPlan.partIndex,
      partCount: partPlan.partCount,
      id: partPlan.id,
      title: partPlan.title,
      timeRange: partPlan.timeRange,
      startSeconds: partPlan.startSeconds,
      endSeconds: partPlan.endSeconds,
      script: {
        ...partResult.script,
        scriptTitle: `${selectedIdea.title} — ${partPlan.title} (Part ${partPlan.partIndex} of ${partPlan.partCount})`,
        targetLength: partPlan.timeRange,
        formatLens: `Long-form series segment for ${platformPhrase(context.brief)}`,
      },
    });
    emitProgress();
  }

  const scriptSeries = createScriptSeriesFromParts(parts, context.brief);
  const combinedScript = scriptSeries.combinedScript;
  if (!combinedScript) {
    throw new FriendlyPipelineError('Spot could not assemble the script series.');
  }
  return {
    script: combinedScript,
    scriptSeries,
    thinkingChain: {
      ...(context.thinkingChain ?? { strategyReasoning: '' }),
      scriptDraft: combinedScript.hook,
      rewriteInstructions: [],
    },
  };
}

async function runScriptBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
): Promise<{ script: ScriptPackage; thinkingChain: ThinkingChain }> {
  return runClaudeScriptBoard(context, model);
}

async function runClaudeScriptBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
): Promise<{ script: ScriptPackage; thinkingChain: ThinkingChain }> {
  const selectedIdea = selectIdea(context.ideas);
  if (!selectedIdea) {
    throw new FriendlyPipelineError('Spot needs a selected idea before scripts can run.');
  }

  const timingModel = buildScriptTimingModel(context.brief);
  const scriptModel = resolveOpenRouterClaudeScriptModel(model);
  return runSimpleDocumentScriptBoard(context, scriptModel, timingModel, selectedIdea);
}

function isDuplicateSeriesPart(previous: ScriptPackage, next: ScriptPackage) {
  const prevKey = previous.documentText?.slice(0, 400) || previous.hook;
  const nextKey = next.documentText?.slice(0, 400) || next.hook;
  return prevKey === nextKey;
}

function validateSeriesPartScript(script: ScriptPackage, seriesPart: ScriptSeriesPartPlan) {
  const errors: string[] = [];
  const maxSections = seriesPart.seriesRole === 'middle' ? 3 : 2;

  if (script.sections.length > maxSections + 1) {
    errors.push(
      `This part should only include ${maxSections} sections for ${seriesPart.timeRange}, not a full-video structure.`,
    );
  }

  for (const section of script.sections) {
    const end = parseTimeRangeEndSeconds(section.timeRange);
    if (end != null && end > seriesPart.endSeconds - seriesPart.startSeconds + 8) {
      errors.push(
        `Section "${section.title}" runs past this part's window (${seriesPart.timeRange}). Use timestamps starting at 0:00 within this part only.`,
      );
    }

    for (const block of section.blocks) {
      if (block.type !== 'spoken') continue;
      const content = block.content.trim();
      if (/^text on screen/i.test(content) || /^make the product's/i.test(content)) {
        errors.push('Spoken blocks must be presenter dialogue, not stage directions or strategy notes.');
      }
      if (/mid-video CTA at the \d+-minute mark/i.test(content)) {
        errors.push('Spoken blocks must not paste execution notes — write what the presenter says.');
      }
    }
  }

  return errors;
}

function buildSeriesContinuityBlock(priorParts: ScriptSeriesPart[], partPlan: ScriptSeriesPartPlan) {
  if (!priorParts.length) return '';
  const summaries = priorParts.map((part) => {
    const opener =
      part.script.sections[0]?.blocks.find((block) => block.type === 'spoken')?.content ||
      part.script.hook;
    return `Part ${part.partIndex} (${part.title}): ${opener.slice(0, 160).trim()}…`;
  });

  return `
Already written in earlier parts (do NOT repeat these lines or re-do the cold open):
${summaries.join('\n')}

You are writing Part ${partPlan.partIndex} only: "${partPlan.title}" (${partPlan.timeRange}).
`;
}

async function runSimpleDocumentScriptBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: string,
  timingModel: ScriptTimingModel,
  selectedIdea: VideoIdea,
  seriesPart?: ScriptSeriesPartPlan,
  priorParts: ScriptSeriesPart[] = [],
  forceDistinct = false,
): Promise<{ script: ScriptPackage; thinkingChain: ThinkingChain }> {
  const partContext = seriesPart
    ? {
        ...context,
        brief: buildPartScopedBrief(context.brief, seriesPart),
      }
    : context;

  // Pass 1: spoken dialogue only — no production elements in context
  let rawSpokenScript = await writeSpokenScriptPass1(
    partContext,
    selectedIdea,
    timingModel,
    model,
    seriesPart,
    priorParts,
    forceDistinct,
  );
  let spokenScript = hydrateScriptPackage(rawSpokenScript, partContext, selectedIdea, timingModel, undefined, seriesPart);
  let validationErrors = [
    ...validateScriptDialogue(spokenScript, partContext.brief, timingModel),
    ...validatePass1Purity(spokenScript),
    ...(seriesPart ? validateSeriesPartScript(spokenScript, seriesPart) : []),
  ];

  let attempts = 0;
  while (validationErrors.length > 0 && attempts < 2) {
    rawSpokenScript = await rewriteSpokenScriptPass1(
      rawSpokenScript,
      validationErrors,
      partContext,
      selectedIdea,
      timingModel,
      attempts === 1 ? OPENROUTER_SCRIPT_RESCUE_MODEL : model,
      seriesPart,
    );
    spokenScript = hydrateScriptPackage(rawSpokenScript, partContext, selectedIdea, timingModel, spokenScript, seriesPart);
    validationErrors = [
      ...validateScriptDialogue(spokenScript, partContext.brief, timingModel),
      ...validatePass1Purity(spokenScript),
      ...(seriesPart ? validateSeriesPartScript(spokenScript, seriesPart) : []),
    ];
    attempts += 1;
  }

  if (validationErrors.length > 0) {
    const script = buildEmergencyScriptPackage(partContext, selectedIdea, timingModel, seriesPart);
    return {
      script,
      thinkingChain: {
        ...(context.thinkingChain ?? { strategyReasoning: '' }),
        scriptDraft: script.hook,
        rewriteInstructions: validationErrors,
      },
    };
  }

  // Pass 2: production layer — uses the confirmed spoken script as read-only input
  const rawFullScript = await writeProductionLayerPass2(
    rawSpokenScript,
    partContext,
    selectedIdea,
    timingModel,
    model,
    seriesPart,
  );
  const script = hydrateScriptPackage(rawFullScript, partContext, selectedIdea, timingModel, spokenScript, seriesPart);

  return {
    script,
    thinkingChain: {
      ...(context.thinkingChain ?? { strategyReasoning: '' }),
      scriptDraft: script.hook,
      rewriteInstructions: validationErrors,
    },
  };
}

async function planScriptWithClaude(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  model: ModelConfig['script'],
) {
  const baseUserPrompt = `<script_planning_request>
<brief>
<client>${escapeXml(context.extract.clientName || context.brief.clientName || 'Client')}</client>
<product>${escapeXml(context.extract.product)}</product>
<industry>${escapeXml(context.brief.industry || 'Not specified')}</industry>
<platform>${escapeXml(platformPhrase(context.brief, 'unspecified'))}</platform>
<format>${escapeXml(context.brief.videoFormat)}</format>
<target_length>${escapeXml(context.brief.targetLength || `${timingModel.targetDurationSeconds} sec`)}</target_length>
<business_objective>${escapeXml(context.extract.businessObjective)}</business_objective>
<audience>${escapeXml(context.extract.icp)}</audience>
<pain_points>${escapeXml(context.extract.keyPainPoints.join(' | ') || context.brief.keyPainPoints)}</pain_points>
</brief>
<idea>
<title>${escapeXml(selectedIdea.title)}</title>
<hook>${escapeXml(selectedIdea.hook)}</hook>
<angle>${escapeXml(selectedIdea.angle)}</angle>
<why_it_works>${escapeXml(selectedIdea.whyItWorks)}</why_it_works>
<conversion_path>${escapeXml(selectedIdea.conversionPath)}</conversion_path>
</idea>
<strategy>
<reasoning>${escapeXml(context.thinkingChain?.strategyReasoning || context.strategy.rationale)}</reasoning>
<insight_synthesis>${escapeXml(context.thinkingChain?.insightSynthesis || context.research.overview)}</insight_synthesis>
<layout>${escapeXml(context.strategy.recommendedScriptLayout)}</layout>
<style>${escapeXml(context.strategy.recommendedContentStyle)}</style>
<angle_priority>${escapeXml(context.strategy.anglePriority)}</angle_priority>
</strategy>
<research>
<overview>${escapeXml(context.research.overview)}</overview>
<working>${escapeXml(context.research.whatsWorking.join(' | '))}</working>
<not_working>${escapeXml(context.research.whatsNotWorking.join(' | '))}</not_working>
<angles>${escapeXml(context.research.contentAngles.join(' | '))}</angles>
</research>
${buildScriptExampleBankXml(context.brief.videoFormat)}
<timing_contract>
<target_runtime_seconds>${timingModel.targetDurationSeconds}</target_runtime_seconds>
<target_spoken_seconds>${timingModel.targetSpokenSeconds}</target_spoken_seconds>
<min_spoken_seconds>${timingModel.minSpokenSeconds}</min_spoken_seconds>
<max_spoken_seconds>${timingModel.maxSpokenSeconds}</max_spoken_seconds>
<hook_words_max>${timingModel.hookMaxWords}</hook_words_max>
<cta_words_max>${timingModel.ctaMaxWords}</cta_words_max>
<sections>
${timingModel.sectionPlans
  .map((section) => `<section id="${section.id}">
<title>${escapeXml(section.title)}</title>
<timerange>${escapeXml(section.timeRange)}</timerange>
<spoken_words_min>${section.minWords}</spoken_words_min>
<spoken_words_max>${section.maxWords}</spoken_words_max>
<target_seconds>${section.targetSeconds}</target_seconds>
</section>`)
  .join('\n')}
</sections>
</timing_contract>
<instructions>
Think deeply, then produce XML only.
Return:
<script_plan>
  <runtime_strategy>...</runtime_strategy>
  <spoken_runtime_target_seconds>...</spoken_runtime_target_seconds>
  <hook_strategy>...</hook_strategy>
  <cta_strategy>...</cta_strategy>
  <must_say>
    <item>...</item>
  </must_say>
  <must_show_visually>
    <item>...</item>
  </must_show_visually>
  <must_not_do>
    <item>...</item>
  </must_not_do>
  <reference_style_to_follow>...</reference_style_to_follow>
  <sections>
    <section id="01">
      <title>...</title>
      <goal>...</goal>
      <spoken_priority>...</spoken_priority>
      <tone>...</tone>
      <first_line_shape>...</first_line_shape>
    </section>
  </sections>
</script_plan>
</instructions>
</script_planning_request>`;

  const response = await requestScriptTextWithFallback(
    {
      model,
      max_completion_tokens: 5000,
      temperature: 0.3,
      thinking: { type: 'enabled', budget_tokens: 3000 },
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: baseUserPrompt,
        },
      ],
    },
    {
      model,
      max_completion_tokens: 3800,
      temperature: 0.3,
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: `${baseUserPrompt}\n\nProduce compact XML only. Do not include any explanation before or after the XML.`,
        },
      ],
    },
  );

  return ensureXmlTag(response, 'script_plan');
}

async function writeScriptWithClaude(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  planXml: string,
  model: ModelConfig['script'],
) {
  const headerPrefill = `${context.extract.clientName || context.brief.clientName || 'Client'} | `;
  const baseUserPrompt = `<script_writer_request>
<brief>
<client>${escapeXml(context.extract.clientName || context.brief.clientName || 'Client')}</client>
<product>${escapeXml(context.extract.product)}</product>
<industry>${escapeXml(context.brief.industry || 'Not specified')}</industry>
<platform>${escapeXml(platformPhrase(context.brief, 'unspecified'))}</platform>
<format>${escapeXml(context.brief.videoFormat)}</format>
<target_length>${escapeXml(context.brief.targetLength || `${timingModel.targetDurationSeconds} sec`)}</target_length>
<objective>${escapeXml(context.extract.businessObjective)}</objective>
<audience>${escapeXml(context.extract.icp)}</audience>
<constraints>${escapeXml(context.brief.constraints || 'None')}</constraints>
</brief>
<idea>
<title>${escapeXml(selectedIdea.title)}</title>
<hook>${escapeXml(selectedIdea.hook)}</hook>
<angle>${escapeXml(selectedIdea.angle)}</angle>
<why_it_works>${escapeXml(selectedIdea.whyItWorks)}</why_it_works>
<conversion_path>${escapeXml(selectedIdea.conversionPath)}</conversion_path>
</idea>
<strategy_chain>${escapeXml(context.thinkingChain?.strategyReasoning || context.strategy.rationale)}</strategy_chain>
<insight_synthesis>${escapeXml(context.thinkingChain?.insightSynthesis || context.research.overview)}</insight_synthesis>
<research_signals>
<working>${escapeXml(context.research.whatsWorking.slice(0, 4).join(' | '))}</working>
<not_working>${escapeXml(context.research.whatsNotWorking.slice(0, 3).join(' | '))}</not_working>
</research_signals>
${buildScriptExampleBankXml(context.brief.videoFormat)}
${planXml}
<timing_contract>
<target_total_seconds>${timingModel.targetDurationSeconds}</target_total_seconds>
<target_spoken_seconds>${timingModel.targetSpokenSeconds}</target_spoken_seconds>
<allowed_spoken_range>${timingModel.minSpokenSeconds}-${timingModel.maxSpokenSeconds}</allowed_spoken_range>
<hook_words_max>${timingModel.hookMaxWords}</hook_words_max>
<cta_words_max>${timingModel.ctaMaxWords}</cta_words_max>
<section_plan>
${timingModel.sectionPlans
  .map((section) => `${section.id} ${section.title} (${section.timeRange}) spoken ${section.minWords}-${section.maxWords} words`)
  .join('\n')}
</section_plan>
</timing_contract>
<output_rules>
Write only the final script.
The first line must be exactly:
${escapeXml(headerPrefill)}[Script title] | Presenter: [name] | Target length: ${escapeXml(lengthPhrase(context.brief, `${timingModel.targetDurationSeconds} sec`))} | ${escapeXml(platformPhrase(context.brief, 'unspecified'))} ${escapeXml(formatPhrase(context.brief, 'unspecified'))}

Then write numbered sections using the provided section ids, titles, and time ranges.
Inside YOU SAY THIS blocks, write fully performable spoken dialogue only.
Never put stage directions, asset descriptions, product spec dumps, or labels like "End card:" inside YOU SAY THIS.
Every spoken line must sound natural when read aloud on camera.
The first sentence of each spoken block must be a spoken thought, not a camera cue or scene description.
If you mention proof, translate it into what it means for the viewer instead of listing raw company facts.
If you mention the product, make it sound like a human explaining why it matters, not a category definition.
Hooks should usually open with tension, contrast, or a sharp observation.
CTAs should be one spoken closing thought, not a production label.
After sections, add OVERLAY TEXT, EDITING NOTES, and ${context.brief.videoFormat === 'Long-form' ? 'CLIP MAP' : 'no CLIP MAP unless useful'}.
</output_rules>
</script_writer_request>`;
  const continuation = await requestScriptTextWithFallback(
    {
      model,
      max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 8000 : 4000,
      temperature: 0.6,
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: baseUserPrompt,
        },
        {
          role: 'assistant',
          content: headerPrefill,
        },
      ],
    },
    {
      model,
      max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 7600 : 3600,
      temperature: 0.55,
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: `${baseUserPrompt}\n\nStart the response with this exact first line prefix:\n${headerPrefill}`,
        },
      ],
    },
  );

  return mergeAssistantPrefill(headerPrefill, continuation);
}

async function critiqueScriptWithClaude(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  script: ScriptPackage,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  planXml: string,
  model: ModelConfig['script'],
): Promise<CritiqueResult> {
  const baseUserPrompt = `<script_critique_request>
<strategy>${escapeXml(context.thinkingChain?.strategyReasoning || context.strategy.rationale)}</strategy>
${planXml}
<timing_contract>
<target_total_seconds>${timingModel.targetDurationSeconds}</target_total_seconds>
<target_spoken_seconds>${timingModel.targetSpokenSeconds}</target_spoken_seconds>
<allowed_spoken_range>${timingModel.minSpokenSeconds}-${timingModel.maxSpokenSeconds}</allowed_spoken_range>
</timing_contract>
<script_runtime>
<spoken_word_count>${script.spokenWordCount}</spoken_word_count>
<estimated_spoken_seconds>${script.estimatedSpokenSeconds}</estimated_spoken_seconds>
<duration_fit>${script.durationFit}</duration_fit>
</script_runtime>
<section_timing>
${script.sections
  .map((section) => `${section.id} ${section.title}: ${section.estimatedSpokenSeconds || 0}s spoken vs ${section.targetSeconds || 0}s target (${section.durationFit || 'fit'})`)
  .join('\n')}
</section_timing>
<script_text>${escapeXml(renderScriptForCritique(script))}</script_text>
<instructions>
Return XML only using:
<script_critique>
  <hook_strength>...</hook_strength>
  <platform_fit>...</platform_fit>
  <duration_fit>...</duration_fit>
  <spoken_naturalness>...</spoken_naturalness>
  <verbatim_dialogue_quality>...</verbatim_dialogue_quality>
  <operator_standards_met><item>...</item></operator_standards_met>
  <operator_standards_missed><item>...</item></operator_standards_missed>
  <verdict>approve|minor-fix|rewrite</verdict>
  <specific_fixes><item>...</item></specific_fixes>
</script_critique>
</instructions>
</script_critique_request>`;
  const response = await requestScriptTextWithFallback(
    {
      model,
      max_completion_tokens: 2500,
      temperature: 0.25,
      thinking: { type: 'enabled', budget_tokens: 1500 },
      messages: [
        {
          role: 'system',
          content: buildClaudeCriticSystemPrompt(),
        },
        {
          role: 'user',
          content: baseUserPrompt,
        },
      ],
    },
    {
      model,
      max_completion_tokens: 1800,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: buildClaudeCriticSystemPrompt(),
        },
        {
          role: 'user',
          content: `${baseUserPrompt}\n\nReturn compact XML only.`,
        },
      ],
    },
  );

  return parseClaudeCritique(response);
}

async function rewriteScriptWithClaude(
  rawScript: string,
  critique: CritiqueResult,
  validationErrors: string[],
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>>,
  selectedIdea: VideoIdea,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  planXml: string,
  model: string,
) {
  const headerPrefill = `${context.extract.clientName || context.brief.clientName || 'Client'} | `;
  const baseUserPrompt = `<script_rewrite_request>
<idea_title>${escapeXml(selectedIdea.title)}</idea_title>
${planXml}
<timing_contract>
<target_total_seconds>${timingModel.targetDurationSeconds}</target_total_seconds>
<target_spoken_seconds>${timingModel.targetSpokenSeconds}</target_spoken_seconds>
<allowed_spoken_range>${timingModel.minSpokenSeconds}-${timingModel.maxSpokenSeconds}</allowed_spoken_range>
<hook_words_max>${timingModel.hookMaxWords}</hook_words_max>
<cta_words_max>${timingModel.ctaMaxWords}</cta_words_max>
</timing_contract>
<current_script>${escapeXml(rawScript)}</current_script>
<critique>
<hook_strength>${escapeXml(critique.hookStrength)}</hook_strength>
<platform_fit>${escapeXml(critique.platformFit)}</platform_fit>
<duration_fit>${escapeXml(critique.durationFit || '')}</duration_fit>
<spoken_naturalness>${escapeXml(critique.spokenNaturalness || '')}</spoken_naturalness>
<verbatim_dialogue_quality>${escapeXml(critique.verbatimDialogueQuality || '')}</verbatim_dialogue_quality>
<specific_fixes>${escapeXml(critique.specificFixes.join(' | '))}</specific_fixes>
</critique>
<validator_failures>${escapeXml(validationErrors.join(' | ') || 'None')}</validator_failures>
<instructions>
Rewrite the full script in the same format.
Fix every dialogue, timing, and structure issue.
Preserve the strongest parts.
Especially fix any spoken blocks that still feel like scene description, product notes, or internal writing instructions.
Do not output commentary. Return only the revised script.
</instructions>
</script_rewrite_request>`;
  const continuation = await requestScriptTextWithFallback(
    {
      model,
      max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 8000 : 4000,
      temperature: 0.45,
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: baseUserPrompt,
        },
        {
          role: 'assistant',
          content: headerPrefill,
        },
      ],
    },
    {
      model,
      max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 7600 : 3600,
      temperature: 0.4,
      messages: [
        {
          role: 'system',
          content: buildClaudeScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: `${baseUserPrompt}\n\nStart the response with this exact first line prefix:\n${headerPrefill}`,
        },
      ],
    },
  );

  return mergeAssistantPrefill(headerPrefill, continuation);
}

function buildClaudeScriptSystemPrompt() {
  return `You are Spot's dedicated spoken-video script engine.

Your only job is to produce performance-ready spoken scripts that sound like a real human on camera.

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Avoid:
${OPERATOR_PROFILE.dislikes.map((item) => `- ${item}`).join('\n')}

Non-negotiables:
- Every YOU SAY THIS block must be fully written spoken dialogue.
- Spoken blocks must never contain writer instructions, staging instructions, or placeholder text.
- If the line cannot be read naturally on camera, it is wrong.
- Keep speech concrete, specific, and human.
- Product details can be used only if they are turned into natural spoken language.

Bad patterns to avoid inside spoken dialogue:
- "walk through"
- "talk about"
- "name the real cost"
- "explain why"
- "close with"
- "show why"
- "recreate the moment"
- "end card:"
- feature dump fragments

Gold-standard spoken example:
YOU SAY THIS
Eighty-one percent of people who start filling out a form never finish it.

Not because they changed their mind.
Not because they stopped wanting what you were offering.
Because the form itself lost them.

That is the standard: full spoken language, clean rhythm, specific thought, no meta-writing.

More spoken-shape rules:
- Start spoken blocks with a real claim, observation, or challenge. Never start with a shot description.
- The first line of the hook should sound like something a confident presenter would say cold on camera.
- Turn product facts into spoken meaning. Do not paste specs, ARR, customer count, or workflow labels as fragments.
- B-roll, end cards, demos, screenshots, and scene descriptions belong in non-spoken blocks only.
- Short-form dialogue should usually use shorter sentences, sharper turns, and cleaner cadence.
- If a line sounds like notes for a writer, strategist, or editor, rewrite it as speech.

Anti-pattern examples that are wrong inside YOU SAY THIS:
- "Phone screen recording. 7:43am. A Slack thread..."
- "Recreate the exact moment an ops manager's morning collapses..."
- "Workflow automation platform for operations teams..."
- "End card: We built the fix..."

What to do instead:
- Turn the scene into a spoken observation.
- Turn the product detail into a spoken benefit.
- Turn the CTA into one spoken closing sentence.
- Make every section readable out loud without changing a word.`;
}

function buildClaudeCriticSystemPrompt() {
  return `You are Spot's internal script critic.

Judge the script as if it will be read aloud on camera exactly as written.
You are looking for:
- real spoken naturalness
- timing discipline
- hook quality
- CTA quality
- operator taste fit
- absence of meta-writing or production-instruction leakage

Immediately fail dialogue that starts as scene description, production note, product taxonomy, or end-card instruction instead of human speech.`;
}

function buildScriptExampleBankXml(format: ProjectBrief['videoFormat']) {
  if (format === 'Long-form') {
    return `<reference_examples>
<example id="long-form-authority">
<why_it_works>Uses spoken contrast, clean explanations, and proof translated into human language instead of product-note language.</why_it_works>
<hook>
YOU SAY THIS
Most teams do not have a consistency problem.

They have a clarity problem.

Because once the message is obvious, publishing stops feeling heavy.
</hook>
<proof_section>
YOU SAY THIS
The mistake is treating content like volume solves everything.

It does not.

If the audience cannot tell why this matters to them in the first few seconds, more output just means more missed chances.
</proof_section>
<cta>
YOU SAY THIS
If you want this fixed, start by tightening the message before you touch the calendar.
</cta>
</example>
</reference_examples>`;
  }

  return `<reference_examples>
<example id="short-form-direct">
<why_it_works>Cold open, short spoken sentences, no scene directions inside speech, and a clean close.</why_it_works>
<hook>
YOU SAY THIS
If your process needs three tools and a Slack thread just to answer one simple question, your process is the problem.
</hook>
<middle>
YOU SAY THIS
That is why people get stuck.

Not because they are lazy.
Because the system makes basic decisions feel heavier than they should.
</middle>
<cta>
YOU SAY THIS
If that sounds familiar, fix the workflow before you ask the team to work harder.
</cta>
</example>
<example id="short-form-proof">
<why_it_works>Turns proof into spoken meaning instead of dumping specs.</why_it_works>
<hook>
YOU SAY THIS
Most drop-off is not a traffic problem.

It is a friction problem.
</hook>
<proof_section>
YOU SAY THIS
The moment the next step feels messy, people hesitate.

And hesitation is usually where the conversion dies.
</proof_section>
<cta>
YOU SAY THIS
Make the next step obvious, and the rest gets a lot easier.
</cta>
</example>
</reference_examples>`;
}

function parseClaudeCritique(response: string): CritiqueResult {
  return {
    hookStrength: readXmlValue(response, 'hook_strength', 'Hook is underdeveloped.'),
    platformFit: readXmlValue(response, 'platform_fit', 'Platform fit is unclear.'),
    durationFit: readXmlValue(response, 'duration_fit', 'Duration fit was not scored.'),
    spokenNaturalness: readXmlValue(response, 'spoken_naturalness', 'Spoken naturalness was not scored.'),
    verbatimDialogueQuality: readXmlValue(response, 'verbatim_dialogue_quality', 'Dialogue quality was not scored.'),
    operatorStandardsMet: readXmlList(response, 'operator_standards_met'),
    operatorStandardsMissed: readXmlList(response, 'operator_standards_missed'),
    verdict: readXmlVerdict(response),
    specificFixes: readXmlList(response, 'specific_fixes'),
  };
}

function ensureXmlTag(content: string, tagName: string) {
  const value = readXmlValue(content, tagName);
  if (!value) {
    throw new FriendlyPipelineError(`Claude returned script planning text without <${tagName}>.`);
  }

  return `<${tagName}>${value}</${tagName}>`;
}

function readXmlValue(content: string, tagName: string, fallback = '') {
  const match = content.match(new RegExp(`<${tagName}>([\\s\\S]*?)<\\/${tagName}>`, 'i'));
  return match?.[1]?.trim() || fallback;
}

function readXmlList(content: string, tagName: string) {
  const section = readXmlValue(content, tagName);
  if (!section) return [];
  return [...section.matchAll(/<item>([\s\S]*?)<\/item>/gi)]
    .map((match) => match[1].trim())
    .filter(Boolean);
}

function readXmlVerdict(content: string): CritiqueResult['verdict'] {
  const verdict = readXmlValue(content, 'verdict', 'rewrite').toLowerCase();
  if (verdict === 'approve' || verdict === 'minor-fix' || verdict === 'rewrite') {
    return verdict;
  }

  return 'rewrite';
}

function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&apos;');
}

function renderScriptForCritique(script: ScriptPackage) {
  return script.sections
    .map((section) => {
      const blocks = section.blocks
        .map((block) => `${block.label}\n${block.content}`)
        .join('\n\n');
      return `${section.id} ${section.title} (${section.timeRange})\n${blocks}`;
    })
    .join('\n\n');
}

function renderDocumentScript(script: ScriptPackage) {
  const sectionText = script.sections
    .map((section) => {
      const blocks = section.blocks
        .map((block) => `${block.label}\n${block.content}`)
        .join('\n\n');
      return `${section.id} ${section.title}\n${section.timeRange}\n\n${blocks}`;
    })
    .join('\n\n');

  const overlayText = script.overlayText.length
    ? `\n\nOVERLAY TEXT\n${script.overlayText.map((item) => `${item.timestamp} ${item.text}`.trim()).join('\n')}`
    : '';
  const editingNotes = script.editingNotes.length
    ? `\n\nEDITING NOTES\n${script.editingNotes.map((item) => `- ${item}`).join('\n')}`
    : '';
  const clipMap = script.clipMap.length
    ? `\n\nCLIP MAP\n${script.clipMap.map((item) => `${item.title} ${item.timeRange} ${item.summary}`.trim()).join('\n')}`
    : '';

  return `${script.selectedIdeaTitle} | ${script.scriptTitle} | Presenter: ${script.presenter} | Target length: ${script.targetLength}\n\nFinal Script\n\n${sectionText}${overlayText}${editingNotes}${clipMap}`.trim();
}

async function writeSpokenScriptPass1(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  model: string,
  seriesPart?: ScriptSeriesPartPlan,
  priorParts: ScriptSeriesPart[] = [],
  forceDistinct = false,
) {
  const isLongForm = context.brief.videoFormat === 'Long-form' || Boolean(seriesPart);
  const maxTokens = seriesPart ? 5200 : isLongForm ? 7600 : 3600;
  const fallbackTokens = seriesPart ? 4800 : isLongForm ? 7000 : 3200;
  const userPrompt = buildSpokenScriptUserPrompt(
    context,
    selectedIdea,
    timingModel,
    seriesPart,
    priorParts,
    forceDistinct,
  );

  return requestScriptTextWithFallback(
    {
      model,
      temperature: 0.58,
      max_completion_tokens: maxTokens,
      messages: [
        {
          role: 'system',
          content: buildSpokenScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    },
    {
      model,
      temperature: 0.52,
      max_completion_tokens: fallbackTokens,
      messages: [
        {
          role: 'system',
          content: buildSpokenScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: `${userPrompt}

Keep the output minimal. No production elements. Only spoken dialogue.`,
        },
      ],
    },
  );
}

async function rewriteSpokenScriptPass1(
  rawScript: string,
  validationErrors: string[],
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>>,
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  model: string,
  seriesPart?: ScriptSeriesPartPlan,
) {
  const maxTokens = seriesPart ? 5200 : context.brief.videoFormat === 'Long-form' ? 7600 : 3600;
  return requestScriptTextWithFallback(
    {
      model,
      temperature: 0.35,
      max_completion_tokens: maxTokens,
      messages: [
        {
          role: 'system',
          content: `${buildSpokenScriptSystemPrompt()}

You are fixing a spoken script. Do not add any production elements. Fix only the spoken dialogue.`,
        },
        {
          role: 'user',
          content: `Revise this spoken script so every YOU SAY THIS block is literal performable dialogue.

Target platform: ${platformPhrase(context.brief)}
Target length: ${lengthPhrase(context.brief)}
${seriesPart ? `Series part ${seriesPart.partIndex}/${seriesPart.partCount}: "${seriesPart.title}" (${seriesPart.timeRange}) — use only ${timingModel.sectionPlans.length} sections within this window.` : ''}
Idea title: ${selectedIdea.title}
Spoken runtime target: ${timingModel.targetSpokenSeconds}s

Validation failures to fix:
${validationErrors.map((item) => `- ${item}`).join('\n')}

Rules:
- remove any scene directions from spoken blocks
- remove any product-note or category language from spoken blocks
- remove any B-ROLL, STAT CARD, END CARD, or OVERLAY TEXT blocks entirely — they do not belong here
- keep only YOU SAY THIS and DELIVERY NOTE blocks
- keep the same section titles and timestamps

Current script:
${rawScript}

Return the full revised spoken script only.`,
        },
      ],
    },
    {
      model,
      temperature: 0.3,
      max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 7000 : 3200,
      messages: [
        {
          role: 'system',
          content: buildSpokenScriptSystemPrompt(),
        },
        {
          role: 'user',
          content: `Fix the spoken dialogue only. Remove any non-spoken blocks. Fix these issues:\n${validationErrors.join('\n')}\n\n${rawScript}`,
        },
      ],
    },
  );
}

async function writeProductionLayerPass2(
  rawSpokenScript: string,
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  model: string,
  seriesPart?: ScriptSeriesPartPlan,
) {
  const isLongForm = context.brief.videoFormat === 'Long-form' || Boolean(seriesPart);
  const maxTokens = seriesPart ? 5200 : isLongForm ? 8000 : 4000;
  const fallbackTokens = seriesPart ? 4800 : isLongForm ? 7600 : 3600;
  const userPrompt = buildProductionLayerUserPrompt(
    rawSpokenScript,
    context,
    selectedIdea,
    timingModel,
    seriesPart,
  );

  return requestScriptTextWithFallback(
    {
      model,
      temperature: 0.5,
      max_completion_tokens: maxTokens,
      messages: [
        {
          role: 'system',
          content: buildProductionLayerSystemPrompt(),
        },
        {
          role: 'user',
          content: userPrompt,
        },
      ],
    },
    {
      model,
      temperature: 0.45,
      max_completion_tokens: fallbackTokens,
      messages: [
        {
          role: 'system',
          content: buildProductionLayerSystemPrompt(),
        },
        {
          role: 'user',
          content: `${userPrompt}

Keep production annotations concise and practical.`,
        },
      ],
    },
  );
}

function mergeAssistantPrefill(prefill: string, continuation: string) {
  const trimmedContinuation = continuation.trimStart();
  if (trimmedContinuation.startsWith(prefill)) {
    return trimmedContinuation.trim();
  }

  return `${prefill}${trimmedContinuation}`.trim();
}

async function requestScriptTextWithFallback(
  primaryPayload: Parameters<typeof requestText>[0],
  fallbackPayload: Parameters<typeof requestText>[0],
) {
  try {
    return await requestText(primaryPayload);
  } catch (error) {
    if (!shouldRetrySimplerScriptRequest(error)) {
      throw error;
    }

    return requestText(fallbackPayload);
  }
}

function resolveOpenRouterClaudeScriptModel(model: string) {
  if (model.startsWith('anthropic/')) {
    return model;
  }

  return OPENROUTER_SCRIPT_PRIMARY_MODEL;
}

function shouldRetrySimplerScriptRequest(error: unknown) {
  if (!(error instanceof FriendlyPipelineError)) {
    return false;
  }

  const technical = error.technicalMessage?.toLowerCase() ?? '';
  return (
    technical.includes('unsupported') ||
    technical.includes('thinking') ||
    technical.includes('assistant') ||
    technical.includes('messages') ||
    technical.includes('provider') ||
    technical.includes('invalid') ||
    technical.includes('prompt') ||
    error.publicMessage.toLowerCase().includes('could not process')
  );
}

function buildSpokenScriptSystemPrompt() {
  return `You are Spot's spoken dialogue writer. Your only output is what a presenter says out loud on camera.

You are NOT a director. You are NOT an editor. You are NOT a producer.
This is not a production document. This is a teleprompter.

Operator voice: ${OPERATOR_PROFILE.voice.join(', ')}.

Standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Avoid:
${OPERATOR_PROFILE.dislikes.map((item) => `- ${item}`).join('\n')}

Non-negotiable rules:
- Write only spoken sentences that a presenter can read cold, exactly as written.
- Every YOU SAY THIS block must be fully performable dialogue.
- Never write scene directions, B-roll cues, shot descriptions, or production labels.
- Never write product taxonomy, feature category labels, or platform definitions.
- Never write "end card", "show", "screen recording", "cut to", or any filming instruction.
- Never start a spoken block with a noun that names a visual (e.g. "Phone screen...", "A Slack thread...", "Screen recording...").
- If a sentence can't be said out loud on camera, it does not belong here.

Gold-standard spoken example:
YOU SAY THIS
Eighty-one percent of people who start filling out a form never finish it.

Not because they changed their mind.
Not because they stopped wanting what you were offering.
Because the form itself lost them.

Anti-pattern examples — never do this inside YOU SAY THIS:
- "Phone screen recording. Someone's thumb scrolling..."
- "Recreate the exact moment an ops manager's morning collapses..."
- "Workflow automation platform for operations teams..."
- "End card: We built the fix..."

Turn the scene into a spoken observation.
Turn the product detail into a spoken benefit.
Turn the CTA into one spoken closing sentence.
Make every section readable out loud without changing a word.`;
}

function buildSpokenScriptUserPrompt(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  seriesPart?: ScriptSeriesPartPlan,
  priorParts: ScriptSeriesPart[] = [],
  forceDistinct = false,
) {
  const client = context.extract.clientName || context.brief.clientName || 'Client';
  const sectionLines = timingModel.sectionPlans
    .map((s) => `${s.id} ${s.title}\n${s.timeRange}\n\nYOU SAY THIS\n[spoken dialogue — ${s.minWords}-${s.maxWords} words]\n\nDELIVERY NOTE\n[one short performance note]`)
    .join('\n\n');

  const partDurationSeconds = seriesPart
    ? seriesPart.endSeconds - seriesPart.startSeconds
    : timingModel.targetDurationSeconds;

  const seriesBlock = seriesPart
    ? `
SERIES MODE — PART ${seriesPart.partIndex} of ${seriesPart.partCount}
Segment: "${seriesPart.title}" · window: ${seriesPart.timeRange} (${partDurationSeconds}s)
${buildSeriesContinuityBlock(priorParts, seriesPart)}
${seriesPart.seriesRole === 'opening'
  ? `Open the video. Deliver the stat contrast as SPOKEN lines (e.g. average form fields vs quit rate vs product completion). Do NOT write "text on screen" — say it out loud. Do not close the whole story or deliver the final CTA.`
  : ''}
${seriesPart.seriesRole === 'closing'
  ? `Close the video with one clear spoken CTA. You may reference earlier beats briefly. Do not re-open with the cold-open hook.`
  : ''}
${seriesPart.seriesRole === 'middle'
  ? `Develop the middle — new proof, story, or demo beat only. No cold open. No final CTA/end card dialogue.`
  : ''}
Use exactly ${timingModel.sectionPlans.length} sections below. Timestamps must start at 0:00 and stay within ${seriesPart.timeRange}.
Never paste the idea "angle", "execution notes", or product boilerplate into YOU SAY THIS blocks.
${forceDistinct ? '\nCRITICAL: Your last attempt repeated a previous part. Write materially new dialogue for this segment only.\n' : ''}
`
    : '';

  return `Write the spoken dialogue for this video. Only what the presenter says out loud.
${seriesBlock}
Client: ${client}
Product: ${context.extract.product}
Platform: ${platformPhrase(context.brief)}
Target length: ${lengthPhrase(context.brief)}
Audience: ${context.extract.icp}
Goal: ${context.extract.businessObjective}
Strategy: ${context.thinkingChain?.strategyReasoning || context.strategy.rationale}
Insight synthesis: ${context.thinkingChain?.insightSynthesis || context.research.overview}
Idea title: ${selectedIdea.title}
Hook direction (translate into speakable lines — never paste verbatim if it is stage direction): ${selectedIdea.hook}
Angle (context only — do not paste into spoken blocks): ${selectedIdea.angle}
CTA direction (translate into one speakable close — not execution notes): ${selectedIdea.conversionPath}

Timing contract:
- spoken target: ${timingModel.targetSpokenSeconds}s
- spoken range: ${timingModel.minSpokenSeconds}s to ${timingModel.maxSpokenSeconds}s
- hook max words: ${timingModel.hookMaxWords}
- CTA max words: ${timingModel.ctaMaxWords}

Start with this exact header line:
${client} | [Script title] | Presenter: [name] | Target length: ${lengthPhrase(context.brief)} | ${platformPhrase(context.brief)} ${formatPhrase(context.brief)}

Then a blank line and:
Final Script

Then each section using exactly this structure:
${sectionLines}

Write nothing else. No B-roll. No overlays. No editing notes. No end card instructions. No STAT CARD. No LIVE DEMO.
Only what the presenter says on camera.`;
}

function buildProductionLayerSystemPrompt() {
  return `You are Spot's production annotator.

You receive a confirmed spoken script and add all non-spoken production elements.

You do NOT rewrite or alter the YOU SAY THIS blocks. They are locked.

Your only job is to add:
- B-ROLL or CUTAWAY cues (shot descriptions for the editor)
- STAT CARD content (proof points for on-screen display, only when the dialogue references one)
- LIVE DEMO cues (product UI moments, only when relevant)
- END CARD content (final screen element — only in the last section)
- OVERLAY TEXT (timestamp-keyed on-screen captions)
- EDITING NOTES (3-5 post-production instructions)
- CLIP MAP (for long-form only)

Write production direction that serves the spoken script, not the other way around.
Keep annotations brief and practical.`;
}

function buildProductionLayerUserPrompt(
  rawSpokenScript: string,
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>> & {
    thinkingChain?: ThinkingChain;
  },
  selectedIdea: VideoIdea,
  timingModel: ReturnType<typeof buildScriptTimingModel>,
  seriesPart?: ScriptSeriesPartPlan,
) {
  const isLongForm = context.brief.videoFormat === 'Long-form' || Boolean(seriesPart);
  const seriesNote = seriesPart
    ? `\nThis is part ${seriesPart.partIndex} of ${seriesPart.partCount} (${seriesPart.title}, ${seriesPart.timeRange}). Annotate only this segment — do not add an END CARD unless this is the closing part.`
    : '';
  return `Here is the confirmed spoken script. Add production annotations to complete the script package.

Platform: ${platformPhrase(context.brief)}
Format: ${formatPhrase(context.brief)}
Style: ${context.strategy.recommendedContentStyle}
Idea title: ${selectedIdea.title}
Total length: ${timingModel.targetDurationSeconds}s${seriesNote}

CONFIRMED SPOKEN SCRIPT (YOU SAY THIS blocks are locked — do not alter them):
${rawSpokenScript}

For each section, insert the appropriate non-spoken blocks after the YOU SAY THIS + DELIVERY NOTE blocks:
- B-ROLL: a shot description for what the editor should show while the presenter speaks
- STAT CARD (only if the dialogue references a stat): the on-screen display text
- LIVE DEMO (only if the product should appear on screen): what to show in the product UI
- END CARD (only in the final section): the closing on-screen frame

After all sections, add:
OVERLAY TEXT
[timestamp and caption text for each on-screen text insert]

EDITING NOTES
[3-5 pacing and editing instructions]
${isLongForm && (!seriesPart || seriesPart.seriesRole === 'closing') ? '\nCLIP MAP\n[clip entries with title, time range, and summary]' : ''}

Return the full completed script document with all production annotations added. Do not change any YOU SAY THIS content.`;
}

function filterSectionsForSeriesPart(
  sections: ScriptPackage['sections'],
  partEndSeconds: number,
) {
  return sections.filter((section) => {
    const end = parseTimeRangeEndSeconds(section.timeRange);
    return end == null || end <= partEndSeconds + 5;
  });
}

function hydrateScriptPackage(
  rawScript: string,
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>>,
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  fallbackScript?: ScriptPackage,
  seriesPart?: ScriptSeriesPartPlan,
): ScriptPackage {
  const isLongForm = context.brief.videoFormat === 'Long-form';
  const parsed = parseRawScript(rawScript, selectedIdea);
  const meta = extractScriptMeta(rawScript, context, selectedIdea);
  const sectionFallback = buildSectionFallback(context, selectedIdea, timingModel, seriesPart);
  const minSections = seriesPart ? timingModel.sectionPlans.length : isLongForm ? 5 : 4;
  let parsedSections = parsed.sections;
  if (seriesPart) {
    parsedSections = filterSectionsForSeriesPart(
      parsedSections,
      seriesPart.endSeconds - seriesPart.startSeconds,
    );
  }
  const sections = ensureSectionArray(parsedSections, fallbackScript?.sections || sectionFallback, minSections);

  const baseScript: ScriptPackage = {
    selectedIdeaId: selectedIdea.id,
    selectedIdeaTitle: selectedIdea.title,
    scriptTitle: seriesPart
      ? `${selectedIdea.title} — ${seriesPart.title}`
      : meta.scriptTitle,
    presenter: meta.presenter,
    targetLength: context.brief.targetLength || meta.targetLength,
    documentText: rawScript.trim(),
    targetDurationSeconds: timingModel.targetDurationSeconds,
    spokenWordCount: 0,
    estimatedSpokenSeconds: 0,
    durationFit: 'fit',
    formatLens: seriesPart
      ? `Long-form series segment for ${platformPhrase(context.brief)}`
      : `${context.strategy.recommendedScriptLayout} for ${platformPhrase(context.brief)}`,
    narrativeStructure: buildNarrativeFallback(context, selectedIdea, seriesPart),
    hook: meta.hook,
    cta: meta.cta,
    readingGuide: buildReadingGuideFallback(context),
    sections,
    overlayText: ensureOverlayArray(parsed.overlayText, fallbackScript?.overlayText || buildOverlayFallback(selectedIdea)),
    visualMoments: fallbackScript?.visualMoments || buildVisualMomentFallback(context, selectedIdea),
    editingNotes: ensureArray(parsed.editingNotes, fallbackScript?.editingNotes || buildEditingFallback(context), 3),
    sourceAppendix: fallbackScript?.sourceAppendix || buildSourceAppendixFallback(context, selectedIdea),
    clipMap: ensureClipMapArray(
      parsed.clipMap,
      fallbackScript?.clipMap ||
        (seriesPart && seriesPart.seriesRole !== 'closing'
          ? []
          : buildClipMapFallback(context, selectedIdea)),
    ),
  };

  const timing = analyzeScriptTiming(baseScript, context.brief, timingModel);
  return {
    ...baseScript,
    sections: timing.sections,
    spokenWordCount: timing.spokenWordCount,
    estimatedSpokenSeconds: timing.estimatedSpokenSeconds,
    targetDurationSeconds: timing.targetDurationSeconds,
    durationFit: timing.durationFit,
  };
}

function buildEmergencyScriptPackage(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>>,
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  seriesPart?: ScriptSeriesPartPlan,
): ScriptPackage {
  const sections = buildSectionFallback(context, selectedIdea, timingModel, seriesPart);
  const script: ScriptPackage = {
    selectedIdeaId: selectedIdea.id,
    selectedIdeaTitle: selectedIdea.title,
    scriptTitle: buildScriptTitleFallback(context, selectedIdea, seriesPart),
    presenter: buildPresenterFallback(context),
    targetLength: context.brief.targetLength || buildTargetLengthFallback(context),
    documentText: '',
    targetDurationSeconds: timingModel.targetDurationSeconds,
    spokenWordCount: 0,
    estimatedSpokenSeconds: 0,
    durationFit: 'fit',
    formatLens: `${context.strategy.recommendedScriptLayout} for ${platformPhrase(context.brief)}`,
    narrativeStructure: buildNarrativeFallback(context, selectedIdea, seriesPart),
    hook:
      sections[0]?.blocks.find((block) => block.type === 'spoken')?.content ||
      (seriesPart?.seriesRole === 'opening' ? extractSpeakableHook(selectedIdea.hook) : selectedIdea.hook),
    cta:
      sections[sections.length - 1]?.blocks.find((block) => block.type === 'spoken')?.content ||
      (seriesPart?.seriesRole === 'closing'
        ? extractSpeakableCta(selectedIdea.conversionPath)
        : selectedIdea.conversionPath),
    readingGuide: buildReadingGuideFallback(context),
    sections,
    overlayText: buildOverlayFallback(selectedIdea),
    visualMoments: buildVisualMomentFallback(context, selectedIdea),
    editingNotes: buildEditingFallback(context),
    sourceAppendix: buildSourceAppendixFallback(context, selectedIdea),
    clipMap: buildClipMapFallback(context, selectedIdea),
  };

  const timing = analyzeScriptTiming(script, context.brief, timingModel);
  return {
    ...script,
    documentText: renderDocumentScript(script),
    sections: timing.sections,
    spokenWordCount: timing.spokenWordCount,
    estimatedSpokenSeconds: timing.estimatedSpokenSeconds,
    targetDurationSeconds: timing.targetDurationSeconds,
    durationFit: timing.durationFit,
  };
}

async function runCritique(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas' | 'script'>>,
  model: ModelConfig['script'],
  thinkingChain?: ThinkingChain,
): Promise<CritiqueResult> {
  return requestStructuredObject<CritiqueResult>(
    {
      model,
      temperature: 0.25,
      max_completion_tokens: 900,
      thinking: { type: 'enabled', budget_tokens: 4000 },
      messages: [
        {
          role: 'system',
          content: `You are Spot's critic. Evaluate whether the output meets operator taste and platform performance standards.

Standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Avoid:
${OPERATOR_PROFILE.dislikes.map((item) => `- ${item}`).join('\n')}`,
        },
        {
          role: 'user',
          content: `STRATEGY
${thinkingChain?.strategyReasoning || context.strategy.rationale}

SCRIPT HOOK
${context.script.hook}

CTA
${context.script.cta}

ESTIMATED SPOKEN RUNTIME
${context.script.estimatedSpokenSeconds}s spoken for a ${context.script.targetDurationSeconds}s target

SECTION TIMING
${context.script.sections.map((section) => `${section.title}: ${section.estimatedSpokenSeconds || 0}s spoken vs ${section.targetSeconds || 0}s target`).join('\n')}

EDITING NOTES
${context.script.editingNotes.join('\n')}

Respond as a tough but fair internal critic.`,
        },
      ],
    },
    {
      name: 'spot_script_critique',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          hookStrength: { type: 'string' },
          platformFit: { type: 'string' },
          durationFit: { type: 'string' },
          spokenNaturalness: { type: 'string' },
          verbatimDialogueQuality: { type: 'string' },
          operatorStandardsMet: { type: 'array', items: { type: 'string' } },
          operatorStandardsMissed: { type: 'array', items: { type: 'string' } },
          verdict: { type: 'string', enum: ['approve', 'minor-fix', 'rewrite'] },
          specificFixes: { type: 'array', items: { type: 'string' } },
        },
        required: [
          'hookStrength',
          'platformFit',
          'durationFit',
          'spokenNaturalness',
          'verbatimDialogueQuality',
          'operatorStandardsMet',
          'operatorStandardsMissed',
          'verdict',
          'specificFixes',
        ],
      },
    },
  );
}

async function rewriteScriptFromCritique(
  rawScript: string,
  critique: CritiqueResult,
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research' | 'ideas'>>,
  model: ModelConfig['script'],
  validationErrors: string[],
  timingModel: ReturnType<typeof buildScriptTimingModel>,
) {
  return requestText({
    model,
    temperature: 0.55,
    max_completion_tokens: context.brief.videoFormat === 'Long-form' ? 8000 : 4000,
    messages: [
      {
        role: 'system',
        content: 'Revise the script using the critique. Preserve the original structure and improve only what needs improvement.',
      },
      {
        role: 'user',
        content: `CURRENT SCRIPT
${rawScript}

CRITIQUE
Verdict: ${critique.verdict}
Hook strength: ${critique.hookStrength}
Platform fit: ${critique.platformFit}
Duration fit: ${critique.durationFit || 'Not scored'}
Spoken naturalness: ${critique.spokenNaturalness || 'Not scored'}
Verbatim dialogue quality: ${critique.verbatimDialogueQuality || 'Not scored'}
Missed standards: ${critique.operatorStandardsMissed.join(' | ')}
Specific fixes: ${critique.specificFixes.join(' | ')}
Validation fixes: ${validationErrors.join(' | ') || 'None'}

TIMING TARGETS
- Total target: ${timingModel.targetDurationSeconds}s
- Spoken target: ${timingModel.targetSpokenSeconds}s
- Spoken range: ${timingModel.minSpokenSeconds}s to ${timingModel.maxSpokenSeconds}s
- Word budget: ${timingModel.spokenWordBudget.min}-${timingModel.spokenWordBudget.max} words

Keep the same section structure and labels, but rewrite the spoken dialogue so it sounds fully human, fully verbatim, and fits the timing budget.

Return the full revised script in the same format.`,
      },
    ],
  });
}

async function runOverlayBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
): Promise<OverlayBundle> {
  let rawSpec: OverlaySpec | null = null;

  try {
    rawSpec = await requestStructuredObject<OverlaySpec>(
      {
        model,
        temperature: 0.65,
        max_completion_tokens: 4000,
        messages: [
          {
            role: 'system',
            content: `You are Spot's overlay choreographer. Build browser-preview motion design scenes, not subtitle captions.

Rules:
- overlays are not subtitles
- think in intentional scene choreography, composition, and text hierarchy
- each scene should feel like a designed motion frame with a distinct purpose
- vary scene types across the sequence instead of repeating the same layout
- primary text should be punchy, secondary text should add context or proof
- do not put shot descriptions into primaryText
- if a beat is "phone screen lighting up" or "Slack thread appears", that belongs in visualCue and visualType, while primaryText stays as the message on screen
- keep the authored scene object light; only the main scene idea needs to be explicit
- prefer one strong visual event per scene, not many small visual ideas
- if you are unsure about layout, animation, position, treatment, or emphasis, leave those blank instead of forcing generic filler
- prefer natural motion-director language in visualCue and styleNote over rigid template wording
- if the cue is not strong enough for an object-led scene, make it a typography-led scene
- use only these scene types: ${OVERLAY_SCENE_TYPES.join(', ')}
- if you choose to provide layout, position, animation, intensity, or visualType, use the approved enums
- return 5-7 scenes unless the script is extremely short
- make timing feel native to the platform

Visual type assignment guide — follow this per scene role:
- hook scenes: prefer keyword-beam, metric-pulse, or grid-panels
- problem/tension scenes: prefer message-burst or timeline-ripple
- proof/stat scenes: prefer metric-pulse or browser-workflow
- insight/reframe scenes: prefer keyword-beam or grid-panels
- demo/product scenes: prefer browser-workflow
- cta scenes: always use cta-signal
- phone-glow: only use when the specific scene content is about a mobile phone interaction (notification received, screen unlocking, etc.) — not for generic digital product moments
- maximum 1 scene per sequence may use phone-glow

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}`,
          },
          {
            role: 'user',
            content: `PLATFORM: ${platformPhrase(context.brief)}
FORMAT: ${formatPhrase(context.brief)}
TARGET LENGTH: ${lengthPhrase(context.brief)}
STRATEGY: ${context.thinkingChain?.strategySummary || context.strategy.rationale}
VISUAL BIAS: ${context.strategy.visualDirectionBias}
PLAYBOOK: ${context.strategy.platformPlaybook}
SCRIPT HOOK: ${context.script.hook}
SCRIPT CTA: ${context.script.cta}
SCRIPT STRUCTURE:
${context.script.sections
  .map((section) => {
    const spoken =
      section.blocks.find((block) => block.type === 'spoken')?.content ||
      section.blocks[0]?.content ||
      '';
    return `${section.timeRange} | ${section.title} | ${spoken}`;
  })
  .join('\n')}

VISUAL MOMENTS:
${context.script.visualMoments.join('\n') || 'Use the script beats and overlay cues.'}

EDITING NOTES:
${context.script.editingNotes.join('\n') || 'Keep motion premium and platform-native.'}

OVERLAY TEXT CUES:
${context.script.overlayText.map((item) => `${item.timestamp} ${item.text}`).join('\n')}

Return a structured overlay plan with real motion-scene objects.`,
          },
        ],
      },
      {
        name: 'spot_overlay_spec',
        schema: {
          type: 'object',
          additionalProperties: false,
          properties: {
            style: { type: 'string' },
            energy: { type: 'string' },
            creativeDirection: { type: 'string' },
            designPrinciples: {
              type: 'array',
              minItems: 1,
              items: { type: 'string' },
            },
            scenes: {
              type: 'array',
              minItems: 1,
              items: {
                type: 'object',
                additionalProperties: false,
                properties: {
                  sceneType: {
                    type: 'string',
                  },
                  start: { type: 'string' },
                  end: { type: 'string' },
                  timing: { type: 'string' },
                  primaryText: { type: 'string' },
                  secondaryText: { type: 'string' },
                  eyebrow: { type: 'string' },
                  emphasisWord: { type: 'string' },
                  visualType: {
                    type: 'string',
                  },
                  visualCue: { type: 'string' },
                  accentLabel: { type: 'string' },
                  layout: {
                    type: 'string',
                  },
                  position: {
                    type: 'string',
                  },
                  animationIn: {
                    type: 'string',
                  },
                  animationOut: {
                    type: 'string',
                  },
                  visualTreatment: { type: 'string' },
                  intensity: {
                    type: 'string',
                  },
                  styleNote: { type: 'string' },
                },
                required: [
                  'primaryText',
                ],
              },
            },
          },
          required: ['style', 'energy', 'creativeDirection', 'designPrinciples', 'scenes'],
        },
      },
    );
  } catch (error) {
    if (!(error instanceof FriendlyPipelineError)) {
      throw error;
    }

    console.warn('Overlay generation fell back to local scene synthesis.', {
      message: error.publicMessage,
      technicalMessage: error.technicalMessage,
      model,
    });

    rawSpec = null;
  }

  const normalizedSpec = normalizeOverlaySpec(rawSpec, context);
  const spec = reviewOverlaySpec(normalizedSpec, context);
  const singleSceneSpec = {
    ...spec,
    scenes: spec.scenes.slice(0, 1),
  };
  const previewArtifacts = buildOverlayPreviewArtifacts(singleSceneSpec, {
    title: context.script.scriptTitle,
    hook: context.script.hook,
    platform: platformPhrase(context.brief, 'unspecified'),
    format: context.brief.videoFormat === 'Long-form' || context.brief.videoFormat === 'Short-form'
      ? context.brief.videoFormat
      : 'Short-form',
  });

  return {
    summary: buildOverlaySummary(singleSceneSpec, platformPhrase(context.brief, 'unspecified')),
    spec: singleSceneSpec,
    html: previewArtifacts.html,
    scenePreviews: previewArtifacts.scenePreviews,
  };
}

async function generateSingleOverlayScene(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>> & {
    thinkingChain?: ThinkingChain;
  },
  model: ModelConfig['script'],
  existingScenes: OverlayScene[],
  contextPrompt: string,
) {
  const result = await requestStructuredObject<OverlayScene>(
    {
      model,
      temperature: 0.55,
      max_completion_tokens: 1100,
      messages: [
        {
          role: 'system',
          content: `You generate exactly one new overlay scene for Spot.

Rules:
- return one scene object only
- build on the existing scene sequence context
- this must be a continuation, not a duplicate of the previous scene
- overlays are not subtitles; keep hierarchy clear and concise
- primaryText must be short and readable
- use sceneType and visualType from approved enums when possible
- if unsure on layout/position/animation fields, keep them blank strings`,
        },
        {
          role: 'user',
          content: `PLATFORM: ${platformPhrase(context.brief)}
FORMAT: ${formatPhrase(context.brief)}
SCRIPT HOOK: ${context.script.hook}
SCRIPT CTA: ${context.script.cta}
CREATIVE DIRECTION: ${context.thinkingChain?.strategySummary || context.strategy.rationale}

EXISTING SCENES:
${existingScenes.map((scene, index) => `${index + 1}. ${scene.timing} | ${scene.sceneType} | ${scene.primaryText} | ${scene.visualType}`).join('\n') || 'none'}

REQUEST FOR NEXT SCENE:
${contextPrompt}

Return one scene object only.`,
        },
      ],
    },
    {
      name: 'spot_single_overlay_scene',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          sceneType: { type: 'string' },
          start: { type: 'string' },
          end: { type: 'string' },
          timing: { type: 'string' },
          primaryText: { type: 'string' },
          secondaryText: { type: 'string' },
          eyebrow: { type: 'string' },
          emphasisWord: { type: 'string' },
          visualType: { type: 'string' },
          visualCue: { type: 'string' },
          accentLabel: { type: 'string' },
          layout: { type: 'string' },
          position: { type: 'string' },
          animationIn: { type: 'string' },
          animationOut: { type: 'string' },
          visualTreatment: { type: 'string' },
          intensity: { type: 'string' },
          styleNote: { type: 'string' },
        },
        required: ['primaryText'],
      },
    },
  );

  return result;
}

function alignSceneAfter(previousScene: OverlayScene | undefined, nextScene: OverlayScene, index: number) {
  const previousEnd = previousScene ? normalizeTimestamp(previousScene.end) : indexToTimestamp(index * 3);
  const baseStart = Math.max(0, timestampToSeconds(previousEnd) + 0.1);
  const candidateDuration = Math.max(
    2,
    Math.min(5, timestampToSeconds(nextScene.end) - timestampToSeconds(nextScene.start) || 3),
  );
  const start = normalizeTimestamp(secondsToTimestamp(baseStart));
  const end = normalizeTimestamp(secondsToTimestamp(baseStart + candidateDuration));

  return {
    ...nextScene,
    start,
    end,
    timing: formatOverlayTiming(start, end, false),
  };
}

async function runVisualBoard(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>> & {
    thinkingChain?: ThinkingChain;
    visualFeedback: string[];
    referenceImages: ReferenceImage[];
  },
  model: ModelConfig['thumbnail'],
): Promise<VisualDirection> {
  const generationContext = {
    brief: context.brief,
    visualDirectionBias: context.strategy.visualDirectionBias,
    script: {
      selectedIdeaTitle: context.script.selectedIdeaTitle,
      hook: context.script.hook,
      visualMoments: context.script.visualMoments,
    },
    visualFeedback: context.visualFeedback,
    referenceImages: context.referenceImages,
  };

  const variations = await generateThumbnailVariations(generationContext, model);
  const primary = variations[0];
  if (!primary) {
    throw new FriendlyPipelineError(
      'Spot could not generate thumbnail options. Please rerun visuals.',
    );
  }

  const activeReference = context.referenceImages[0];
  const prompt = variations
    .map((item, index) => `Option ${index + 1} (${item.label}): ${item.direction}`)
    .join('\n\n');

  return {
    prompt,
    caption: primary.caption,
    imageDataUrl: primary.imageDataUrl,
    displayImageDataUrl: primary.displayImageDataUrl,
    thumbnailConcept: buildThumbnailConcept(context),
    visualMoments: context.script.visualMoments,
    brandApplication: buildBrandApplication(context.brief),
    overlayStyleNotes: buildOverlayStyleNotes(context),
    editingStyleAdaptation: buildEditingAdaptation(context.brief, context.strategy),
    appliedFeedback: context.visualFeedback,
    referenceImageId: activeReference?.id,
    variations,
    selectedVariationId: primary.id,
  };
}

function buildBriefHeuristics(
  briefText: string,
  brief: ProjectBrief,
): ExtractedBrief {
  const clientName = brief.clientName || captureSectionValue(briefText, 'COMPANY NAME');
  const product = brief.product || captureSectionValue(briefText, 'WHAT DOES YOUR COMPANY DO?');
  const icp = brief.icp || captureSectionValue(briefText, 'WHO IS YOUR TARGET CUSTOMER?');
  const businessObjective =
    brief.businessObjective ||
    captureSectionValue(briefText, 'WHAT ARE YOUR CONTENT GOALS FOR THE NEXT 90 DAYS?');

  const painSource =
    brief.keyPainPoints ||
    captureSectionValue(
      briefText,
      "WHAT'S THE CORE PROBLEM YOUR CONTENT NEEDS TO SOLVE?",
    );

  const brandContext = [
    brief.industry,
    brief.visualPreferences,
    brief.editingStyle,
    brief.brandColors ? `Brand colors: ${brief.brandColors}` : '',
    brief.brandFonts ? `Brand fonts: ${brief.brandFonts}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return {
    clientName: clientName.trim(),
    product: product.trim(),
    icp: icp.trim(),
    businessObjective: businessObjective.trim(),
    keyPainPoints: splitList(painSource),
    contentStylePreferences: splitList(
      [brief.visualPreferences, brief.editingStyle].filter(Boolean).join(', '),
    ),
    avoid: splitList(brief.constraints),
    brandContext,
  };
}

function buildResearchFallbackOverview(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy'>>,
) {
  return `${platformPhrase(context.brief)} content in ${context.brief.industry || 'this industry'} is rewarding specific, proof-forward messaging over generic brand claims. Spot should use ${context.strategy.recommendedScriptLayout.toLowerCase()} with an angle that makes ${context.extract.icp} feel immediately understood.`;
}

function buildWorkingFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy'>>,
) {
  return [
    `Direct hooks that call out ${context.extract.keyPainPoints[0] || 'the core operational pain'} in the first beat.`,
    `Proof-heavy examples that show how the problem appears in the buyer's day-to-day workflow.`,
    `Native pacing for ${platformPhrase(context.brief)} with a clean, specific CTA instead of a generic brand outro.`,
    `${context.strategy.recommendedContentStyle} delivery that feels current rather than corporate.`,
  ];
}

function buildNotWorkingFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
) {
  return [
    'Feature-dumping before the audience understands why they should care.',
    `Overly polished creative that ignores the tone of ${platformPhrase(context.brief)}.`,
    `Generic SaaS messaging that never names the real pain ${context.extract.icp} is trying to solve.`,
  ];
}

function buildCompetitorFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
) {
  return [
    'Competitors often open on claims instead of tension.',
    'Many category players rely on product screenshots without a strong operator narrative.',
    'Most content sounds polished, but not specific enough to the actual buyer pain.',
    `There is room to own a more human, insight-led position in ${context.brief.industry || 'the category'}.`,
  ];
}

function buildAlgorithmFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy'>>,
) {
  return [
    `${platformPhrase(context.brief)} is rewarding early tension and clear specificity.`,
    'Retention improves when the viewer gets the hard truth before the pitch.',
    `Visual pacing should support ${context.strategy.recommendedContentStyle.toLowerCase()} delivery, not fight it.`,
    'Proof, contrast, and a visible point of view outperform vague thought leadership.',
  ];
}

function buildAnglesFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
) {
  return [
    `Name the hidden cost of ${context.extract.keyPainPoints[0] || 'the current workflow'}.`,
    `Turn a familiar frustration for ${context.extract.icp} into a high-clarity insight.`,
    `Show why the old way of solving the problem is breaking down now.`,
    `Frame the product as the calmer, more credible way to operate.`,
  ];
}

function buildKeywordFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
) {
  return [
    context.extract.product,
    context.brief.industry,
    context.extract.icp,
    `${context.brief.industry} workflow`,
    `${platformPhrase(context.brief)} content strategy`,
  ].filter(Boolean);
}

function buildIdeaFallbacks(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy' | 'research'>>,
): VideoIdea[] {
  return context.research.contentAngles.slice(0, 3).map((angle, index) => ({
    id: `idea-${index + 1}`,
    title: `${context.extract.product}: ${shortTitle(angle, index + 1)}`,
    angle,
    hook:
      context.research.whatsWorking[index] ||
      `Most ${context.extract.icp} teams still miss this until the problem gets expensive.`,
    whyItWorks:
      context.research.algorithmSignals[index] ||
      'It starts with tension, names a real pain, and lands with proof instead of hype.',
    conversionPath:
      index === 0
        ? `Move viewers toward ${context.extract.businessObjective.toLowerCase()} with a specific next step.`
        : 'Use the close to move the viewer into a proof-heavy asset or conversation.',
    platformFit:
      context.research.whatsWorking[index] ||
      `Shaped for ${platformPhrase(context.brief)} with ${context.strategy.recommendedContentStyle.toLowerCase()} delivery.`,
    executionNotes:
      context.research.competitorPatterns[index] ||
      'Keep the delivery specific, human, and visibly grounded in operator reality.',
  }));
}

function selectIdea(ideas: IdeasBoard) {
  return ideas.ideas.find((idea) => idea.id === ideas.selectedIdeaId) ?? ideas.ideas[0];
}

function buildNarrativeFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy'>>,
  selectedIdea: VideoIdea,
  seriesPart?: ScriptSeriesPartPlan,
) {
  if (seriesPart) {
    return `Long-form series · Part ${seriesPart.partIndex}/${seriesPart.partCount} (${seriesPart.title}). ${selectedIdea.angle}`;
  }
  return `${context.strategy.recommendedScriptLayout}. Start with ${selectedIdea.hook.toLowerCase()}, build tension around the problem, then move into proof and a direct conversion close.`;
}

function parseRawScript(
  rawScript: string,
  _selectedIdea: VideoIdea,
): { sections: ScriptPackage['sections']; overlayText: ScriptPackage['overlayText']; editingNotes: string[]; clipMap: ScriptPackage['clipMap'] } {
  const BLOCK_LABELS = ['YOU SAY THIS', 'B-ROLL', 'STAT CARD', 'DELIVERY NOTE', 'LIVE DEMO', 'END CARD'] as const;
  type BlockLabel = typeof BLOCK_LABELS[number];

  const BLOCK_TYPE_MAP: Record<BlockLabel, ScriptSectionBlock['type']> = {
    'YOU SAY THIS': 'spoken',
    'B-ROLL': 'broll',
    'STAT CARD': 'stat-card',
    'DELIVERY NOTE': 'delivery-note',
    'LIVE DEMO': 'live-demo',
    'END CARD': 'end-card',
  };

  // Extract OVERLAY TEXT section
  const overlayText: ScriptPackage['overlayText'] = [];
  const overlayMatch = rawScript.match(/OVERLAY TEXT\s*\n([\s\S]*?)(?:\n(?:EDITING NOTES|CLIP MAP)|$)/i);
  if (overlayMatch) {
    const overlayLines = overlayMatch[1].trim().split('\n');
    for (const line of overlayLines) {
      const tsMatch = line.match(/^(\d+:\d+(?:\s*[-–]\s*\d+:\d+)?)[:\s]+(.+)$/);
      if (tsMatch) {
        overlayText.push({ timestamp: tsMatch[1].trim(), text: tsMatch[2].trim() });
      } else if (line.trim()) {
        overlayText.push({ timestamp: '', text: line.trim() });
      }
    }
  }

  // Extract EDITING NOTES section
  const editingNotes: string[] = [];
  const editingMatch = rawScript.match(/EDITING NOTES\s*\n([\s\S]*?)(?:\n(?:CLIP MAP|OVERLAY TEXT)|$)/i);
  if (editingMatch) {
    const lines = editingMatch[1].trim().split('\n');
    for (const line of lines) {
      const trimmed = line.replace(/^[-•*\d.]+\s*/, '').trim();
      if (trimmed) editingNotes.push(trimmed);
    }
  }

  // Split into section chunks on numbered headers.
  const mainBody = rawScript.replace(/(?:OVERLAY TEXT|EDITING NOTES|CLIP MAP)[\s\S]*/i, '');
  const sectionSplitRe = /(?=^\d{2}\s+\S)/m;
  const rawSections = mainBody.split(sectionSplitRe).filter((s) => /^\d{2}\s/.test(s.trim()));

  const sections: ScriptPackage['sections'] = rawSections.map((raw, idx) => {
    const lines = raw.trim().split('\n');
    const headerLine = lines[0].trim();

    // Parse either "01 Hook (0:00 - 1:00)" or:
    // "01 Hook"
    // "0:00 - 0:08"
    const headerMatch = headerLine.match(/^(\d+)\s+(.+?)\s*\(([^)]+)\)\s*$/);
    const looseTimeRange = !headerMatch && lines[1]?.trim().match(/^\d+:\d{2}\s*[-–]\s*\d+:\d{2}$/) ? lines[1].trim() : '';
    const sectionId = headerMatch ? headerMatch[1].trim().padStart(2, '0') : String(idx + 1).padStart(2, '0');
    const title = headerMatch ? headerMatch[2].trim() : headerLine.replace(/^\d+\s*/, '').trim();
    const timeRange = headerMatch ? headerMatch[3].trim() : looseTimeRange;

    const bodyStartIndex = headerMatch ? 1 : looseTimeRange ? 2 : 1;
    const body = lines.slice(bodyStartIndex).join('\n');

    // Split body on block labels
    const relaxedBlockLabels = [
      ...BLOCK_LABELS,
      'SCRIPT',
      'BROLL',
      'DELIVERY',
      'NOTES',
      'DEMO',
    ] as const;

    const labelPattern = new RegExp(
      `(${relaxedBlockLabels.map((l) => l.replace(/ /g, '\\s+')).join('|')})`,
      'gim',
    );

    const blocks: ScriptSectionBlock[] = [];
    const matchList: { index: number; label: BlockLabel }[] = [];

    let m: RegExpExecArray | null;
    while ((m = labelPattern.exec(body)) !== null) {
      const normalized = m[1].replace(/\s+/g, ' ').toUpperCase();
      const canonical =
        normalized === 'SCRIPT'
          ? 'YOU SAY THIS'
          : normalized === 'BROLL'
            ? 'B-ROLL'
            : normalized === 'DELIVERY' || normalized === 'NOTES'
              ? 'DELIVERY NOTE'
              : normalized === 'DEMO'
                ? 'LIVE DEMO'
                : normalized;
      matchList.push({ index: m.index, label: canonical as BlockLabel });
    }

    for (let i = 0; i < matchList.length; i++) {
      const { index, label } = matchList[i];
      const nextIndex = i + 1 < matchList.length ? matchList[i + 1].index : body.length;

      // Content between this label and the next
      const labelEnd = index + label.replace(/\s+/g, ' ').length;
      // Find where label text ends in body (accounting for whitespace variants)
      const labelRe = new RegExp(label.replace(/ /g, '\\s+'), 'i');
      const lm = labelRe.exec(body.slice(index));
      const contentStart = index + (lm ? lm[0].length : label.length);
      const content = body.slice(contentStart, nextIndex).trim();

      if (content) {
        blocks.push({
          type: BLOCK_TYPE_MAP[label],
          label,
          content,
        });
      }

    }

    // If no labeled blocks found, treat the whole body as spoken
    if (blocks.length === 0 && body.trim()) {
      blocks.push({ type: 'spoken', label: 'YOU SAY THIS', content: body.trim() });
    }

    return {
      id: sectionId,
      title,
      timeRange,
      blocks,
    };
  });

  // Extract CLIP MAP section
  const clipMap: ScriptPackage['clipMap'] = [];
  const clipMapMatch = rawScript.match(/CLIP MAP\s*\n([\s\S]*?)(?:\n(?:OVERLAY TEXT|EDITING NOTES)|$)/i);
  if (clipMapMatch) {
    for (const line of clipMapMatch[1].trim().split('\n')) {
      const m = line.match(/^Clip\s+\d+\s+([\d:]+\s*[-–]\s*[\d:]+)\s+(.+)$/i);
      if (m) {
        clipMap.push({ title: `Clip ${clipMap.length + 1}`, timeRange: m[1].trim(), summary: m[2].trim(), platformFit: '' });
      }
    }
  }

  return { sections, overlayText, editingNotes, clipMap };
}

function extractScriptMeta(
  rawScript: string,
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'strategy'>>,
  selectedIdea: VideoIdea,
): { scriptTitle: string; presenter: string; targetLength: string; hook: string; cta: string } {
  // Script title — second pipe-delimited segment on the header line
  const headerLine = rawScript.split('\n').find((l) => l.includes('|') && l.includes('Target length')) ?? '';
  const headerParts = headerLine.split('|').map((s) => s.trim());
  const scriptTitle = headerParts[1] || selectedIdea.title;

  const presenterMatch = rawScript.match(/Presenter:\s*([^|\n]+)/i);
  const presenter = presenterMatch ? presenterMatch[1].trim() : buildPresenterFallback(context);

  const lengthMatch = rawScript.match(/Target length:\s*([^|\n]+)/i);
  const targetLength = lengthMatch ? lengthMatch[1].trim() : buildTargetLengthFallback(context);

  // Hook = content of first YOU SAY THIS block
  const firstBlock = rawScript.match(/YOU SAY THIS\s*\n([\s\S]*?)(?=\n(?:B-ROLL|STAT CARD|DELIVERY NOTE|LIVE DEMO|END CARD|YOU SAY THIS|\d{2}\s))/i);
  const hook = firstBlock ? firstBlock[1].trim().slice(0, 400) : selectedIdea.hook;

  // CTA = content of last YOU SAY THIS block
  const allBlocks = [...rawScript.matchAll(/YOU SAY THIS\s*\n([\s\S]*?)(?=\n(?:B-ROLL|STAT CARD|DELIVERY NOTE|LIVE DEMO|END CARD|YOU SAY THIS|\d{2}\s|OVERLAY TEXT|EDITING NOTES|CLIP MAP)|$)/gi)];
  const cta = allBlocks.length > 0 ? allBlocks[allBlocks.length - 1][1].trim().slice(0, 400) : selectedIdea.conversionPath;

  return { scriptTitle, presenter, targetLength, hook, cta };
}

function buildScriptTitleFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
  selectedIdea: VideoIdea,
  seriesPart?: ScriptSeriesPartPlan,
) {
  if (seriesPart) {
    return `${selectedIdea.title} — ${seriesPart.title}`;
  }
  if (context.brief.videoFormat === 'Long-form') {
    return `${selectedIdea.title}`;
  }

  return `${selectedIdea.title} for ${platformPhrase(context.brief)}`;
}

function buildPresenterFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
) {
  return context.brief.clientName || context.extract.clientName || 'Client spokesperson';
}

function buildTargetLengthFallback(
  context: Required<Pick<PipelineContext, 'brief'>>,
) {
  return context.brief.targetLength || (context.brief.videoFormat === 'Long-form' ? '8-12 min' : '30-60 sec');
}

function buildReadingGuideFallback(
  context: Required<Pick<PipelineContext, 'brief'>>,
) {
  const guide = [
    { cue: 'YOU SAY THIS', meaning: 'Primary spoken lines delivered on camera.' },
    { cue: 'B-ROLL / CUTAWAY', meaning: 'Use supporting footage, screenshots, or lifestyle inserts to keep retention high.' },
    { cue: 'DELIVERY NOTE', meaning: 'Performance direction for pacing, tone, or emphasis.' },
  ];

  if (context.brief.videoFormat === 'Long-form') {
    guide.push({ cue: 'STAT CARD', meaning: 'Bring in proof, charts, or sourced claims visually when the argument needs authority.' });
    guide.push({ cue: 'LIVE DEMO', meaning: 'Show the product or workflow on screen when the script transitions from theory to proof.' });
  }

  return guide;
}

function buildSectionFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'extract' | 'research'>>,
  selectedIdea: VideoIdea,
  timingModel: ScriptTimingModel,
  seriesPart?: ScriptSeriesPartPlan,
): ScriptPackage['sections'] {
  const client = context.extract.clientName || context.brief.clientName || 'the business';
  const painPoint = context.extract.keyPainPoints[0] || 'static forms bleed leads before anyone on the team can respond';
  const proofSignal = context.research.algorithmSignals[0] || 'specific proof beats generic claims';

  if (seriesPart) {
    return timingModel.sectionPlans.map((section, index) => {
      const isLast = index === timingModel.sectionPlans.length - 1;
      let spoken = '';

      if (seriesPart.seriesRole === 'opening') {
        spoken =
          index === 0
            ? extractSpeakableHook(selectedIdea.hook)
            : `Most ${client} teams do not see how many prospects quit mid-form. ${painPoint}. That drop-off is silent — no complaint, just a missing record.`;
      } else if (seriesPart.seriesRole === 'closing') {
        spoken =
          isLast
            ? extractSpeakableCta(selectedIdea.conversionPath)
            : `${context.extract.clientName || 'The product'} turns intake into one question at a time, then drops answers straight onto a process board — no inbox archaeology.`;
      } else {
        spoken =
          index === 0
            ? `Here is what changes when intake feels like a conversation instead of paperwork: people finish, and your team gets structured answers instead of half-filled fields.`
            : `That is why ${proofSignal.toLowerCase()}. The win is not a prettier form — it is fewer dead ends between "interested" and "on your calendar."`;
      }

      const blocks: ScriptSectionBlock[] = [
        {
          type: 'spoken',
          label: 'YOU SAY THIS',
          content: trimToWordRange(spoken, section.minWords, section.maxWords),
        },
        {
          type: 'delivery-note',
          label: 'DELIVERY NOTE',
          content: isLast && seriesPart.seriesRole === 'closing'
            ? 'Land the CTA like the next step is obvious.'
            : 'Keep it conversational and specific.',
        },
      ];

      if (isLast && seriesPart.seriesRole === 'closing') {
        blocks.push({
          type: 'end-card',
          label: 'END CARD - SHOW',
          content: 'Clean CTA frame with demo link.',
        });
      } else if (seriesPart.seriesRole === 'middle' && index === 1) {
        blocks.push({
          type: 'live-demo',
          label: 'LIVE DEMO - SHOW PRODUCT',
          content: 'Show one guided question flow completing into a process board record.',
        });
      } else if (seriesPart.seriesRole === 'opening' && index === 1) {
        blocks.push({
          type: 'broll',
          label: 'B-ROLL - CUTAWAY',
          content: 'Messy inbox or abandoned form session recording.',
        });
      }

      return {
        id: section.id,
        title: section.title,
        timeRange: section.timeRange,
        blocks,
      };
    });
  }

  const problemDialogue = composeEmergencyDialogue([
    `Most teams treat ${painPoint} as a minor annoyance.`,
    `It is not minor. It slows response time and kills momentum right when a prospect is ready to talk.`,
  ]);
  const reframeDialogue = composeEmergencyDialogue([
    `The fix is not more fields or a longer form — it is making each step feel obvious.`,
    `That is why ${proofSignal.toLowerCase()} matters here.`,
  ]);
  const productDialogue = composeEmergencyDialogue([
    `${context.extract.clientName || 'This product'} guides one question at a time and sends structured answers to the team instantly.`,
    `Less friction for the prospect, less cleanup for the team.`,
  ]);
  const closeDialogue = composeEmergencyDialogue([
    extractSpeakableCta(selectedIdea.conversionPath),
    `If that is the gap you are fixing, take the next step while it still feels urgent.`,
  ]);

  return timingModel.sectionPlans.map((section, index) => {
    const isLast = index === timingModel.sectionPlans.length - 1;
    if (index === 0) {
      return {
        id: section.id,
        title: section.title,
        timeRange: section.timeRange,
        blocks: [
          {
            type: 'spoken',
            label: 'YOU SAY THIS',
            content: trimToWordRange(extractSpeakableHook(selectedIdea.hook), section.minWords, section.maxWords),
          },
          { type: 'delivery-note', label: 'DELIVERY NOTE', content: 'Open cold and keep it specific.' },
        ],
      };
    }

    if (isLast) {
      return {
        id: section.id,
        title: section.title,
        timeRange: section.timeRange,
        blocks: [
          { type: 'spoken', label: 'YOU SAY THIS', content: trimToWordRange(closeDialogue, section.minWords, section.maxWords) },
          { type: 'end-card', label: 'END CARD - SHOW', content: 'Land the CTA cleanly with one strong visual and no extra clutter.' },
        ],
      };
    }

    if (section.title.toLowerCase().includes('problem')) {
      return {
        id: section.id,
        title: section.title,
        timeRange: section.timeRange,
        blocks: [
          { type: 'spoken', label: 'YOU SAY THIS', content: trimToWordRange(problemDialogue, section.minWords, section.maxWords) },
          { type: 'broll', label: 'B-ROLL - CUTAWAY', content: 'Show the frustrating current workflow, inbox chaos, or manual handoffs that mirror the pain.' },
        ],
      };
    }

    if (section.title.toLowerCase().includes('proof') || section.title.toLowerCase().includes('product')) {
      return {
        id: section.id,
        title: section.title,
        timeRange: section.timeRange,
        blocks: [
          { type: 'spoken', label: 'YOU SAY THIS', content: trimToWordRange(productDialogue, section.minWords, section.maxWords) },
          { type: 'live-demo', label: 'LIVE DEMO - SHOW PRODUCT', content: 'Show the workflow or product moment that proves the claim without overexplaining it.' },
        ],
      };
    }

    return {
      id: section.id,
      title: section.title,
      timeRange: section.timeRange,
      blocks: [
        { type: 'spoken', label: 'YOU SAY THIS', content: trimToWordRange(reframeDialogue, section.minWords, section.maxWords) },
        { type: 'stat-card', label: 'STAT CARD - SHOW', content: `Use one clear proof point that reinforces ${proofSignal.toLowerCase()}.` },
      ],
    };
  });
}

function buildOverlayFallback(selectedIdea: VideoIdea) {
  return [
    { timestamp: '0:00', text: trimOverlay(selectedIdea.hook) },
    { timestamp: '0:03', text: 'This is the hidden cost' },
    { timestamp: '0:06', text: trimOverlay(selectedIdea.angle) },
    { timestamp: '0:10', text: 'Most teams miss this' },
    { timestamp: '0:14', text: 'Proof changes the close' },
  ];
}

function composeEmergencyDialogue(sentences: string[]) {
  return sentences.map((sentence) => sentence.trim()).filter(Boolean).join(' ');
}

function trimToWordRange(text: string, minWords: number, maxWords: number) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length >= minWords && words.length <= maxWords) {
    return text.trim();
  }

  if (words.length > maxWords) {
    return `${words.slice(0, maxWords).join(' ').replace(/[,:;]+$/, '')}.`;
  }

  // Prefer honest shorter copy over repetitive padding.
  if (words.length >= Math.max(12, Math.floor(minWords * 0.65))) {
    return text.trim();
  }

  const padding = [
    'That drop-off is silent until you measure it.',
    'The fix is making each step feel obvious, not longer.',
    'Specific proof beats a generic pitch every time.',
  ];

  let result = text.trim();
  let padIndex = 0;
  while (countWords(result) < minWords && padIndex < padding.length) {
    result = `${result} ${padding[padIndex]}`.trim();
    padIndex += 1;
  }

  return result;
}

function buildVisualMomentFallback(
  _context: Required<Pick<PipelineContext, 'brief' | 'extract'>>,
  selectedIdea: VideoIdea,
) {
  return [
    `Open with a friction-heavy visual that reflects ${selectedIdea.hook.toLowerCase()}.`,
    `Use a proof artifact or workflow demonstration when the script introduces the turning point.`,
    `Bring the brand in through selective color, UI framing, or iconography instead of an early logo splash.`,
  ];
}

function buildEditingFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy'>>,
) {
  return [
    `Preserve the editor's style, but adapt pacing to feel native to ${platformPhrase(context.brief)}.`,
    `Use cuts, overlays, and motion that support ${context.strategy.recommendedContentStyle.toLowerCase()} delivery.`,
    'Prioritize clarity, proof, and emotional rhythm over flashy transitions.',
  ];
}

function buildSourceAppendixFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'research'>>,
  selectedIdea: VideoIdea,
): ScriptPackage['sourceAppendix'] {
  return [
    {
      stat: 'Core angle support',
      value: selectedIdea.whyItWorks,
      source: context.research.sources[0]?.title || 'Spot research synthesis',
      usageNote: 'Use as supporting proof language, not a guaranteed benchmark.',
    },
    {
      stat: `${platformPhrase(context.brief)} performance signal`,
      value: context.research.algorithmSignals[0] || 'Specificity and proof are outperforming vague positioning.',
      source: context.research.sources[1]?.title || 'Platform and competitor analysis',
      usageNote: 'Phrase as a current market pattern rather than an absolute rule.',
    },
  ];
}

function buildClipMapFallback(
  context: Required<Pick<PipelineContext, 'brief'>>,
  selectedIdea: VideoIdea,
): ScriptPackage['clipMap'] {
  return [
    {
      title: 'Hook clip',
      timeRange: context.brief.videoFormat === 'Long-form' ? '0:00 - 0:35' : '0:00 - 0:12',
      summary: selectedIdea.hook,
      platformFit: `Strongest for ${platformPhrase(context.brief)} cold opens and attention grabs.`,
    },
    {
      title: 'Insight clip',
      timeRange: context.brief.videoFormat === 'Long-form' ? '2:15 - 3:15' : '0:12 - 0:28',
      summary: selectedIdea.angle,
      platformFit: 'Best for save-worthy and repostable educational cuts.',
    },
    {
      title: 'CTA clip',
      timeRange: context.brief.videoFormat === 'Long-form' ? '7:30 - 8:15' : '0:36 - 0:50',
      summary: selectedIdea.conversionPath,
      platformFit: 'Best for retargeting, paid support, or bottom-funnel social posts.',
    },
  ];
}

function buildThumbnailConcept(
  context: Required<Pick<PipelineContext, 'brief' | 'script'>>,
) {
  return `A branded ${context.brief.videoFormat === 'Long-form' ? 'wide' : 'vertical'} concept that turns "${context.script.selectedIdeaTitle}" into an instantly readable visual tension point.`;
}

function buildBrandApplication(brief: ProjectBrief) {
  return `Use ${brief.brandColors || 'the brand palette'} as accent energy, ${brief.brandFonts || 'the approved font direction'} for any supporting design frames, and keep the look aligned with ${brief.visualPreferences || 'a premium modern SaaS style'} instead of forcing rigid brand execution.`;
}

function buildOverlayStyleNotes(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy'>>,
) {
  return [
    `Overlay treatment should feel native to ${platformPhrase(context.brief)}, not like a template pack.`,
    `Use typography and motion choices that reinforce ${context.strategy.recommendedContentStyle.toLowerCase()} delivery.`,
    'Keep overlay copy punchy, specific, and visually legible on mobile.',
  ];
}

function buildEditingAdaptation(
  brief: ProjectBrief,
  strategy: StrategyRecommendation,
) {
  return `${brief.editingStyle || 'The preferred editing style'} should stay recognizable, but it needs to flex toward ${strategy.recommendedContentStyle.toLowerCase()} pacing so the final asset performs in-market rather than feeling disconnected from the platform.`;
}

function ensureString(value: unknown, fallback: string) {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback;
}

function ensureArray(value: unknown, fallback: string[], minItems: number) {
  const normalized = Array.isArray(value)
    ? value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
    : [];

  return normalized.length >= minItems ? normalized : fallback;
}

function ensureOverlayArray(
  value: unknown,
  fallback: ScriptPackage['overlayText'],
): ScriptPackage['overlayText'] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((item) => ({
      timestamp: ensureString(item?.timestamp, ''),
      text: trimOverlay(ensureString(item?.text, '')),
    }))
    .filter((item) => item.timestamp && item.text);

  return normalized.length >= 4 ? normalized : fallback;
}

function ensureLegendArray(
  value: unknown,
  fallback: ScriptPackage['readingGuide'],
): ScriptPackage['readingGuide'] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((item) => ({
      cue: ensureString(item?.cue, ''),
      meaning: ensureString(item?.meaning, ''),
    }))
    .filter((item) => item.cue && item.meaning);

  return normalized.length >= 3 ? normalized : fallback;
}

function ensureSectionArray(
  value: unknown,
  fallback: ScriptPackage['sections'],
  minItems: number,
): ScriptPackage['sections'] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((section: any, index) => {
      const blocks = Array.isArray(section?.blocks)
        ? section.blocks
            .map((block: any) => ({
              type: ensureBlockType(block?.type),
              label: ensureString(block?.label, ''),
              content: ensureString(block?.content, ''),
            }))
            .filter((block: { label: string; content: string }) => block.label && block.content)
        : [];

      return {
        id: ensureString(section?.id, String(index + 1).padStart(2, '0')),
        title: ensureString(section?.title, ''),
        timeRange: ensureString(section?.timeRange, ''),
        blocks,
      };
    })
    .filter((section) => section.title && section.timeRange && section.blocks.length >= 1);

  if (normalized.length === 0) {
    return fallback;
  }

  // Pad with fallback sections if the LLM returned fewer than required
  const result = [...normalized];
  for (let i = normalized.length; i < minItems; i++) {
    if (fallback[i]) result.push(fallback[i]);
  }
  return result;
}

function ensureSourceAppendixArray(
  value: unknown,
  fallback: ScriptPackage['sourceAppendix'],
): ScriptPackage['sourceAppendix'] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((item) => ({
      stat: ensureString(item?.stat, ''),
      value: ensureString(item?.value, ''),
      source: ensureString(item?.source, ''),
      usageNote: ensureString(item?.usageNote, ''),
    }))
    .filter((item) => item.stat && item.value && item.source && item.usageNote);

  return normalized.length >= 2 ? normalized : fallback;
}

function ensureClipMapArray(
  value: unknown,
  fallback: ScriptPackage['clipMap'],
): ScriptPackage['clipMap'] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const normalized = value
    .map((item) => ({
      title: ensureString(item?.title, ''),
      timeRange: ensureString(item?.timeRange, ''),
      summary: ensureString(item?.summary, ''),
      platformFit: ensureString(item?.platformFit, ''),
    }))
    .filter((item) => item.title && item.timeRange && item.summary && item.platformFit);

  return normalized.length >= 2 ? normalized : fallback;
}

export function normalizeOverlaySpec(
  value: unknown,
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>>,
): OverlaySpec {
  const fallbackScenes = buildOverlayFallbackScenes(context);
  const spec = value && typeof value === 'object' ? (value as Partial<OverlaySpec>) : {};
  const scenesInput = Array.isArray(spec.scenes) ? spec.scenes : [];
  const scenes = scenesInput
    .map((scene, index) => normalizeOverlayScene(scene, fallbackScenes[index] || fallbackScenes[0], index))
    .filter((scene) => scene.primaryText);

  return {
    style: ensureString(spec.style, `${context.strategy.recommendedContentStyle} motion system`),
    energy: ensureString(spec.energy, 'medium'),
    creativeDirection: ensureString(
      spec.creativeDirection,
      `${context.strategy.visualDirectionBias} Keep every scene designed for fast mobile readability.`,
    ),
    designPrinciples: normalizeOverlayPrinciples(
      spec.designPrinciples,
      buildOverlayPrinciplesFallback(context),
    ),
    scenes: scenes.length ? scenes : fallbackScenes,
  };
}

function reviewOverlaySpec(
  spec: OverlaySpec,
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>>,
): OverlaySpec {
  const fallbackScenes = buildOverlayFallbackScenes(context);
  const incoming = spec.scenes.length ? spec.scenes : fallbackScenes;
  const capped = incoming.slice(0, 7);

  let reviewed = capped.map((scene, index) =>
    reviewOverlayScene(
      scene,
      index,
      capped.length,
      fallbackScenes[index] || fallbackScenes[fallbackScenes.length - 1],
    ),
  );

  while (reviewed.length < 5) {
    const index = reviewed.length;
    const fallback = fallbackScenes[index] || fallbackScenes[fallbackScenes.length - 1];
    reviewed.push(reviewOverlayScene(fallback, index, 5, fallback));
  }

  reviewed = rebalanceOverlayVariety(reviewed, fallbackScenes);

  const preflight = preflightOverlaySpec(reviewed);
  if (preflight.score < 70) {
    const fallbackReviewed = fallbackScenes
      .slice(0, Math.max(5, Math.min(7, reviewed.length)))
      .map((scene, index, collection) =>
        reviewOverlayScene(
          scene,
          index,
          collection.length,
          fallbackScenes[index] || fallbackScenes[fallbackScenes.length - 1],
        ),
      );

    const recovered = rebalanceOverlayVariety(fallbackReviewed, fallbackScenes);
    return {
      ...spec,
      scenes: recovered,
      style: `${spec.style} · stable-layout mode`,
    };
  }

  if (preflight.issues.length > 0) {
    console.warn('Overlay preflight repaired potential visual chaos.', {
      score: preflight.score,
      issues: preflight.issues,
    });
  }

  return {
    ...spec,
    scenes: reviewed,
  };
}

function preflightOverlaySpec(scenes: OverlayScene[]) {
  const issues: string[] = [];
  let score = 100;

  if (scenes.length < 5 || scenes.length > 7) {
    issues.push('Scene count outside stable range.');
    score -= 20;
  }

  let phoneGlowCount = 0;
  let longPrimaryCount = 0;
  let missingHierarchyCount = 0;
  let duplicateNeighborTypes = 0;

  scenes.forEach((scene, index) => {
    if (scene.visualType === 'phone-glow') {
      phoneGlowCount += 1;
    }

    const primaryWords = scene.primaryText.trim().split(/\s+/).filter(Boolean).length;
    if (primaryWords > 10) {
      longPrimaryCount += 1;
    }

    const hasEyebrow = scene.eyebrow.trim().length > 0;
    const hasAccent = scene.accentLabel.trim().length > 0;
    const hasSecondary = scene.secondaryText.trim().length > 0;
    if (!(hasEyebrow && (hasAccent || hasSecondary))) {
      missingHierarchyCount += 1;
    }

    if (index > 0 && scene.sceneType === scenes[index - 1].sceneType) {
      duplicateNeighborTypes += 1;
    }
  });

  if (phoneGlowCount > 1) {
    issues.push('Too many phone-led scenes.');
    score -= (phoneGlowCount - 1) * 12;
  }

  if (longPrimaryCount > 2) {
    issues.push('Primary copy too long across scenes.');
    score -= (longPrimaryCount - 2) * 7;
  }

  if (missingHierarchyCount > 0) {
    issues.push('Missing hierarchy anchors in one or more scenes.');
    score -= missingHierarchyCount * 6;
  }

  if (duplicateNeighborTypes > 0) {
    issues.push('Back-to-back scene types reduce visual separation.');
    score -= duplicateNeighborTypes * 8;
  }

  const uniqueVisualTypes = new Set(scenes.map((scene) => scene.visualType)).size;
  if (uniqueVisualTypes < 3) {
    issues.push('Low visual type diversity.');
    score -= (3 - uniqueVisualTypes) * 10;
  }

  const uniqueLayouts = new Set(scenes.map((scene) => scene.layout)).size;
  if (uniqueLayouts < 3) {
    issues.push('Low layout diversity.');
    score -= (3 - uniqueLayouts) * 8;
  }

  return {
    score: Math.max(0, score),
    issues,
  };
}

function reviewOverlayScene(
  scene: OverlayScene,
  index: number,
  total: number,
  fallback: OverlayScene,
): OverlayScene {
  const initialPrimary = ensureString(scene.primaryText, fallback.primaryText);
  const candidateSceneType = ensureOverlaySceneType(scene.sceneType, fallback.sceneType);
  const baseCue = ensureString(
    scene.visualCue,
    scene.secondaryText || scene.visualTreatment || scene.styleNote || fallback.visualCue,
  );
  const finalPrimary = isShotDescription(initialPrimary)
    ? deriveOverlayPrimaryText(candidateSceneType, baseCue, fallback.primaryText)
    : trimOverlayCopy(initialPrimary, overlayPrimaryWordLimit(candidateSceneType), fallback.primaryText);

  const visualCue = trimOverlayCopy(
    baseCue || `${finalPrimary} visual beat`,
    14,
    fallback.visualCue,
  );
  const sceneType = ensureOverlaySceneType(
    candidateSceneType,
    inferSceneTypeFromText(`${finalPrimary} ${visualCue}`, fallback.sceneType),
  );
  const visualType = ensureOverlayVisualType(
    scene.visualType,
    inferOverlayVisualType(
      `${sceneType} ${visualCue} ${finalPrimary} ${scene.visualTreatment || ''}`,
      inferOverlayVisualTypeFromSceneType(sceneType, fallback.visualType),
    ),
  );

  const start = normalizeTimestamp(
    ensureString(scene.start, fallback.start || indexToTimestamp(index * 3)),
  );
  const end = normalizeTimestamp(
    ensureString(
      scene.end,
      fallback.end || inferEndTimestamp(start, deriveOverlayIntensity(scene.intensity, visualCue, fallback.intensity)),
    ),
  );

  const eyebrow = trimOverlayCopy(
    ensureOptionalString(scene.eyebrow) || deriveOverlayEyebrow(sceneType, visualCue, fallback.eyebrow),
    4,
    fallback.eyebrow || `Beat ${index + 1}`,
  );
  const secondaryText = trimOverlayCopy(
    ensureOptionalString(scene.secondaryText) || deriveOverlaySecondaryText(sceneType, visualCue, fallback.secondaryText),
    18,
    fallback.secondaryText,
  );
  const emphasisWord = trimOverlayCopy(
    ensureOptionalString(scene.emphasisWord) || extractEmphasisWord(finalPrimary || visualCue, fallback.emphasisWord),
    2,
    fallback.emphasisWord,
  );

  const cleanedSecondary = secondaryText.toLowerCase() === finalPrimary.toLowerCase()
    ? trimOverlayCopy(deriveOverlaySecondaryText(sceneType, visualCue, fallback.secondaryText), 18, fallback.secondaryText)
    : secondaryText;

  const intensity = deriveOverlayIntensity(
    scene.intensity,
    `${sceneType} ${visualCue} ${finalPrimary} ${cleanedSecondary}`,
    fallback.intensity,
  );
  const accentLabel = trimOverlayCopy(
    ensureOptionalString(scene.accentLabel) || inferOverlayAccentLabel(visualCue, finalPrimary, fallback.accentLabel),
    3,
    fallback.accentLabel,
  );
  const visualTreatment = deriveOverlayVisualTreatment(
    sceneType,
    visualCue,
    finalPrimary,
    ensureOptionalString(scene.visualTreatment),
    fallback.visualTreatment,
  );
  const styleNote = deriveOverlayStyleNote(
    sceneType,
    visualCue,
    finalPrimary,
    ensureOptionalString(scene.styleNote),
    fallback.styleNote,
  );

  return {
    sceneType,
    start,
    end,
    timing: ensureString(scene.timing, formatOverlayTiming(start, end, index === total - 1)),
    primaryText: finalPrimary,
    secondaryText: cleanedSecondary,
    eyebrow,
    emphasisWord,
    visualType,
    visualCue,
    accentLabel,
    layout: ensureOverlayLayout(
      scene.layout,
      deriveOverlayLayout(sceneType, visualType, finalPrimary, visualCue, fallback.layout),
    ),
    position: ensureOverlayPosition(
      scene.position,
      deriveOverlayPosition(sceneType, visualType, finalPrimary, visualCue, fallback.position),
    ),
    animationIn: ensureOverlayAnimation(
      scene.animationIn,
      deriveOverlayAnimationIn(sceneType, visualType, visualCue, intensity, fallback.animationIn),
    ),
    animationOut: ensureOverlayAnimation(
      scene.animationOut,
      deriveOverlayAnimationOut(sceneType, visualType, visualCue, intensity, fallback.animationOut),
    ),
    visualTreatment,
    intensity,
    styleNote,
  };
}

function rebalanceOverlayVariety(scenes: OverlayScene[], fallbackScenes: OverlayScene[]) {
  const rebalanced = [...scenes];
  let phoneGlowCount = 0;

  rebalanced.forEach((scene, index) => {
    const fallback = fallbackScenes[index] || fallbackScenes[fallbackScenes.length - 1];

    if (scene.visualType === 'phone-glow') {
      phoneGlowCount += 1;
      if (phoneGlowCount > 1) {
        const replacementVisual = inferOverlayVisualTypeFromSceneType(scene.sceneType, fallback.visualType);
        rebalanced[index] = {
          ...scene,
          visualType: replacementVisual === 'phone-glow' ? 'browser-workflow' : replacementVisual,
        };
      }
    }

    if (index > 0 && rebalanced[index].sceneType === rebalanced[index - 1].sceneType) {
      const alternateSceneType = pickAlternateSceneType(
        rebalanced[index].sceneType,
        rebalanced[index - 1].sceneType,
        fallback.sceneType,
      );
      const alternateVisualType = inferOverlayVisualTypeFromSceneType(alternateSceneType, fallback.visualType);
      const updated = {
        ...rebalanced[index],
        sceneType: alternateSceneType,
        visualType: alternateVisualType,
      };
      rebalanced[index] = {
        ...updated,
        layout: deriveOverlayLayout(
          updated.sceneType,
          updated.visualType,
          updated.primaryText,
          updated.visualCue,
          fallback.layout,
        ),
        position: deriveOverlayPosition(
          updated.sceneType,
          updated.visualType,
          updated.primaryText,
          updated.visualCue,
          fallback.position,
        ),
        animationIn: deriveOverlayAnimationIn(
          updated.sceneType,
          updated.visualType,
          updated.visualCue,
          updated.intensity,
          fallback.animationIn,
        ),
        animationOut: deriveOverlayAnimationOut(
          updated.sceneType,
          updated.visualType,
          updated.visualCue,
          updated.intensity,
          fallback.animationOut,
        ),
      };
    }
  });

  return rebalanced;
}

function pickAlternateSceneType(
  current: OverlaySceneType,
  previous: OverlaySceneType,
  fallback: OverlaySceneType,
): OverlaySceneType {
  if (fallback !== current && fallback !== previous) {
    return fallback;
  }

  return OVERLAY_SCENE_TYPES.find((type) => type !== current && type !== previous) || current;
}

function inferSceneTypeFromText(text: string, fallback: OverlaySceneType): OverlaySceneType {
  const normalized = text.toLowerCase();
  if (/\b(cta|book|apply|get started|sign up|start now)\b/.test(normalized)) return 'cta';
  if (/\b(stat|proof|percent|roi|cost|metric|\d+%)\b/.test(normalized)) return 'stat-card';
  if (/\b(demo|workflow|interface|dashboard|browser|product)\b/.test(normalized)) return 'proof-demo';
  if (/\b(message|thread|slack|alert|problem|tension)\b/.test(normalized)) return 'split-layout';
  if (/\b(keyword|focus|shift|missed|hidden)\b/.test(normalized)) return 'keyword-focus';
  if (/\b(stack|sequence|multi|steps|beats)\b/.test(normalized)) return 'stacked-kinetic';
  if (/\b(hook|claim|truth|why|because)\b/.test(normalized)) return 'punch-statement';
  return fallback;
}

export function buildOverlaySummary(spec: OverlaySpec, platform: string) {
  const energy = spec.energy.trim().toLowerCase() || 'medium';
  const firstScene = spec.scenes[0];
  const sceneLabel = firstScene ? formatOverlaySceneType(firstScene.sceneType).toLowerCase() : 'motion scenes';
  return `${spec.style} overlay direction with ${energy} pacing and ${sceneLabel} for ${platform}.`;
}

function normalizeOverlayScene(
  value: unknown,
  fallback: OverlayScene,
  index: number,
): OverlayScene {
  const item =
    value && typeof value === 'object'
      ? (value as Partial<OverlayScene> & {
          text?: string;
          animation?: OverlayAnimation;
          style?: string;
        })
      : {};

  const start = normalizeTimestamp(ensureString(item.start, fallback.start));
  const end = normalizeTimestamp(
    ensureString(item.end, fallback.end || fallback.start || inferEndTimestamp(start, fallback.intensity)),
  );
  const legacyPrimary = ensureString(item.text, fallback.primaryText);
  const normalizedLegacyVisual = splitVisualCue(legacyPrimary);
  const primaryField = ensureString(item.primaryText, normalizedLegacyVisual.primaryText || fallback.primaryText);
  const normalizedPrimaryVisual = splitVisualCue(primaryField);
  const rawPrimary = normalizedPrimaryVisual.primaryText || normalizedLegacyVisual.primaryText || fallback.primaryText;
  const visualCue = trimOverlayCopy(
    ensureString(
      item.visualCue,
      normalizedPrimaryVisual.visualCue || normalizedLegacyVisual.visualCue || fallback.visualCue,
    ),
    12,
    fallback.visualCue,
  );
  const sceneType = ensureOverlaySceneType(item.sceneType, fallback.sceneType);
  const finalPrimary = isShotDescription(rawPrimary)
    ? deriveOverlayPrimaryText(sceneType, visualCue, fallback.primaryText)
    : trimOverlayCopy(rawPrimary, overlayPrimaryWordLimit(sceneType), fallback.primaryText);
  const rawStyleNote = ensureOptionalString(item.styleNote) || ensureOptionalString(item.style);
  const styleNote = deriveOverlayStyleNote(sceneType, visualCue, finalPrimary, rawStyleNote, fallback.styleNote);
  const visualType = ensureOverlayVisualType(
    item.visualType,
    inferOverlayVisualType(
      `${sceneType} ${visualCue} ${finalPrimary} ${styleNote} ${item.visualTreatment || fallback.visualTreatment}`,
      inferOverlayVisualTypeFromSceneType(sceneType, fallback.visualType),
    ),
  );
  const secondaryText = trimOverlayCopy(
    ensureOptionalString(item.secondaryText) || deriveOverlaySecondaryText(sceneType, visualCue, fallback.secondaryText),
    16,
    fallback.secondaryText,
  );
  const eyebrow = trimOverlayCopy(
    ensureOptionalString(item.eyebrow) || deriveOverlayEyebrow(sceneType, visualCue, fallback.eyebrow),
    4,
    fallback.eyebrow,
  );
  const emphasisWord = trimOverlayCopy(
    ensureOptionalString(item.emphasisWord) || extractEmphasisWord(finalPrimary || visualCue, fallback.emphasisWord),
    2,
    fallback.emphasisWord,
  );
  const intensity = deriveOverlayIntensity(
    item.intensity,
    `${sceneType} ${visualCue} ${finalPrimary} ${secondaryText} ${styleNote}`,
    fallback.intensity,
  );
  const visualTreatment = deriveOverlayVisualTreatment(
    sceneType,
    visualCue,
    finalPrimary,
    ensureOptionalString(item.visualTreatment),
    fallback.visualTreatment,
  );

  return {
    sceneType,
    start,
    end,
    timing: ensureString(item.timing, formatOverlayTiming(start, end)),
    primaryText: finalPrimary,
    secondaryText,
    eyebrow,
    emphasisWord,
    visualType,
    visualCue,
    accentLabel: trimOverlayCopy(
      ensureOptionalString(item.accentLabel) || inferOverlayAccentLabel(visualCue, finalPrimary, fallback.accentLabel),
      3,
      fallback.accentLabel,
    ),
    layout: ensureOverlayLayout(
      item.layout,
      deriveOverlayLayout(sceneType, visualType, finalPrimary, visualCue, fallback.layout),
    ),
    position: ensureOverlayPosition(
      item.position,
      deriveOverlayPosition(sceneType, visualType, finalPrimary, visualCue, fallback.position),
    ),
    animationIn: ensureOverlayAnimation(
      item.animationIn || item.animation,
      deriveOverlayAnimationIn(sceneType, visualType, visualCue, intensity, fallback.animationIn),
    ),
    animationOut: ensureOverlayAnimation(
      item.animationOut,
      deriveOverlayAnimationOut(sceneType, visualType, visualCue, intensity, fallback.animationOut),
    ),
    visualTreatment,
    intensity,
    styleNote,
  };
}

function buildOverlayFallbackScenes(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>>,
): OverlayScene[] {
  const overlayCues = context.script.overlayText.filter((item) => item.text.trim());
  const parsedOverlayCues = overlayCues.map((item) => ({
    ...item,
    ...splitVisualCue(item.text),
  }));
  const sectionSummaries = context.script.sections.map((section) => {
    const spoken =
      section.blocks.find((block) => block.type === 'spoken')?.content ||
      section.blocks[0]?.content ||
      section.title;

    return {
      title: section.title,
      timeRange: section.timeRange,
      spoken: compressOverlaySentence(spoken, 18, section.title),
    };
  });
  const hook = compressOverlaySentence(context.script.hook, 11, 'Lead with the tension');
  const cta = compressOverlaySentence(context.script.cta, 10, 'Make the next step obvious');
  const principle = compressOverlaySentence(
    context.strategy.platformPlaybook,
    16,
    'Keep the pacing proof-led and platform native.',
  );
  const visualMoments = context.script.visualMoments.filter(Boolean);
  const editingNotes = context.script.editingNotes.filter(Boolean);
  const defaults: Array<Omit<OverlayScene, 'start' | 'end' | 'timing'>> = [
    {
      sceneType: 'punch-statement',
      primaryText: hook,
      secondaryText: parsedOverlayCues[0]?.primaryText || principle,
      eyebrow: 'Hook',
      emphasisWord: extractEmphasisWord(hook, 'truth'),
      visualType: inferOverlayVisualType(parsedOverlayCues[0]?.visualCue || 'opening signal with spotlight beam', 'keyword-beam'),
      visualCue: parsedOverlayCues[0]?.visualCue || 'opening signal with spotlight beam',
      accentLabel: inferOverlayAccentLabel(parsedOverlayCues[0]?.visualCue || '7:43am screen ping', hook, '7:43am'),
      layout: 'full-bleed',
      position: 'center',
      animationIn: 'scale-blur-in',
      animationOut: 'word-swap',
      visualTreatment: 'Hero headline with a glowing device or lockscreen signal behind the copy.',
      intensity: 'high',
      styleNote: 'Open with a real browser-renderable motif, not a written shot description.',
    },
    {
      sceneType: 'split-layout',
      primaryText: compressOverlaySentence(
        parsedOverlayCues[1]?.primaryText || sectionSummaries[0]?.spoken || 'Show the operator problem fast',
        11,
        'Show the operator problem fast',
      ),
      secondaryText: compressOverlaySentence(
        sectionSummaries[1]?.spoken || visualMoments[0] || principle,
        20,
        principle,
      ),
      eyebrow: 'Problem',
      emphasisWord: extractEmphasisWord(parsedOverlayCues[1]?.primaryText || sectionSummaries[0]?.title || 'problem', 'problem'),
      visualType: inferOverlayVisualType(parsedOverlayCues[1]?.visualCue || 'message thread stacking', 'message-burst'),
      visualCue: parsedOverlayCues[1]?.visualCue || 'Slack thread or ops alert stack',
      accentLabel: inferOverlayAccentLabel(parsedOverlayCues[1]?.visualCue || 'Ops alert', 'Problem', 'Ops alert'),
      layout: 'split-right',
      position: 'middle-left',
      animationIn: 'slide-up',
      animationOut: 'highlight-flash',
      visualTreatment: 'Split frame with a live-message or alert stack on the opposite side.',
      intensity: 'medium',
      styleNote: 'Show the tension through an animated proof object, not another paragraph of copy.',
    },
    {
      sceneType: 'stat-card',
      primaryText: compressOverlaySentence(
        parsedOverlayCues[2]?.primaryText || sectionSummaries[1]?.spoken || 'Put the cost in plain language',
        10,
        'Put the cost in plain language',
      ),
      secondaryText: compressOverlaySentence(
        editingNotes[0] || sectionSummaries[2]?.spoken || visualMoments[1] || principle,
        18,
        'Pair the claim with a compact proof card.',
      ),
      eyebrow: 'Proof',
      emphasisWord: extractEmphasisWord(parsedOverlayCues[2]?.primaryText || 'proof', 'proof'),
      visualType: inferOverlayVisualType(parsedOverlayCues[2]?.visualCue || 'proof bars and stat pulse', 'metric-pulse'),
      visualCue: parsedOverlayCues[2]?.visualCue || 'proof bars and stat pulse',
      accentLabel: inferOverlayAccentLabel(parsedOverlayCues[2]?.visualCue || 'Hidden cost', 'Proof', 'Proof'),
      layout: 'floating-card',
      position: 'middle-right',
      animationIn: 'highlight-flash',
      animationOut: 'punch-in',
      visualTreatment: 'Stat surface with pulsing metric bars and a proof chip.',
      intensity: 'medium',
      styleNote: 'Make the proof feel editorial rather than dashboard-generic.',
    },
    {
      sceneType: 'keyword-focus',
      primaryText: compressOverlaySentence(
        parsedOverlayCues[3]?.primaryText || sectionSummaries[2]?.spoken || 'Land the strategic shift',
        10,
        'Land the strategic shift',
      ),
      secondaryText: compressOverlaySentence(
        sectionSummaries[3]?.spoken || editingNotes[1] || principle,
        18,
        principle,
      ),
      eyebrow: 'Shift',
      emphasisWord: extractEmphasisWord(parsedOverlayCues[3]?.primaryText || context.strategy.anglePriority, 'shift'),
      visualType: inferOverlayVisualType(parsedOverlayCues[3]?.visualCue || 'keyword beam with spotlight sweep', 'keyword-beam'),
      visualCue: parsedOverlayCues[3]?.visualCue || 'keyword beam with spotlight sweep',
      accentLabel: inferOverlayAccentLabel(parsedOverlayCues[3]?.visualCue || 'Missed', 'Shift', 'Missed'),
      layout: 'bottom-card',
      position: 'bottom-left',
      animationIn: 'word-swap',
      animationOut: 'slide-up',
      visualTreatment: 'Oversized keyword with beam light and floating deck caption.',
      intensity: 'high',
      styleNote: 'Treat the emphasis word like a design object, not a label.',
    },
    {
      sceneType: 'proof-demo',
      primaryText: compressOverlaySentence(
        parsedOverlayCues[4]?.primaryText || visualMoments[0] || 'Show the workflow proof',
        10,
        'Show the workflow proof',
      ),
      secondaryText: compressOverlaySentence(
        visualMoments[1] || sectionSummaries[sectionSummaries.length - 1]?.spoken || principle,
        20,
        'Use a browser-demo feel with clean callouts.',
      ),
      eyebrow: 'Demo',
      emphasisWord: extractEmphasisWord(visualMoments[0] || 'demo', 'demo'),
      visualType: inferOverlayVisualType(parsedOverlayCues[4]?.visualCue || 'browser workflow with callout sweep', 'browser-workflow'),
      visualCue: parsedOverlayCues[4]?.visualCue || 'browser workflow with callout sweep',
      accentLabel: inferOverlayAccentLabel(parsedOverlayCues[4]?.visualCue || 'Workflow', 'Demo', 'Workflow'),
      layout: 'split-left',
      position: 'middle-right',
      animationIn: 'stagger-reveal',
      animationOut: 'highlight-flash',
      visualTreatment: 'Browser workflow card with animated highlight lane and callout markers.',
      intensity: 'medium',
      styleNote: 'Reference the interface or artifact rather than turning this into another text card.',
    },
    {
      sceneType: 'cta',
      primaryText: cta,
      secondaryText: compressOverlaySentence(
        editingNotes[editingNotes.length - 1] || 'End with a clean, decisive next step.',
        16,
        'End with a clean, decisive next step.',
      ),
      eyebrow: 'CTA',
      emphasisWord: extractEmphasisWord(cta, 'now'),
      visualType: 'cta-signal',
      visualCue: 'CTA beacon pulse and confirmation bar',
      accentLabel: inferOverlayAccentLabel(cta, 'CTA', 'Now'),
      layout: 'center-stack',
      position: 'center',
      animationIn: 'punch-in',
      animationOut: 'scale-blur-in',
      visualTreatment: 'Premium CTA scene with beacon rings, support bar, and end-card polish.',
      intensity: 'high',
      styleNote: 'Finish with confidence and breathing room instead of clutter.',
    },
  ];

  return defaults.slice(0, Math.max(5, Math.min(6, overlayCues.length || 5))).map((scene, index, collection) => {
    const cue = overlayCues[index];
    const nextCue = overlayCues[index + 1];
    const fallbackStart = normalizeTimestamp(
      cue?.timestamp || extractStartTime(sectionSummaries[index]?.timeRange) || indexToTimestamp(index * 3),
    );
    const fallbackEnd = normalizeTimestamp(
      nextCue?.timestamp ||
        extractEndTime(sectionSummaries[index]?.timeRange) ||
        inferEndTimestamp(fallbackStart, scene.intensity),
    );

    return {
      ...scene,
      start: fallbackStart,
      end: fallbackEnd,
      timing: formatOverlayTiming(fallbackStart, fallbackEnd, index === collection.length - 1),
      primaryText: trimOverlayCopy(scene.primaryText, 11, `Overlay ${index + 1}`),
      secondaryText: trimOverlayCopy(scene.secondaryText, 20, principle),
      eyebrow: trimOverlayCopy(scene.eyebrow, 4, `Beat ${index + 1}`),
      emphasisWord: trimOverlayCopy(scene.emphasisWord, 2, 'focus'),
    };
  });
}

function buildOverlayPrinciplesFallback(
  context: Required<Pick<PipelineContext, 'brief' | 'strategy' | 'script'>>,
) {
  return [
    `Use ${context.strategy.recommendedContentStyle.toLowerCase()} pacing with clear mobile hierarchy.`,
    `Treat each scene like a designed ${platformPhrase(context.brief)} frame rather than a subtitle card.`,
    'Reserve the brightest emphasis for the key word or proof moment in each scene.',
    'Balance high-energy punches with calmer proof or CTA frames so the sequence breathes.',
  ];
}

function normalizeOverlayPrinciples(value: unknown, fallback: string[]) {
  const normalized = Array.isArray(value)
    ? value
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
        .slice(0, 6)
    : [];

  return normalized.length >= 3 ? normalized : fallback;
}

function ensureOptionalString(value: unknown) {
  return typeof value === 'string' ? value.trim() : '';
}

function ensureOverlaySceneType(value: unknown, fallback: OverlaySceneType): OverlaySceneType {
  return OVERLAY_SCENE_TYPES.includes(value as OverlaySceneType) ? (value as OverlaySceneType) : fallback;
}

function ensureOverlayLayout(value: unknown, fallback: OverlayLayout): OverlayLayout {
  return OVERLAY_LAYOUTS.includes(value as OverlayLayout) ? (value as OverlayLayout) : fallback;
}

function ensureOverlayPosition(value: unknown, fallback: OverlayPosition): OverlayPosition {
  return OVERLAY_POSITIONS.includes(value as OverlayPosition) ? (value as OverlayPosition) : fallback;
}

function ensureOverlayIntensity(value: unknown, fallback: OverlayIntensity): OverlayIntensity {
  return OVERLAY_INTENSITIES.includes(value as OverlayIntensity) ? (value as OverlayIntensity) : fallback;
}

function ensureOverlayVisualType(value: unknown, fallback: OverlayVisualType): OverlayVisualType {
  return OVERLAY_VISUAL_TYPES.includes(value as OverlayVisualType) ? (value as OverlayVisualType) : fallback;
}

function ensureOverlayAnimation(value: unknown, fallback: OverlayAnimation): OverlayAnimation {
  return OVERLAY_ANIMATIONS.includes(value as OverlayAnimation) ? (value as OverlayAnimation) : fallback;
}

function inferOverlayVisualType(value: string, fallback: OverlayVisualType): OverlayVisualType {
  const normalized = value.toLowerCase();
  const scores: Record<OverlayVisualType, number> = {
    'phone-glow': 0,
    'message-burst': 0,
    'browser-workflow': 0,
    'metric-pulse': 0,
    'keyword-beam': 0,
    'grid-panels': 0,
    'cta-signal': 0,
    'timeline-ripple': 0,
  };

  // phone-glow: only genuinely phone-specific triggers — NOT generic "screen"
  if (normalized.includes('phone') || normalized.includes('lockscreen') || normalized.includes('screen lock')) scores['phone-glow'] += 4;
  if (normalized.includes('notification') || normalized.includes('ping') || normalized.includes('screen glow') || normalized.includes('screen lighting')) scores['phone-glow'] += 2;

  // message-burst
  if (normalized.includes('slack') || normalized.includes('message') || normalized.includes('chat') || normalized.includes('thread') || normalized.includes('alert')) scores['message-burst'] += 4;
  if (normalized.includes('ops') || normalized.includes('shipment')) scores['message-burst'] += 2;

  // browser-workflow: "screen" (generic digital screen, not phone) goes here
  if (normalized.includes('browser') || normalized.includes('dashboard') || normalized.includes('workflow') || normalized.includes('demo') || normalized.includes('callout') || normalized.includes('interface')) scores['browser-workflow'] += 4;
  if (normalized.includes('screen') || normalized.includes('tab') || normalized.includes('app')) scores['browser-workflow'] += 2;

  // metric-pulse
  if (normalized.includes('stat') || normalized.includes('metric') || normalized.includes('proof') || normalized.includes('%') || normalized.includes('cost') || normalized.includes('roi')) scores['metric-pulse'] += 4;

  // keyword-beam
  if (normalized.includes('keyword') || normalized.includes('spotlight') || normalized.includes('beam') || normalized.includes('focus') || normalized.includes('word')) scores['keyword-beam'] += 4;
  if (normalized.includes('signal') || normalized.includes('reveal') || normalized.includes('opening')) scores['keyword-beam'] += 2;

  // grid-panels
  if (normalized.includes('grid') || normalized.includes('panel') || normalized.includes('stack') || normalized.includes('card')) scores['grid-panels'] += 4;

  // cta-signal
  if (normalized.includes('cta') || normalized.includes('sign up') || normalized.includes('get started') || normalized.includes('book') || normalized.includes('apply')) scores['cta-signal'] += 4;
  if (normalized.includes('action') || normalized.includes('now') || normalized.includes('start')) scores['cta-signal'] += 2;

  // timeline-ripple
  if (normalized.includes('timeline') || normalized.includes('morning') || normalized.includes('schedule') || normalized.includes('day') || normalized.includes('7:43')) scores['timeline-ripple'] += 4;
  if (normalized.includes('time') || normalized.includes('sequence')) scores['timeline-ripple'] += 2;

  const best = (Object.entries(scores) as Array<[OverlayVisualType, number]>).sort((a, b) => b[1] - a[1])[0];
  if (!best || best[1] === 0) return fallback;
  return best[0];
}

function inferOverlayVisualTypeFromSceneType(
  sceneType: OverlaySceneType,
  fallback: OverlayVisualType,
): OverlayVisualType {
  if (sceneType === 'cta') return 'cta-signal';
  if (sceneType === 'proof-demo') return 'browser-workflow';
  if (sceneType === 'stat-card') return 'metric-pulse';
  if (sceneType === 'keyword-focus') return 'keyword-beam';
  if (sceneType === 'split-layout') return 'message-burst';
  if (sceneType === 'punch-statement') return 'keyword-beam';
  return fallback;
}

function deriveOverlayPrimaryText(
  sceneType: OverlaySceneType,
  visualCue: string,
  fallback: string,
) {
  const source = firstMeaningfulSentence(visualCue);
  if (!source) return fallback;
  if (sceneType === 'cta') return trimOverlayCopy('Take the next step now', 8, fallback);
  if (sceneType === 'stat-card') return trimOverlayCopy('Put the proof in plain language', 8, fallback);
  if (sceneType === 'proof-demo') return trimOverlayCopy('Show the workflow proof', 8, fallback);
  if (sceneType === 'keyword-focus') return trimOverlayCopy(extractEmphasisWord(source, fallback), 4, fallback);
  return fallback;
}

function overlayPrimaryWordLimit(sceneType: OverlaySceneType) {
  if (sceneType === 'cta') return 7;
  if (sceneType === 'keyword-focus') return 6;
  if (sceneType === 'stat-card') return 8;
  if (sceneType === 'proof-demo') return 8;
  return 9;
}

function deriveOverlaySecondaryText(
  sceneType: OverlaySceneType,
  visualCue: string,
  fallback: string,
) {
  if (!visualCue.trim()) return fallback;
  if (sceneType === 'cta') {
    return trimOverlayCopy('End with a clear action state and breathing room.', 14, fallback);
  }
  if (sceneType === 'proof-demo') {
    return trimOverlayCopy(`Stage ${visualCue} as a browser-proof moment.`, 16, fallback);
  }
  if (sceneType === 'stat-card') {
    return trimOverlayCopy(`Use ${visualCue} as the proof surface.`, 14, fallback);
  }
  return trimOverlayCopy(visualCue, 18, fallback);
}

function deriveOverlayEyebrow(
  sceneType: OverlaySceneType,
  visualCue: string,
  fallback: string,
) {
  if (sceneType === 'cta') return 'CTA';
  if (sceneType === 'proof-demo') return 'Demo';
  if (sceneType === 'stat-card') return 'Proof';
  if (sceneType === 'keyword-focus') return 'Shift';
  if (sceneType === 'split-layout') return 'Problem';
  if (/\b(alert|thread|message|slack)\b/i.test(visualCue)) return 'Alert';
  if (/\b(percent|proof|stat|cost|roi|loop)\b/i.test(visualCue)) return 'Proof';
  return fallback;
}

function deriveOverlayLayout(
  sceneType: OverlaySceneType,
  visualType: OverlayVisualType,
  primaryText: string,
  visualCue: string,
  fallback: OverlayLayout,
): OverlayLayout {
  if (sceneType === 'cta') return 'center-stack';
  if (sceneType === 'keyword-focus') return 'bottom-card';
  if (sceneType === 'proof-demo') return 'split-left';
  if (sceneType === 'split-layout' || visualType === 'message-burst') return 'split-right';
  if (sceneType === 'stat-card' || visualType === 'metric-pulse') return 'floating-card';
  if (visualType === 'browser-workflow') return 'split-left';
  if (visualType === 'keyword-beam' || primaryText.split(/\s+/).length <= 5) return 'full-bleed';
  if (/\b(stack|panel|grid)\b/i.test(visualCue)) return 'floating-card';
  return fallback;
}

function deriveOverlayPosition(
  sceneType: OverlaySceneType,
  visualType: OverlayVisualType,
  primaryText: string,
  visualCue: string,
  fallback: OverlayPosition,
): OverlayPosition {
  if (sceneType === 'cta') return 'center';
  if (sceneType === 'keyword-focus') return 'bottom-left';
  if (sceneType === 'proof-demo') return 'middle-left';
  if (sceneType === 'split-layout' || visualType === 'message-burst') return 'top-left';
  if (visualType === 'browser-workflow') return 'middle-left';
  if (visualType === 'metric-pulse') return primaryText.split(/\s+/).length <= 5 ? 'center' : 'top-left';
  if (/\b(time|morning|schedule|7:43)\b/i.test(visualCue)) return 'top-left';
  return fallback;
}

function deriveOverlayAnimationIn(
  sceneType: OverlaySceneType,
  visualType: OverlayVisualType,
  visualCue: string,
  intensity: OverlayIntensity,
  fallback: OverlayAnimation,
): OverlayAnimation {
  if (sceneType === 'cta') return 'punch-in';
  if (sceneType === 'proof-demo' || visualType === 'browser-workflow') return 'stagger-reveal';
  if (sceneType === 'keyword-focus' || visualType === 'keyword-beam') return 'word-swap';
  if (sceneType === 'split-layout' || visualType === 'message-burst') return 'slide-up';
  if (sceneType === 'stat-card' || visualType === 'metric-pulse') return 'highlight-flash';
  if (/\b(light|glow|wake|unlock)\b/i.test(visualCue)) return 'scale-blur-in';
  if (intensity === 'high') return 'punch-in';
  return fallback;
}

function deriveOverlayAnimationOut(
  sceneType: OverlaySceneType,
  visualType: OverlayVisualType,
  visualCue: string,
  intensity: OverlayIntensity,
  fallback: OverlayAnimation,
): OverlayAnimation {
  if (sceneType === 'cta') return 'scale-blur-in';
  if (sceneType === 'keyword-focus') return 'slide-up';
  if (sceneType === 'split-layout' || visualType === 'message-burst') return 'highlight-flash';
  if (sceneType === 'proof-demo') return 'highlight-flash';
  if (sceneType === 'stat-card' || visualType === 'metric-pulse') return 'punch-in';
  if (/\b(thread|message|alert)\b/i.test(visualCue)) return 'highlight-flash';
  if (intensity === 'high') return 'word-swap';
  return fallback;
}

function deriveOverlayIntensity(
  value: unknown,
  text: string,
  fallback: OverlayIntensity,
): OverlayIntensity {
  if (OVERLAY_INTENSITIES.includes(value as OverlayIntensity)) {
    return value as OverlayIntensity;
  }

  const normalized = text.toLowerCase();
  if (/\b(urgent|hidden|deep|flood|surge|rapid|stack|burst|alarm)\b/.test(normalized)) return 'high';
  if (/\b(proof|stat|percent|cost|workflow|demo|calm|steady)\b/.test(normalized)) return 'medium';
  if (/\b(cta|final|end card|resolve|confirmation)\b/.test(normalized)) return 'low';
  return fallback;
}

function deriveOverlayVisualTreatment(
  sceneType: OverlaySceneType,
  visualCue: string,
  primaryText: string,
  value: string,
  fallback: string,
) {
  if (value.trim()) return value.trim();
  if (sceneType === 'proof-demo') return 'Wide browser surface with one animated proof lane and clean annotation markers.';
  if (sceneType === 'stat-card') return 'Editorial proof surface with one dominant metric and supporting pulse motion.';
  if (sceneType === 'keyword-focus') return `Oversized type treatment around ${extractEmphasisWord(primaryText, 'focus')}.`;
  if (sceneType === 'cta') return 'Clear end-state signal with decisive CTA focus and minimal supporting motion.';
  if (/\b(thread|message|alert|slack)\b/i.test(visualCue)) return 'Layered thread stack with staggered alert motion.';
  if (/\b(browser|dashboard|workflow|interface)\b/i.test(visualCue)) return 'Browser crop with highlighted callouts and sweep motion.';
  if (/\b(time|schedule|morning|7:43)\b/i.test(visualCue)) return 'Time-led stage with a progression marker and subtle pulse.';
  return fallback;
}

function deriveOverlayStyleNote(
  sceneType: OverlaySceneType,
  visualCue: string,
  primaryText: string,
  value: string,
  fallback: string,
) {
  if (value.trim()) return value.trim();
  if (sceneType === 'keyword-focus') return 'Let the typography carry the scene instead of adding generic UI chrome.';
  if (sceneType === 'stat-card') return 'Make the proof feel premium and editorial, not dashboard-default.';
  if (sceneType === 'proof-demo') return 'Stage a real artifact or interface crop instead of a generic card.';
  if (sceneType === 'cta') return 'Keep the ending clean and intentional with one decisive action state.';
  if (/\b(phone|lockscreen|notification)\b/i.test(visualCue)) return 'Only use a device-led composition if the cue is genuinely about a phone moment.';
  if (primaryText.split(/\s+/).length <= 5) return 'Use bold hierarchy and breathing room rather than extra metadata.';
  return fallback;
}

function inferOverlayAccentLabel(visualCue: string, primaryText: string, fallback: string) {
  const timeMatch = visualCue.match(/\b\d{1,2}:\d{2}(?:am|pm)?\b/i);
  if (timeMatch?.[0]) {
    return timeMatch[0];
  }

  const source = visualCue || primaryText;
  const tokens = source
    .replace(/[^a-zA-Z0-9%\s-]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 3);

  return tokens.slice(0, 2).join(' ') || fallback;
}

function compressOverlaySentence(value: string, maxWords: number, fallback: string) {
  return trimOverlayCopy(firstMeaningfulSentence(value), maxWords, fallback);
}

function trimOverlayCopy(value: string, maxWords: number, fallback: string) {
  const normalized = firstMeaningfulSentence(value)
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return fallback;
  }

  const words = normalized.split(' ');
  return words.slice(0, maxWords).join(' ').trim() || fallback;
}

function firstMeaningfulSentence(value: string) {
  const normalized = value
    .replace(/\[[^\]]+\]/g, ' ')
    .replace(/\([^)]+\)/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!normalized) {
    return '';
  }

  return normalized.split(/(?<=[.!?])\s+/)[0]?.trim() || normalized;
}

function splitVisualCue(value: string) {
  const normalized = value.trim();
  const visualMatch = normalized.match(/^visual\s*[—:-]\s*(.+)$/i);
  if (visualMatch?.[1]) {
    return {
      primaryText: '',
      visualCue: visualMatch[1].trim(),
    };
  }

  return {
    primaryText: normalized,
    visualCue: '',
  };
}

function isShotDescription(value: string) {
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return false;
  }

  return (
    normalized.startsWith('visual ') ||
    normalized.startsWith('a ') ||
    normalized.startsWith('an ') ||
    normalized.startsWith('close-up') ||
    normalized.startsWith('phone screen') ||
    normalized.startsWith('screen ') ||
    normalized.startsWith('slack ') ||
    normalized.startsWith('browser ') ||
    normalized.startsWith('dashboard ')
  );
}

function extractEmphasisWord(value: string, fallback: string) {
  const tokens = value
    .replace(/[^a-zA-Z0-9\s-]/g, ' ')
    .split(/\s+/)
    .map((token) => token.trim())
    .filter((token) => token.length >= 4);

  return tokens[0]?.slice(0, 14) || fallback;
}

function extractStartTime(value?: string) {
  return value?.split('-')[0]?.trim() || '';
}

function extractEndTime(value?: string) {
  return value?.split('-')[1]?.trim() || '';
}

function normalizeTimestamp(value: string) {
  const normalized = value.trim();
  if (!normalized) {
    return '0:00';
  }

  if (/^\d+:\d{2}$/.test(normalized)) {
    return normalized;
  }

  const secondsMatch = normalized.match(/^(\d+(?:\.\d+)?)s$/i);
  if (secondsMatch) {
    return secondsToTimestamp(Number(secondsMatch[1]));
  }

  return normalized;
}

function formatOverlayTiming(start: string, end: string, isLastScene = false) {
  if (start && end && start !== end) {
    return `${start} - ${end}`;
  }

  if (start && isLastScene) {
    return `${start} - out`;
  }

  return start || end || '0:00';
}

function inferEndTimestamp(start: string, intensity: OverlayIntensity) {
  const startSeconds = timestampToSeconds(start);
  const duration =
    intensity === 'high'
      ? 2
      : intensity === 'low'
        ? 4
        : 3;

  return secondsToTimestamp(startSeconds + duration);
}

function timestampToSeconds(value: string) {
  const normalized = value.trim();
  const mmss = normalized.match(/^(\d+):(\d{2})$/);
  if (mmss) {
    return Number(mmss[1]) * 60 + Number(mmss[2]);
  }

  const seconds = normalized.match(/^(\d+(?:\.\d+)?)s$/i);
  if (seconds) {
    return Number(seconds[1]);
  }

  return 0;
}

function secondsToTimestamp(value: number) {
  const totalSeconds = Math.max(0, Math.round(value));
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function indexToTimestamp(value: number) {
  return secondsToTimestamp(value);
}

function formatOverlaySceneType(value: OverlaySceneType) {
  return value
    .split('-')
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

function ensureBlockType(value: unknown): ScriptPackage['sections'][number]['blocks'][number]['type'] {
  switch (value) {
    case 'spoken':
    case 'broll':
    case 'stat-card':
    case 'delivery-note':
    case 'live-demo':
    case 'end-card':
      return value;
    default:
      return 'spoken';
  }
}

function ensureSources(value: unknown) {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      const title = typeof item?.title === 'string' ? item.title.trim() : '';
      const url = typeof item?.url === 'string' ? item.url.trim() : '';
      return title && url ? { title, url } : null;
    })
    .filter((item): item is { title: string; url: string } => Boolean(item));
}

function chooseString(primary: unknown, fallback: string, placeholder: string) {
  const normalizedPrimary = typeof primary === 'string' ? primary.trim() : '';
  if (normalizedPrimary) {
    return normalizedPrimary;
  }

  return fallback.trim() || placeholder;
}

function chooseArray(primary: unknown, fallback: string[], minItems: number) {
  const normalizedPrimary = Array.isArray(primary)
    ? primary
        .map((item) => (typeof item === 'string' ? item.trim() : ''))
        .filter(Boolean)
    : [];

  return normalizedPrimary.length >= minItems
    ? normalizedPrimary
    : fallback.filter(Boolean);
}

function normalizeIdea(value: VideoIdea): VideoIdea {
  return {
    id: ensureString(value.id, crypto.randomUUID()),
    title: ensureString(value.title, 'Untitled idea'),
    angle: ensureString(value.angle, ''),
    hook: ensureString(value.hook, ''),
    whyItWorks: ensureString(value.whyItWorks, ''),
    conversionPath: ensureString(value.conversionPath, ''),
    platformFit: ensureString(value.platformFit, ''),
    executionNotes: ensureString(value.executionNotes, ''),
  };
}

function parseIdeasFromText(raw: string): IdeasBoard {
  const ideaBlocks = raw.split(/(?=IDEA \d+)/i).filter((block) => /^IDEA \d+/i.test(block.trim()));
  const recommendedTitle = (raw.match(/RECOMMENDED:\s*(.+)$/im)?.[1] ?? '').trim().toLowerCase();

  const ideas = ideaBlocks.map((block, idx) => {
    const get = (label: string) => {
      const match = block.match(new RegExp(`^${label}:\\s*(.+)$`, 'im'));
      return match ? match[1].trim() : '';
    };

    const title = get('Title') || `Idea ${idx + 1}`;
    const slug = title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '').slice(0, 20) || `idea-${idx + 1}`;

    return {
      id: `idea-${slug}-${idx + 1}`,
      title,
      angle: get('Angle'),
      hook: get('Hook'),
      whyItWorks: get('Why it works'),
      conversionPath: get('Conversion path'),
      platformFit: get('Platform fit'),
      executionNotes: get('Execution notes'),
      _recommended: recommendedTitle === title.toLowerCase(),
    };
  });

  const recommended = ideas.find((idea) => idea._recommended) ?? ideas[0];

  return {
    summary: ideas.length
      ? `${ideas.length} concepts generated from the current market signals and platform behavior.`
      : '',
    ideas,
    selectedIdeaId: recommended?.id || '',
  };
}

function splitList(value: string) {
  return value
    .split(/\n|,|;|\|/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function captureSectionValue(briefText: string, heading: string) {
  const lines = briefText.split('\n');
  const headingIndex = lines.findIndex((line) => line.trim().toUpperCase() === heading);

  if (headingIndex === -1) {
    return '';
  }

  const collected: string[] = [];

  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      if (collected.length) {
        break;
      }
      continue;
    }

    if (line === line.toUpperCase()) {
      break;
    }

    collected.push(line);
  }

  return collected.join(' ').trim();
}

function shortTitle(value: string, index: number) {
  const trimmed = value.split(' ').slice(0, 6).join(' ');
  return trimmed || `Concept ${index}`;
}

function trimOverlay(value: string) {
  return value.split(/\s+/).slice(0, 7).join(' ').trim() || 'Spot overlay';
}
