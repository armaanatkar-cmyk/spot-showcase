import { brandNotesToPromptText } from './brandNotes';
import {
  BrandColor,
  BrandNote,
  BrandProfile,
  ClarificationQuestion,
  OnboardingStatus,
  ProjectBrief,
  ReferenceImage,
  SpotProject,
  WorkspaceStore,
} from '../types';
import { DEFAULT_MODELS } from '../config';
import { compressDataUrl } from './imageDataUrl';
import {
  FriendlyPipelineError,
  isOpenRouterModelUnavailableError,
  requestStructuredObject,
  requestTextStream,
} from './openrouter';
import {
  buildAllowedHexSet,
  buildColorClarificationQuestion,
  constrainProfileColors,
  questionUsesUnknownHexes,
} from './websiteColorExtract';

const BRAND_MODEL_FALLBACKS = [
  DEFAULT_MODELS.extract,
  'google/gemini-2.5-flash',
  'anthropic/claude-sonnet-4.5',
] as const;

const BRAND_MODEL_CANDIDATES = [...new Set(BRAND_MODEL_FALLBACKS)];

async function withBrandModel<T>(run: (model: string) => Promise<T>): Promise<T> {
  let lastError: unknown;

  for (const model of BRAND_MODEL_CANDIDATES) {
    try {
      return await run(model);
    } catch (error) {
      lastError = error;
      if (!isOpenRouterModelUnavailableError(error)) {
        throw error;
      }
    }
  }

  if (lastError instanceof FriendlyPipelineError) {
    const detail = lastError.technicalMessage?.trim();
    throw new FriendlyPipelineError(
      detail
        ? `Brand analysis failed: ${lastError.publicMessage} (${detail})`
        : `Brand analysis failed: ${lastError.publicMessage}`,
      lastError.technicalMessage,
    );
  }

  throw lastError;
}

async function prepareBrandImages(images: ReferenceImage[]): Promise<ReferenceImage[]> {
  const compressed = await Promise.all(
    images.map(async (image) => ({
      ...image,
      dataUrl: await compressDataUrl(image.dataUrl, 1280, 0.82),
    })),
  );

  const totalBytes = compressed.reduce((sum, image) => sum + image.dataUrl.length, 0);
  if (totalBytes > 7_000_000) {
    throw new FriendlyPipelineError(
      'Brand images are still too large after compression. Upload fewer images or smaller files (under ~5 MB total).',
      `compressed_payload_bytes=${totalBytes}`,
    );
  }

  return compressed;
}

// ---------------------------------------------------------------------------
// Public: crawlWebsite
// ---------------------------------------------------------------------------

export async function crawlWebsite(url: string): Promise<{
  text?: string;
  title?: string;
  colors?: BrandColor[];
  error?: string;
}> {
  try {
    const res = await fetch('/api/crawl', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url }),
    });

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { error: `Crawl proxy returned unexpected content (HTTP ${res.status}). Make sure the dev server is running.` };
    }

    const data = await res.json() as {
      text?: string;
      title?: string;
      colors?: BrandColor[];
      error?: string;
      truncated?: boolean;
    };
    return { text: data.text, title: data.title, colors: data.colors, error: data.error };
  } catch (err) {
    return { error: err instanceof Error ? err.message : 'Crawl request failed' };
  }
}

// ---------------------------------------------------------------------------
// Public: applyBrandProfileToBrief
// ---------------------------------------------------------------------------

/**
 * Merges a completed BrandProfile into a ProjectBrief so the legacy pipeline
 * receives populated brand data once onboarding finishes.
 */
export function applyBrandProfileToBrief(
  brief: ProjectBrief,
  profile: BrandProfile,
  projectTitle = '',
): ProjectBrief {
  const colorString = profile.colors.map((c) => c.hex).join(', ');
  const fontString = profile.fonts.join(', ');

  const summaryBlock = [profile.summary, profile.whatTheyDo].filter(Boolean).join('\n');
  const existingContext = brief.pastedContext.trim();
  const pastedContext = existingContext
    ? `${existingContext}\n\n${summaryBlock}`
    : summaryBlock;

  const product =
    brief.product.trim() || profile.whatTheyDo.trim() || profile.summary.trim();
  const clientName = brief.clientName.trim() || projectTitle.trim();

  return {
    ...brief,
    clientName,
    product,
    brandColors: colorString || brief.brandColors,
    brandFonts: fontString || brief.brandFonts,
    icp: brief.icp || profile.audience,
    keyPainPoints: brief.keyPainPoints || profile.differentiators,
    visualPreferences: brief.visualPreferences || profile.visualStyle,
    pastedContext,
  };
}

