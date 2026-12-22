import { OPERATOR_PROFILE } from '../config/operatorProfile';
import {
  ClientOutputs,
  ClientWorkspace,
  EditProposal,
  EditableArtifact,
  ProjectBrief,
  ScriptPackage,
  StrategyRecommendation,
  VisualDirection,
} from '../types';
import { FriendlyPipelineError, requestStructuredObject } from './openrouter';
import { analyzeScriptTiming } from './scriptTiming';
import {
  applySelectedThumbnailVariation,
  generateThumbnailImage,
  getThumbnailVariations,
  normalizeVisualDirection,
} from './thumbnailGeneration';

type GenerateEditProposalInput = {
  artifact: EditableArtifact;
  instruction: string;
  brief: ProjectBrief;
  outputs: ClientOutputs;
  model: string;
  referenceImages?: ClientWorkspace['referenceImages'];
};

export async function generateEditProposal(input: GenerateEditProposalInput): Promise<EditProposal> {
  if (input.artifact === 'strategy') {
    return generateStrategyEditProposal(input);
  }
  if (input.artifact === 'scripts') {
    return generateScriptEditProposal(input);
  }
  return generateVisualEditProposal(input);
}

export function applyEditProposalToClient(client: ClientWorkspace, proposal: EditProposal): ClientWorkspace {
  if (proposal.patch.artifact === 'strategy') {
    const currentStrategy = client.outputs.strategy;
    if (!currentStrategy) return client;

    const nextStrategy: StrategyRecommendation = {
      ...currentStrategy,
      rationale: proposal.patch.rationale,
      anglePriority: proposal.patch.anglePriority,
      platformPlaybook: proposal.patch.platformPlaybook,
    };

    return {
      ...client,
      outputs: {
        ...client.outputs,
        strategy: nextStrategy,
        thinkingChain: {
          ...(client.outputs.thinkingChain ?? { strategyReasoning: '' }),
          strategySummary: proposal.patch.strategySummary,
        },
      },
    };
  }

  if (proposal.patch.artifact === 'scripts') {
    const currentScript = client.outputs.script;
    if (!currentScript) return client;

    const patch = proposal.patch;
    if (patch.scope === 'full' && patch.fullScript) {
      return {
        ...client,
        outputs: {
          ...client.outputs,
          script: patch.fullScript,
        },
      };
    }

    const nextScript = structuredClone(currentScript);
    if (patch.scope === 'hook') {
      nextScript.hook = patch.value;
      replaceFirstSpokenBlock(nextScript, patch.value);
    } else if (patch.scope === 'cta') {
      nextScript.cta = patch.value;
      replaceLastSpokenBlock(nextScript, patch.value);
    } else if (patch.scope === 'section' && patch.sectionId) {
      const section = nextScript.sections.find((item) => item.id === patch.sectionId);
      if (section) {
        const spoken = section.blocks.find((block) => block.type === 'spoken') ?? section.blocks[0];
        if (spoken) {
          spoken.content = patch.value;
        }
      }
    }

    return {
      ...client,
      outputs: {
        ...client.outputs,
        script: nextScript,
      },
    };
  }

  const currentVisuals = client.outputs.visuals;
  if (!currentVisuals) return client;

  const display =
    proposal.patch.displayImageDataUrl || proposal.patch.imageDataUrl || currentVisuals.displayImageDataUrl;
  const imageDataUrl = proposal.patch.imageDataUrl || display || currentVisuals.imageDataUrl;
  const nextVisuals: VisualDirection = normalizeVisualDirection({
    ...currentVisuals,
    thumbnailConcept: proposal.patch.thumbnailConcept,
    caption: proposal.patch.caption,
    brandApplication: proposal.patch.brandApplication,
    overlayStyleNotes: proposal.patch.overlayStyleNotes,
    imageDataUrl,
    displayImageDataUrl: display,
    variations: [
      {
        id: crypto.randomUUID(),
        label: 'Edited option',
        direction: proposal.patch.thumbnailConcept,
        caption: proposal.patch.caption,
        imageDataUrl,
        displayImageDataUrl: display,
      },
      ...getThumbnailVariations(currentVisuals).filter((item) => item.id !== currentVisuals.selectedVariationId),
    ].slice(0, 3),
    selectedVariationId: undefined,
  })!;

  const withSelection = applySelectedThumbnailVariation(
    nextVisuals,
    nextVisuals.variations[0]?.id ?? nextVisuals.selectedVariationId,
  );

  return {
    ...client,
    outputs: {
      ...client.outputs,
      visuals: withSelection,
    },
  };
}

