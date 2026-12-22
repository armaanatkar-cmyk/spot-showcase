import { ProjectBrief, ReferenceImage, ThumbnailVariation, VisualDirection } from '../types';
import { FriendlyPipelineError, requestImage, type OpenRouterMessage } from './openrouter';
import { compressDataUrl } from './imageDataUrl';
import { composeThumbnailWithReference } from './thumbnailCompose';
import { getVideoSpecsFromUserBrief } from './videoIntent';

/** Best quality on OpenRouter today for integrated faces + 2K thumbs. */
export const THUMBNAIL_QUALITY_MODEL = 'google/gemini-3-pro-image-preview';

/** Faster/cheaper fallback if Pro is unavailable or over budget. */
export const THUMBNAIL_FAST_MODEL = 'google/gemini-3.1-flash-image-preview';

export const THUMBNAIL_VARIATION_COUNT = 3;

const THUMBNAIL_VARIATION_SPECS: Array<{ label: string; directive: string; temperature: number }> = [
  {
    label: 'Hero left',
    directive:
      'Layout: presenter face large on the LEFT third (40–50% of frame). Short bold hook text on the RIGHT. Dark gradient background, high contrast.',
    temperature: 0.52,
  },
  {
    label: 'Type forward',
    directive:
      'Layout: oversized bold hook typography (3–5 words) is the hero. Presenter visible but secondary — below or beside the text. Minimal background noise.',
    temperature: 0.62,
  },
  {
    label: 'Close-up',
    directive:
      'Layout: tight emotional face close-up dominates the frame. At most 2–3 words of text, or no text. Cinematic rim light, shallow depth of field.',
    temperature: 0.72,
  },
];

export type ThumbnailScriptContext = {
  selectedIdeaTitle: string;
  hook: string;
  visualMoments?: string[];
};

export type ThumbnailGenerationContext = {
  brief: ProjectBrief;
  visualDirectionBias: string;
  script: ThumbnailScriptContext;
  visualFeedback?: string[];
  referenceImages?: ReferenceImage[];
  /** Extra direction from visual edit flow. */
  editDirection?: {
    thumbnailConcept: string;
    caption: string;
    brandApplication: string;
    overlayStyleNotes: string[];
  };
  /** Per-option layout direction (visuals run generates 3). */
  variationDirective?: string;
  variationTemperature?: number;
};

export type ThumbnailImageResult = {
  prompt: string;
  imageDataUrl: string;
  displayImageDataUrl: string;
  caption: string;
  usedReferenceInModel: boolean;
  usedLegacyCompose: boolean;
};

function platformLabel(brief: ProjectBrief) {
  return getVideoSpecsFromUserBrief(brief).targetPlatform || 'social video';
}

function formatLabel(brief: ProjectBrief) {
  return getVideoSpecsFromUserBrief(brief).videoFormat || 'Short-form';
}

function aspectRatioForBrief(brief: ProjectBrief) {
  return formatLabel(brief) === 'Long-form' ? '16:9' : '9:16';
}

function layoutRulesForPlatform(platform: string, aspect: string) {
  const p = platform.toLowerCase();
  if (p.includes('youtube') && aspect === '16:9') {
    return 'YouTube wide thumbnail: presenter face on the left third (large, 45–55% of frame height), open negative space on the right for contrast. Expression should match the hook energy.';
  }
  if (p.includes('short') || p.includes('tiktok') || p.includes('reel') || aspect === '9:16') {
    return 'Vertical short-form thumbnail: face centered or upper-center, dominates the frame. Minimal background clutter. Must read at phone notification size.';
  }
  if (p.includes('linkedin')) {
    return 'LinkedIn feed thumbnail: professional but bold contrast, credible founder energy, not meme-y. Face clearly visible, clean corporate-adjacent styling.';
  }
  return 'Social feed thumbnail: one dominant focal point, high contrast, instantly readable at small size.';
}