/** Rich brand block for assistant + pipeline prompts (project-level, shared across chats). */
export function formatBrandProfileForPrompt(
  profile: BrandProfile | null | undefined,
  projectTitle = '',
  brandNotes: BrandNote[] = [],
): string {
  const notes = brandNotesToPromptText(brandNotes);
  if (!profile && !notes) return '';

  const lines: string[] = ['BRAND CONTEXT (project-level — authoritative for this business):'];
  if (projectTitle.trim()) lines.push(`Project: ${projectTitle.trim()}`);
  if (notes) lines.push(`Additional brand notes: ${notes}`);
  if (profile?.summary.trim()) lines.push(`Summary: ${profile.summary.trim()}`);
  if (profile?.whatTheyDo.trim()) lines.push(`What they do: ${profile.whatTheyDo.trim()}`);
  if (profile?.audience.trim()) lines.push(`Audience: ${profile.audience.trim()}`);
  if (profile?.toneAndVoice.trim()) lines.push(`Tone & voice: ${profile.toneAndVoice.trim()}`);
  if (profile?.visualStyle.trim()) lines.push(`Visual style: ${profile.visualStyle.trim()}`);
  if (profile?.differentiators.trim()) lines.push(`Differentiators: ${profile.differentiators.trim()}`);
  if (profile?.websiteInsights.trim()) lines.push(`Website insights: ${profile.websiteInsights.trim()}`);
  if (profile?.colors.length) {
    lines.push(
      `Brand colors: ${profile.colors.map((c) => (c.label ? `${c.label} ${c.hex}` : c.hex)).join(', ')}`,
    );
  }
  if (profile?.fonts.length) lines.push(`Fonts: ${profile.fonts.join(', ')}`);
  if (profile && Object.keys(profile.userOverrides).length) {
    lines.push(
      `User refinements: ${Object.entries(profile.userOverrides)
        .map(([k, v]) => `${k}: ${v}`)
        .join(' | ')}`,
    );
  }
  lines.push(
    'When asked what this company does, answer from this brand context — do not say the product is unknown.',
  );
  return lines.join('\n');
}

// ---------------------------------------------------------------------------
// Internal types for multimodal messages
// ---------------------------------------------------------------------------

type TextPart = { type: 'text'; text: string };
type ImagePart = { type: 'image_url'; image_url: { url: string } };
type MultimodalContent = string | Array<TextPart | ImagePart>;
type MultimodalMessage = { role: 'user' | 'assistant' | 'system'; content: MultimodalContent };

function asMessages(msgs: MultimodalMessage[]) {
  // Cast to the narrower string-only type the openrouter helper expects.
  // The API accepts multimodal content; this avoids duplicating the full type here.
  return msgs as unknown as Parameters<typeof requestStructuredObject>[0]['messages'];
}

// ---------------------------------------------------------------------------
// Internal step helpers
// ---------------------------------------------------------------------------

type VisionSignals = {
  colors: string[];
  visualStyle: string;
  logoDescription: string;
  taglines: string[];
  fontHints: string[];
};