async function generateStrategyEditProposal(input: GenerateEditProposalInput): Promise<EditProposal> {
  if (!input.outputs.strategy) {
    throw new FriendlyPipelineError('Spot needs a strategy before it can edit strategy.');
  }

  const result = await requestStructuredObject<{
    changeSize: 'small' | 'medium' | 'large';
    applyMode: 'replace' | 'variation';
    label: string;
    summary: string;
    strategySummary: string;
    rationale: string;
    anglePriority: string;
    platformPlaybook: string;
  }>(
    {
      model: input.model,
      temperature: 0.35,
      max_completion_tokens: 900,
      messages: [
        {
          role: 'system',
          content: `You are Spot's strategy editor. Create a focused edit proposal.

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}

Return a proposal that either replaces the current strategy or creates a variation.`,
        },
        {
          role: 'user',
          content: `CURRENT STRATEGY SUMMARY
${input.outputs.thinkingChain?.strategySummary || input.outputs.strategy.rationale}

CURRENT RATIONALE
${input.outputs.strategy.rationale}

CURRENT ANGLE
${input.outputs.strategy.anglePriority}

CURRENT PLAYBOOK
${input.outputs.strategy.platformPlaybook}

EDIT REQUEST
${input.instruction}`,
        },
      ],
    },
    {
      name: 'spot_strategy_edit_proposal',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          changeSize: { type: 'string', enum: ['small', 'medium', 'large'] },
          applyMode: { type: 'string', enum: ['replace', 'variation'] },
          label: { type: 'string' },
          summary: { type: 'string' },
          strategySummary: { type: 'string' },
          rationale: { type: 'string' },
          anglePriority: { type: 'string' },
          platformPlaybook: { type: 'string' },
        },
        required: ['changeSize', 'applyMode', 'label', 'summary', 'strategySummary', 'rationale', 'anglePriority', 'platformPlaybook'],
      },
    },
  );

  const beforeText = [
    input.outputs.thinkingChain?.strategySummary || input.outputs.strategy.rationale,
    input.outputs.strategy.anglePriority,
    input.outputs.strategy.platformPlaybook,
  ].join('\n\n');

  const afterText = [result.strategySummary, result.anglePriority, result.platformPlaybook].join('\n\n');

  return {
    id: crypto.randomUUID(),
    artifact: 'strategy',
    createdAt: new Date().toISOString(),
    changeSize: result.changeSize,
    applyMode: result.applyMode,
    label: result.label,
    summary: result.summary,
    beforeText,
    afterText,
    patch: {
      artifact: 'strategy',
      rationale: result.rationale,
      anglePriority: result.anglePriority,
      platformPlaybook: result.platformPlaybook,
      strategySummary: result.strategySummary,
    },
  };
}