export function buildThumbnailPrompt(context: ThumbnailGenerationContext) {
  const latestFeedback = (context.visualFeedback ?? []).slice(-3);
  const reference = context.referenceImages?.[0];
  const hasReference = Boolean(reference);
  const aspect = aspectRatioForBrief(context.brief);
  const platform = platformLabel(context.brief);
  const visualBeat = context.script.visualMoments?.[0]?.trim();
  const edit = context.editDirection;

  const storyLine = edit?.thumbnailConcept
    ? edit.thumbnailConcept
    : `Visual tension for "${context.script.selectedIdeaTitle}": ${context.script.hook}`;

  const lines = [
    `Create a single finished ${aspect} marketing video thumbnail image.`,
    '',
    'STORY',
    storyLine,
    visualBeat ? `Key visual beat from the script: ${visualBeat}` : '',
    '',
    'CLIENT',
    `Company: ${context.brief.clientName || 'Client'}`,
    `Product: ${context.brief.product || 'Product'}`,
    `Industry: ${context.brief.industry || 'B2B'}`,
    `Platform: ${platform}`,
    `Format: ${formatLabel(context.brief)}`,
    `Strategy visual bias: ${context.visualDirectionBias}`,
    '',
    'BRAND',
    `Brand colors (accents only, not wallpaper): ${context.brief.brandColors || 'warm amber and deep charcoal'}`,
    `Visual style: ${context.brief.visualPreferences || 'premium modern SaaS'}`,
    edit?.brandApplication ? `Brand application: ${edit.brandApplication}` : '',
    edit?.overlayStyleNotes?.length
      ? `Overlay/motion notes (for mood only, do not add UI chrome): ${edit.overlayStyleNotes.join(' | ')}`
      : '',
    '',
    'LAYOUT',
    layoutRulesForPlatform(platform, aspect),
    context.variationDirective ? `This option must follow: ${context.variationDirective}` : '',
    'Rule of thirds. One dominant focal point. Dark or muted background with a brightly lit subject performs well.',
    'Make this option visually distinct from generic thumbnails — unique composition within the same brand.',
    '',
    'STYLE RULES',
    '- Photoreal or premium cinematic — never stock-photo generic, never clipart.',
    '- High contrast, clean edges, readable when scaled to 120px wide.',
    '- Brand colors as rim light, accent glow, or graphic shapes — not flat color fills everywhere.',
    '- Optional: up to 4 words of bold thumbnail typography derived from the hook (high contrast, legible). If typography would look muddy, skip text.',
    '',
  ];

  if (hasReference) {
    lines.push(
      'REFERENCE PHOTO (attached)',
      '- The attached image is the real presenter. Preserve their likeness, skin tone, and general appearance.',
      '- Integrate them INTO the scene (shared lighting, natural pose). Do NOT paste them as a separate framed box, sticker, or picture-in-picture panel.',
      '- Face should be large and hero-sized (roughly 40–55% of frame height for talking-head refs).',
      '- Match direction of light on the face to the background. Subtle depth-of-field on background only.',
      '',
    );
  }

  if (latestFeedback.length) {
    lines.push('USER REFINEMENTS', latestFeedback.join(' | '), '');
  }

  if (edit?.caption) {
    lines.push('CAPTION MOOD (do not render as small caption text)', edit.caption, '');
  }

  lines.push('Deliver one polished thumbnail image ready for upload.');

  return lines.filter(Boolean).join('\n');
}

function buildThumbnailMessages(
  prompt: string,
  reference?: ReferenceImage,
): OpenRouterMessage[] {
  if (!reference?.dataUrl) {
    return [{ role: 'user', content: prompt }];
  }

  return [
    {
      role: 'user',
      content: [
        {
          type: 'image_url',
          image_url: { url: reference.dataUrl },
        },
        { type: 'text', text: prompt },
      ],
    },
  ];
}

function thumbnailImageConfig(brief: ProjectBrief) {
  return {
    aspect_ratio: aspectRatioForBrief(brief),
    // 1K keeps API payloads reliable; we compress again before saving to workspace.
    image_size: '1K' as const,
  };
}

function isMultimodalRejection(error: unknown) {
  const message =
    error instanceof FriendlyPipelineError
      ? `${error.publicMessage} ${error.technicalMessage ?? ''}`
      : error instanceof Error
        ? error.message
        : String(error);
  const lower = message.toLowerCase();
  return (
    lower.includes('image_url') ||
    lower.includes('multimodal') ||
    lower.includes('unsupported') ||
    lower.includes('modality') ||
    lower.includes('does not support') ||
    lower.includes('invalid') && lower.includes('content')
  );
}