async function runVisionPass(
  images: ReferenceImage[],
  onThinkingChunk: (c: string) => void,
): Promise<VisionSignals> {
  const preparedImages = await prepareBrandImages(images);
  const imageParts: ImagePart[] = preparedImages.map((img) => ({
    type: 'image_url',
    image_url: { url: img.dataUrl },
  }));

  // Stream a brief narration first so the user sees activity
  await withBrandModel((model) =>
    requestTextStream(
      {
        model,
        max_completion_tokens: 120,
        messages: asMessages([
          {
            role: 'user',
            content: [
              ...imageParts,
              {
                type: 'text',
                text: 'In 3–5 short lines, narrate what you are about to analyse in these brand images. Be concise and conversational.',
              },
            ],
          },
        ]),
      },
      onThinkingChunk,
    ),
  );

  // Structured extraction
  return withBrandModel((model) =>
    requestStructuredObject<VisionSignals>(
      {
        model,
      max_completion_tokens: 600,
      messages: asMessages([
        {
          role: 'user',
          content: [
            ...imageParts,
            {
              type: 'text',
              text: `Analyse these brand images and extract visual signals.
Return JSON with these fields:
- colors: string[] (hex values you can see, e.g. ["#1A2B3C"])
- visualStyle: string (one short phrase, e.g. "clean minimalist" or "bold and energetic")
- logoDescription: string (shape, style, any visible text)
- taglines: string[] (any visible slogans or text)
- fontHints: string[] (font style descriptions you can infer, e.g. "sans-serif", "serif display")`,
            },
          ],
        },
      ]),
    },
    {
      name: 'vision_signals',
      schema: {
        type: 'object',
        properties: {
          colors: { type: 'array', items: { type: 'string' } },
          visualStyle: { type: 'string' },
          logoDescription: { type: 'string' },
          taglines: { type: 'array', items: { type: 'string' } },
          fontHints: { type: 'array', items: { type: 'string' } },
        },
        required: ['colors', 'visualStyle', 'logoDescription', 'taglines', 'fontHints'],
        additionalProperties: false,
      },
    },
    ),
  );
}

type WebsiteSignals = {
  companyName: string;
  whatTheyDo: string;
  audience: string;
  toneAndVoice: string;
  differentiators: string;
  keyPhrases: string[];
};

async function runWebsitePass(
  url: string,
  onThinkingChunk: (c: string) => void,
): Promise<{ signals: WebsiteSignals; crawledText: string; websiteColors: BrandColor[] }> {
  const crawl = await crawlWebsite(url);

  if (crawl.error || !crawl.text) {
    onThinkingChunk(`\nCouldn't read ${url}: ${crawl.error ?? 'no content returned'}. Continuing without website data.`);
    return {
      signals: {
        companyName: '',
        whatTheyDo: '',
        audience: '',
        toneAndVoice: '',
        differentiators: '',
        keyPhrases: [],
      },
      crawledText: '',
      websiteColors: [],
    };
  }

  const crawledText = crawl.text;
  const websiteColors = crawl.colors ?? [];

  await withBrandModel((model) =>
    requestTextStream(
      {
        model,
        max_completion_tokens: 120,
        messages: [
          {
            role: 'user',
            content: `In 3–5 short lines, narrate (in first person) that you just crawled "${crawl.title ?? url}" and list 2–3 specific things you are about to extract from it (tone, audience, what they do, etc.). Be concise and specific.`,
          },
        ],
      },
      onThinkingChunk,
    ),
  );

  const signals = await withBrandModel((model) =>
    requestStructuredObject<WebsiteSignals>(
      {
        model,
      max_completion_tokens: 700,
      messages: [
        {
          role: 'user',
          content: `Analyse this website text and extract brand signals.

WEBSITE TEXT:
${crawledText.slice(0, 8000)}

Return JSON with:
- companyName: string
- whatTheyDo: string (one sentence)
- audience: string (who they serve)
- toneAndVoice: string (e.g. "professional and approachable")
- differentiators: string (what makes them different)
- keyPhrases: string[] (up to 6 brand phrases or value props)`,
        },
      ],
    },
    {
      name: 'website_signals',
      schema: {
        type: 'object',
        properties: {
          companyName: { type: 'string' },
          whatTheyDo: { type: 'string' },
          audience: { type: 'string' },
          toneAndVoice: { type: 'string' },
          differentiators: { type: 'string' },
          keyPhrases: { type: 'array', items: { type: 'string' } },
        },
        required: ['companyName', 'whatTheyDo', 'audience', 'toneAndVoice', 'differentiators', 'keyPhrases'],
        additionalProperties: false,
      },
    },
    ),
  );

  return { signals, crawledText, websiteColors };
}