async function generateScriptEditProposal(input: GenerateEditProposalInput): Promise<EditProposal> {
  if (!input.outputs.script) {
    throw new FriendlyPipelineError('Spot needs a script before it can edit the script.');
  }

  const sections = input.outputs.script.sections.map((section) => ({
    id: section.id,
    title: section.title,
    timeRange: section.timeRange,
    spoken: section.blocks.find((block) => block.type === 'spoken')?.content || section.blocks[0]?.content || '',
  }));

  const result = await requestStructuredObject<{
    changeSize: 'small' | 'medium' | 'large';
    applyMode: 'replace' | 'variation';
    label: string;
    summary: string;
    scope: 'hook' | 'cta' | 'section' | 'full';
    sectionId?: string;
    value: string;
    fullScript?: {
      scriptTitle: string;
      hook: string;
      cta: string;
      narrativeStructure: string;
      sections: Array<{
        id: string;
        title: string;
        timeRange: string;
        spoken: string;
      }>;
      overlayText: Array<{
        timestamp: string;
        text: string;
      }>;
      editingNotes: string[];
    };
  }>(
    {
      model: input.model,
      temperature: 0.45,
      max_completion_tokens: 1000,
      messages: [
        {
          role: 'system',
          content: `You are Spot's script editor. Create a focused edit proposal.

Rules:
- small edits should usually target hook or CTA
- medium edits can target a single section
- large edits should become variations and can replace the full script
- for scope=full, return a complete fullScript object
- for smaller scopes, return only one scoped change

Operator standards:
${OPERATOR_PROFILE.standards.map((item) => `- ${item}`).join('\n')}`,
        },
        {
          role: 'user',
          content: `SCRIPT TITLE
${input.outputs.script.scriptTitle}

HOOK
${input.outputs.script.hook}

CTA
${input.outputs.script.cta}

SECTIONS
${sections.map((section) => `${section.id} | ${section.title}\n${section.spoken}`).join('\n\n')}

EDIT REQUEST
${input.instruction}`,
        },
      ],
    },
    {
      name: 'spot_script_edit_proposal',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          changeSize: { type: 'string', enum: ['small', 'medium', 'large'] },
          applyMode: { type: 'string', enum: ['replace', 'variation'] },
          label: { type: 'string' },
          summary: { type: 'string' },
          scope: { type: 'string', enum: ['hook', 'cta', 'section', 'full'] },
          sectionId: { type: 'string' },
          value: { type: 'string' },
          fullScript: {
            type: 'object',
            additionalProperties: false,
            properties: {
              scriptTitle: { type: 'string' },
              hook: { type: 'string' },
              cta: { type: 'string' },
              narrativeStructure: { type: 'string' },
              sections: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    id: { type: 'string' },
                    title: { type: 'string' },
                    timeRange: { type: 'string' },
                    spoken: { type: 'string' },
                  },
                  required: ['id', 'title', 'timeRange', 'spoken'],
                },
              },
              overlayText: {
                type: 'array',
                items: {
                  type: 'object',
                  additionalProperties: false,
                  properties: {
                    timestamp: { type: 'string' },
                    text: { type: 'string' },
                  },
                  required: ['timestamp', 'text'],
                },
              },
              editingNotes: { type: 'array', items: { type: 'string' } },
            },
            required: ['scriptTitle', 'hook', 'cta', 'narrativeStructure', 'sections', 'overlayText', 'editingNotes'],
          },
        },
        required: ['changeSize', 'applyMode', 'label', 'summary', 'scope', 'value'],
      },
    },
  );

  const beforeText = getScriptBeforeText(input.outputs, result.scope, result.sectionId);
  const fullScript = result.scope === 'full' && result.fullScript
    ? buildFullScriptVariation(input.outputs.script, result.fullScript, input.brief)
    : undefined;
  const afterText = result.scope === 'full' && fullScript
    ? formatScriptVariation(fullScript)
    : result.value;

  return {
    id: crypto.randomUUID(),
    artifact: 'scripts',
    createdAt: new Date().toISOString(),
    changeSize: result.changeSize,
    applyMode: result.applyMode,
    label: result.label,
    summary: result.summary,
    beforeText,
    afterText,
    patch: {
      artifact: 'scripts',
      scope: result.scope,
      sectionId: result.scope === 'section' ? result.sectionId : undefined,
      value: result.value,
      fullScript,
    },
  };
}

async function generateVisualEditProposal(input: GenerateEditProposalInput): Promise<EditProposal> {
  if (!input.outputs.visuals) {
    throw new FriendlyPipelineError('Spot needs visual direction before it can edit visuals.');
  }

  const result = await requestStructuredObject<{
    changeSize: 'small' | 'medium' | 'large';
    applyMode: 'replace' | 'variation';
    label: string;
    summary: string;
    thumbnailConcept: string;
    caption: string;
    brandApplication: string;
    overlayStyleNotes: string[];
  }>(
    {
      model: input.model,
      temperature: 0.4,
      max_completion_tokens: 900,
      messages: [
        {
          role: 'system',
          content: `You are Spot's thumbnail direction editor. Propose a revised visual direction.

If the request is broad or asks for a new concept, use applyMode = variation.`,
        },
        {
          role: 'user',
          content: `CURRENT THUMBNAIL CONCEPT
${input.outputs.visuals.thumbnailConcept}

CURRENT CAPTION
${input.outputs.visuals.caption}

CURRENT BRAND APPLICATION
${input.outputs.visuals.brandApplication}

CURRENT OVERLAY NOTES
${input.outputs.visuals.overlayStyleNotes.join('\n')}

EDIT REQUEST
${input.instruction}`,
        },
      ],
    },
    {
      name: 'spot_visual_edit_proposal',
      schema: {
        type: 'object',
        additionalProperties: false,
        properties: {
          changeSize: { type: 'string', enum: ['small', 'medium', 'large'] },
          applyMode: { type: 'string', enum: ['replace', 'variation'] },
          label: { type: 'string' },
          summary: { type: 'string' },
          thumbnailConcept: { type: 'string' },
          caption: { type: 'string' },
          brandApplication: { type: 'string' },
          overlayStyleNotes: { type: 'array', items: { type: 'string' } },
        },
        required: ['changeSize', 'applyMode', 'label', 'summary', 'thumbnailConcept', 'caption', 'brandApplication', 'overlayStyleNotes'],
      },
    },
  );

  const beforeText = [
    input.outputs.visuals.thumbnailConcept,
    input.outputs.visuals.caption,
    input.outputs.visuals.brandApplication,
  ].join('\n\n');

  const afterText = [result.thumbnailConcept, result.caption, result.brandApplication].join('\n\n');
  const image = await generateThumbnailImage(
    {
      brief: input.brief,
      visualDirectionBias:
        input.outputs.strategy?.visualDirectionBias ??
        input.outputs.visuals?.brandApplication ??
        'High-contrast, premium B2B marketing visuals',
      script: {
        selectedIdeaTitle: input.outputs.script?.selectedIdeaTitle ?? 'Video',
        hook: input.outputs.script?.hook ?? input.instruction,
        visualMoments: input.outputs.script?.visualMoments,
      },
      referenceImages: input.referenceImages,
      editDirection: {
        thumbnailConcept: result.thumbnailConcept,
        caption: result.caption,
        brandApplication: result.brandApplication,
        overlayStyleNotes: result.overlayStyleNotes,
      },
    },
    input.model,
  );

  return {
    id: crypto.randomUUID(),
    artifact: 'visuals',
    createdAt: new Date().toISOString(),
    changeSize: result.changeSize,
    applyMode: result.applyMode,
    label: result.label,
    summary: result.summary,
    beforeText,
    afterText,
    patch: {
      artifact: 'visuals',
      thumbnailConcept: result.thumbnailConcept,
      caption: image.caption,
      brandApplication: result.brandApplication,
      overlayStyleNotes: result.overlayStyleNotes,
      imageDataUrl: image.imageDataUrl,
      displayImageDataUrl: image.displayImageDataUrl,
    },
  };
}