export async function generateThumbnailImage(
  context: ThumbnailGenerationContext,
  model: string,
): Promise<ThumbnailImageResult> {
  const prompt = buildThumbnailPrompt(context);
  const reference = context.referenceImages?.[0];
  const imageConfig = thumbnailImageConfig(context.brief);

  const run = async (useReferenceInPrompt: boolean) => {
    const messages = buildThumbnailMessages(
      prompt,
      useReferenceInPrompt ? reference : undefined,
    );
    return requestImage({
      model,
      temperature:
        context.variationTemperature ??
        (reference && useReferenceInPrompt ? 0.55 : 0.65),
      max_completion_tokens: 900,
      modalities: ['image', 'text'],
      image_config: imageConfig,
      messages,
    });
  };

  let image;
  let usedReferenceInModel = false;

  if (reference) {
    try {
      image = await run(true);
      usedReferenceInModel = true;
    } catch (error) {
      if (!isMultimodalRejection(error)) {
        throw error;
      }
      image = await run(false);
    }
  } else {
    image = await run(false);
  }

  let displayImageDataUrl = image.imageDataUrl;
  let usedLegacyCompose = false;

  if (reference && !usedReferenceInModel) {
    displayImageDataUrl = await composeThumbnailWithReference(
      image.imageDataUrl,
      reference.dataUrl,
    );
    usedLegacyCompose = true;
  }

  const [compressedBase, compressedDisplay] = await Promise.all([
    compressDataUrl(image.imageDataUrl),
    compressDataUrl(displayImageDataUrl),
  ]);

  const storedDisplay =
    compressedDisplay.length <= compressedBase.length + 32
      ? compressedDisplay
      : compressedBase;

  return {
    prompt,
    imageDataUrl: compressedBase,
    displayImageDataUrl: storedDisplay,
    caption:
      image.text ||
      context.editDirection?.caption ||
      `Thumbnail for ${context.script.selectedIdeaTitle}`,
    usedReferenceInModel,
    usedLegacyCompose,
  };
}

export async function generateThumbnailVariations(
  context: ThumbnailGenerationContext,
  model: string,
  count = THUMBNAIL_VARIATION_COUNT,
): Promise<ThumbnailVariation[]> {
  const specs = THUMBNAIL_VARIATION_SPECS.slice(0, count);
  const results = await Promise.all(
    specs.map((spec) =>
      generateThumbnailImage(
        {
          ...context,
          variationDirective: spec.directive,
          variationTemperature: spec.temperature,
        },
        model,
      ),
    ),
  );

  return results.map((result, index) => ({
    id: crypto.randomUUID(),
    label: specs[index]?.label ?? `Option ${index + 1}`,
    direction: specs[index]?.directive ?? '',
    caption: result.caption,
    imageDataUrl: result.imageDataUrl,
    displayImageDataUrl: result.displayImageDataUrl,
  }));
}

export function getThumbnailVariations(visuals: VisualDirection): ThumbnailVariation[] {
  if (Array.isArray(visuals.variations) && visuals.variations.length > 0) {
    return visuals.variations;
  }

  const display = visuals.displayImageDataUrl || visuals.imageDataUrl;
  if (!display) {
    return [];
  }

  return [
    {
      id: visuals.selectedVariationId || 'primary',
      label: 'Option 1',
      direction: '',
      caption: visuals.caption,
      imageDataUrl: visuals.imageDataUrl || display,
      displayImageDataUrl: display,
    },
  ];
}

export function applySelectedThumbnailVariation(
  visuals: VisualDirection,
  variationId: string,
): VisualDirection {
  const selected = getThumbnailVariations(visuals).find((item) => item.id === variationId);
  if (!selected) {
    return visuals;
  }

  return {
    ...visuals,
    selectedVariationId: variationId,
    imageDataUrl: selected.imageDataUrl,
    displayImageDataUrl: selected.displayImageDataUrl,
    caption: selected.caption,
  };
}

export function normalizeVisualDirection(value: Partial<VisualDirection>): VisualDirection | undefined {
  if (!value || typeof value !== 'object') {
    return undefined;
  }

  const variations = getThumbnailVariations(value as VisualDirection);
  if (!variations.length) {
    return undefined;
  }

  const selected =
    variations.find((item) => item.id === value.selectedVariationId) ?? variations[0];

  return {
    prompt: typeof value.prompt === 'string' ? value.prompt : '',
    caption: selected.caption || (typeof value.caption === 'string' ? value.caption : ''),
    imageDataUrl: selected.imageDataUrl,
    displayImageDataUrl: selected.displayImageDataUrl,
    thumbnailConcept: typeof value.thumbnailConcept === 'string' ? value.thumbnailConcept : '',
    visualMoments: Array.isArray(value.visualMoments) ? value.visualMoments : [],
    brandApplication: typeof value.brandApplication === 'string' ? value.brandApplication : '',
    overlayStyleNotes: Array.isArray(value.overlayStyleNotes) ? value.overlayStyleNotes : [],
    editingStyleAdaptation:
      typeof value.editingStyleAdaptation === 'string' ? value.editingStyleAdaptation : '',
    appliedFeedback: Array.isArray(value.appliedFeedback) ? value.appliedFeedback : [],
    referenceImageId: typeof value.referenceImageId === 'string' ? value.referenceImageId : undefined,
    variations,
    selectedVariationId: selected.id,
  };
}