async function runSynthesis(
  params: {
    visionSignals: VisionSignals | null;
    websiteSignals: WebsiteSignals | null;
    websiteColors: BrandColor[];
    userDescription: string;
    websiteUrl: string;
  },
  onThinkingChunk: (c: string) => void,
): Promise<BrandProfile> {
  const contextBlocks: string[] = [];

  if (params.visionSignals) {
    contextBlocks.push(`VISUAL ANALYSIS:
Colors seen: ${params.visionSignals.colors.join(', ') || 'none detected'}
Visual style: ${params.visionSignals.visualStyle}
Logo: ${params.visionSignals.logoDescription}
Taglines: ${params.visionSignals.taglines.join(', ') || 'none'}
Font hints: ${params.visionSignals.fontHints.join(', ') || 'none'}`);
  }

  if (params.websiteColors.length > 0) {
    contextBlocks.push(`WEBSITE CSS COLORS (observed in stylesheets — authoritative for palette):
${params.websiteColors.map((c) => `${c.hex}${c.label ? ` (${c.label})` : ''}`).join(', ')}`);
  }

  if (params.websiteSignals) {
    contextBlocks.push(`WEBSITE ANALYSIS:
Company: ${params.websiteSignals.companyName}
What they do: ${params.websiteSignals.whatTheyDo}
Audience: ${params.websiteSignals.audience}
Tone: ${params.websiteSignals.toneAndVoice}
Differentiators: ${params.websiteSignals.differentiators}
Key phrases: ${params.websiteSignals.keyPhrases.join(', ')}`);
  }

  if (params.userDescription.trim()) {
    contextBlocks.push(`USER DESCRIPTION:\n${params.userDescription}`);
  }

  if (contextBlocks.length === 0) {
    contextBlocks.push('No brand materials provided yet.');
  }

  await withBrandModel((model) =>
    requestTextStream(
      {
        model,
        max_completion_tokens: 150,
        messages: [
          {
            role: 'user',
            content: `Write 3–5 very short plain-text lines (no markdown, no bullet points, no headers) narrating that you are synthesising brand signals into a profile. Mention 1–2 specific observations. Each line should be a single sentence. Stop after 5 lines.`,
          },
        ],
      },
      onThinkingChunk,
    ),
  );

  return withBrandModel((model) =>
    requestStructuredObject<BrandProfile>(
      {
        model,
      max_completion_tokens: 1000,
      messages: [
        {
          role: 'user',
          content: `You are building a brand profile from the analysis below.

${contextBlocks.join('\n\n')}

Return a JSON BrandProfile with these fields:
- summary: string (1–2 sentence brand overview)
- whatTheyDo: string (product/service in plain English)
- audience: string (target customer)
- toneAndVoice: string (how they communicate)
- visualStyle: string (design aesthetic)
- colors: array of { hex: string, label?: string } — use "#000000" format; label can be "primary", "accent", etc.
- fonts: string[] (font names or style descriptions)
- differentiators: string (what sets them apart)
- websiteInsights: string (key insight from website, or "" if none)
- confidence: "low" | "medium" | "high" (overall confidence in this profile)
- userOverrides: {} (always empty at this stage)

COLOR RULES (strict):
- Only include hex values that appear in VISUAL ANALYSIS "Colors seen" or WEBSITE CSS COLORS above.
- Never invent or guess colors (no default purple, blue, or near-black unless listed above).
- If WEBSITE CSS COLORS are listed, the colors array must use only those hex values.
- If no colors were observed in either section, return colors: [] and describe the look in visualStyle without hex codes.

Set confidence to "low" if you have little data, "medium" if you have website or images but not both, "high" if you have solid signals from multiple sources.`,
        },
      ],
    },
    {
      name: 'brand_profile',
      schema: {
        type: 'object',
        properties: {
          summary: { type: 'string' },
          whatTheyDo: { type: 'string' },
          audience: { type: 'string' },
          toneAndVoice: { type: 'string' },
          visualStyle: { type: 'string' },
          colors: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                hex: { type: 'string' },
                label: { type: 'string' },
              },
              required: ['hex'],
              additionalProperties: false,
            },
          },
          fonts: { type: 'array', items: { type: 'string' } },
          differentiators: { type: 'string' },
          websiteInsights: { type: 'string' },
          confidence: { type: 'string', enum: ['low', 'medium', 'high'] },
          userOverrides: {
            type: 'object',
            properties: {},
            additionalProperties: { type: 'string' },
            required: [],
          },
        },
        required: [
          'summary', 'whatTheyDo', 'audience', 'toneAndVoice', 'visualStyle',
          'colors', 'fonts', 'differentiators', 'websiteInsights', 'confidence', 'userOverrides',
        ],
        additionalProperties: false,
      },
    },
    ),
  );
}