function replaceFirstSpokenBlock(script: ClientOutputs['script'], value: string) {
  if (!script) return;
  const firstSection = script.sections[0];
  const spoken = firstSection?.blocks.find((block) => block.type === 'spoken') ?? firstSection?.blocks[0];
  if (spoken) {
    spoken.content = value;
  }
}

function replaceLastSpokenBlock(script: ClientOutputs['script'], value: string) {
  if (!script) return;
  const lastSection = script.sections[script.sections.length - 1];
  const reversed = lastSection ? [...lastSection.blocks].reverse() : [];
  const spoken = reversed.find((block) => block.type === 'spoken') ?? (lastSection ? lastSection.blocks[lastSection.blocks.length - 1] : undefined);
  if (spoken) {
    spoken.content = value;
  }
}

function getScriptBeforeText(outputs: ClientOutputs, scope: 'hook' | 'cta' | 'section' | 'full', sectionId?: string) {
  if (!outputs.script) return '';
  if (scope === 'hook') return outputs.script.hook;
  if (scope === 'cta') return outputs.script.cta;
  if (scope === 'full') return formatScriptVariation(outputs.script);
  const section = outputs.script.sections.find((item) => item.id === sectionId) ?? outputs.script.sections[0];
  return section?.blocks.find((block) => block.type === 'spoken')?.content || section?.blocks[0]?.content || '';
}

function buildFullScriptVariation(
  current: ScriptPackage,
  update: {
    scriptTitle: string;
    hook: string;
    cta: string;
    narrativeStructure: string;
    sections: Array<{ id: string; title: string; timeRange: string; spoken: string }>;
    overlayText: Array<{ timestamp: string; text: string }>;
    editingNotes: string[];
  },
  brief: ProjectBrief,
): ScriptPackage {
  const next = structuredClone(current);
  next.scriptTitle = update.scriptTitle;
  next.hook = update.hook;
  next.cta = update.cta;
  next.narrativeStructure = update.narrativeStructure;
  next.overlayText = update.overlayText.length ? update.overlayText : next.overlayText;
  next.editingNotes = update.editingNotes.length ? update.editingNotes : next.editingNotes;

  update.sections.forEach((incoming) => {
    const section = next.sections.find((item) => item.id === incoming.id) ?? next.sections.find((item) => item.title === incoming.title);
    if (!section) return;
    section.title = incoming.title;
    section.timeRange = incoming.timeRange;
    const spoken = section.blocks.find((block) => block.type === 'spoken') ?? section.blocks[0];
    if (spoken) {
      spoken.content = incoming.spoken;
    }
  });

  replaceFirstSpokenBlock(next, update.hook);
  replaceLastSpokenBlock(next, update.cta);

  const timing = analyzeScriptTiming(next, brief);

  return {
    ...next,
    sections: timing.sections,
    spokenWordCount: timing.spokenWordCount,
    estimatedSpokenSeconds: timing.estimatedSpokenSeconds,
    targetDurationSeconds: timing.targetDurationSeconds,
    durationFit: timing.durationFit,
  };
}

function formatScriptVariation(script: ScriptPackage) {
  return [
    script.scriptTitle,
    `Hook: ${script.hook}`,
    `CTA: ${script.cta}`,
    ...script.sections.map((section) => {
      const spoken = section.blocks.find((block) => block.type === 'spoken')?.content || section.blocks[0]?.content || '';
      return `${section.id} ${section.title}\n${spoken}`;
    }),
  ].join('\n\n');
}