async function generateClarifications(
  profile: BrandProfile,
  allowedHexes: Set<string>,
): Promise<ClarificationQuestion[]> {
  type RawQuestion = { id: string; question: string; field: string; options: string[] };

  const result = await withBrandModel((model) =>
    requestStructuredObject<{ questions: RawQuestion[] }>(
      {
        model,
        max_completion_tokens: 900,
        messages: [
        {
          role: 'user',
          content: `You have produced this brand profile from uploaded media and/or a website crawl:

Summary: ${profile.summary}
What they do: ${profile.whatTheyDo}
Audience: ${profile.audience}
Tone & voice: ${profile.toneAndVoice}
Visual style: ${profile.visualStyle}
Colors: ${profile.colors.map((c) => c.hex + (c.label ? ` (${c.label})` : '')).join(', ') || 'none detected'}
Differentiators: ${profile.differentiators}
Confidence: ${profile.confidence}

Generate 3–5 smart clarification questions to confirm or sharpen the uncertain parts.

Rules for each question:
1. Reference something SPECIFIC you found (a phrase, a tone you observed) — make it feel personal, not generic.
2. Offer 3–4 specific answer choices that are plausible alternatives based on what you know, plus a final fallback option "Something else…".
3. The question should be short and conversational.
4. Focus on the fields where you were least certain or had to make assumptions.
5. COLOR RULES: Only mention a hex code if it appears in the Colors line above. Never invent purple, blue, or other colors not listed there. If Colors is "none detected", do not ask about specific hex values — ask about overall visual style instead. Do not generate a colors-field question (one will be added separately).

Return JSON with:
{
  "questions": [{
    "id": "<short-uuid>",
    "question": "<specific, personal question referencing what you found>",
    "field": "<field name>",
    "options": ["<specific option 1>", "<specific option 2>", "<specific option 3>", "Something else…"]
  }]
}`,
        },
      ],
    },
    {
      name: 'clarification_questions',
      schema: {
        type: 'object',
        properties: {
          questions: {
            type: 'array',
            items: {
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
        },
        required: ['questions'],
        additionalProperties: false,
      },
    },
    ),
  );

  let questions = result.questions
    .filter((q) => !questionUsesUnknownHexes(q.question, allowedHexes))
    .filter((q) => q.field !== 'colors')
    .map((q) => ({
      id: q.id || crypto.randomUUID(),
      question: q.question,
      field: q.field,
      options: q.options?.length ? q.options : ["Yes, that's right", 'Something else\u2026'],
    }));

  const colorQuestion = buildColorClarificationQuestion(profile);
  if (colorQuestion) {
    questions = questions.filter((q) => !/#[0-9a-fA-F]{3,8}\b/.test(q.question));
    questions = [colorQuestion, ...questions];
  }

  return questions.slice(0, 5);
}

// ---------------------------------------------------------------------------
// Public: startBrandOnboarding
// ---------------------------------------------------------------------------

export async function startBrandOnboarding(params: {
  projectId: string;
  store: WorkspaceStore;
  onThinkingChunk: (chunk: string) => void;
  onStatusChange: (status: OnboardingStatus) => void;
  onClarificationReady: (q: ClarificationQuestion) => void;
  onComplete: (profile: BrandProfile, clarifications: ClarificationQuestion[], crawledText: string) => void;
}): Promise<void> {
  const { projectId, store, onThinkingChunk, onStatusChange, onClarificationReady, onComplete } = params;

  const project = store.projects.find((p) => p.id === projectId);
  if (!project) throw new Error(`Project ${projectId} not found in store`);

  const { onboardingSources } = project;

  // Gather any user-typed description from recent chat messages
  const userDescription = project.onboardingMessages
    .filter((m) => m.role === 'user')
    .map((m) => m.content)
    .join('\n')
    .slice(0, 2000);

  onStatusChange('collecting');

  // Step 1 — Vision pass
  let visionSignals: VisionSignals | null = null;
  if (onboardingSources.media.length > 0) {
    onThinkingChunk('Looking at your brand images...\n');
    visionSignals = await runVisionPass(onboardingSources.media, onThinkingChunk);
  }

  // Step 2 — Website pass
  let websiteSignals: WebsiteSignals | null = null;
  let websiteColors: BrandColor[] = [];
  let crawledText = '';
  if (onboardingSources.websiteUrl) {
    onThinkingChunk('\nReading your website...\n');
    onStatusChange('analyzing');
    const result = await runWebsitePass(onboardingSources.websiteUrl, onThinkingChunk);
    websiteSignals = result.signals;
    crawledText = result.crawledText;
    websiteColors = result.websiteColors;
  }

  // Step 3 — Synthesize
  onStatusChange('analyzing');
  onThinkingChunk('\nPutting the brand profile together...\n');
  const rawProfile = await runSynthesis(
    {
      visionSignals,
      websiteSignals,
      websiteColors,
      userDescription,
      websiteUrl: onboardingSources.websiteUrl ?? '',
    },
    onThinkingChunk,
  );

  const profile = constrainProfileColors(
    rawProfile,
    websiteColors,
    visionSignals?.colors ?? [],
  );

  // Step 4 — Generate clarifications
  onStatusChange('clarifying');
  const allowedHexes = buildAllowedHexSet(websiteColors, visionSignals?.colors ?? []);
  const clarifications = await generateClarifications(profile, allowedHexes);

  // Fire first clarification to the caller
  if (clarifications.length > 0) {
    onClarificationReady(clarifications[0]);
  }

  onComplete(profile, clarifications, crawledText);
}

// ---------------------------------------------------------------------------
// Public: submitClarificationAnswer
// ---------------------------------------------------------------------------

export async function submitClarificationAnswer(params: {
  projectId: string;
  store: WorkspaceStore;
  questionId: string;
  answer: string;
  otherText?: string;
}): Promise<ClarificationQuestion | null> {
  const { projectId, store, questionId } = params;

  const project = store.projects.find((p: SpotProject) => p.id === projectId);
  if (!project) throw new Error(`Project ${projectId} not found`);

  const questions = project.pendingClarifications;
  const idx = questions.findIndex((q) => q.id === questionId);
  if (idx === -1) return null;

  // Find the next unanswered question after the one just answered
  const nextUnanswered = questions.slice(idx + 1).find((q) => !q.answer) ?? null;
  return nextUnanswered;
}

// ---------------------------------------------------------------------------
// Public: finalizeBrandOnboarding
// Called by App.tsx when submitClarificationAnswer returns null (all done)
// ---------------------------------------------------------------------------

export function finalizeBrandOnboarding(
  profile: BrandProfile,
  answeredQuestions: ClarificationQuestion[],
  brief: ProjectBrief,
  projectTitle = '',
): { updatedProfile: BrandProfile; updatedBrief: ProjectBrief } {
  // Merge non-default answers as userOverrides so the profile reflects corrections
  const overrides: Record<string, string> = { ...profile.userOverrides };
  for (const q of answeredQuestions) {
    const isFallback = q.answer === 'Something else…';
    const correction = isFallback ? q.otherText?.trim() : q.answer?.trim();
    if (correction) {
      overrides[q.field] = correction;
    }
  }

  const updatedProfile: BrandProfile = { ...profile, userOverrides: overrides };
  const updatedBrief = applyBrandProfileToBrief(brief, updatedProfile, projectTitle);

  return { updatedProfile, updatedBrief };
}
