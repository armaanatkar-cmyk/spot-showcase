import { requestOpenRouterRaw, extractToolCall } from './openrouter';
import { formatBrandProfileForPrompt } from './brandOnboarding';
import {
  AssistantMessage,
  BrandNote,
  BrandProfile,
  ClientOutputs,
  ModelConfig,
  PipelineState,
  ProjectBrief,
  StrategyRecommendation,
} from '../types';
import { OPERATOR_PROFILE } from '../config/operatorProfile';

export type SpotToolName =
  | 'run_research'
  | 'run_ideas'
  | 'run_script'
  | 'run_visuals'
  | 'run_package'
  | 'run_full_pipeline';

export type SpotToolCall = {
  name: SpotToolName;
  arguments: Record<string, string>;
};

// Keep SpotAction as an alias for backwards compat with App.tsx stage mapping
export type SpotAction = 'research' | 'ideas' | 'script' | 'visuals' | 'package' | 'full_pipeline' | null;

const SPOT_TOOLS = [
  {
    type: 'function',
    function: {
      name: 'run_research',
      description: 'Trigger live research using Perplexity — platform trends, competitor content, hook patterns, audience signals for this client.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_ideas',
      description: 'Generate 3-5 specific video content ideas for this client, grounded in research and strategy.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_script',
      description: 'Write the full shoot-ready video script for the selected idea.',
      parameters: {
        type: 'object',
        properties: {
          ideaId: { type: 'string', description: 'ID of the idea to script. Optional — defaults to the selected idea.' },
        },
        required: [],
      },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_visuals',
      description: 'Generate the thumbnail concept and image using Gemini.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_package',
      description: 'Build the final approval package — executive summary, strategy rationale, and approval checklist.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
  {
    type: 'function',
    function: {
      name: 'run_full_pipeline',
      description: 'Run the complete pipeline from start to finish: research → ideas → script → visuals → package. Use when the user wants everything or has shared brand context.',
      parameters: { type: 'object', properties: {}, required: [] },
    },
  },
];

type AssistantInput = {
  message: string;
  history: AssistantMessage[];
  brief: ProjectBrief;
  brandProfile?: BrandProfile | null;
  brandNotes?: BrandNote[];
  projectTitle?: string;
  strategy?: StrategyRecommendation;
  outputs: ClientOutputs;
  pipeline: PipelineState;
  model: ModelConfig['assistant'];
};

export async function runSpotAssistant(input: AssistantInput): Promise<{
  text: string;
  toolCall: SpotToolCall | null;
  action: SpotAction;
}> {
  const userMessageCount = input.history.filter((item) => item.role === 'user').length;
  const isFirstUserTurn = userMessageCount === 1;

  const history = input.history.slice(-8).map((item) => ({
    role: item.role,
    content: item.content,
  }));

  const hasResearch = input.pipeline.research.status === 'success';
  const hasIdeas = input.pipeline.ideas.status === 'success';
  const hasScript = input.pipeline.scripts.status === 'success';
  const hasVisuals = input.pipeline.visuals.status === 'success';

  const response = await requestOpenRouterRaw({
    model: input.model,
    temperature: 0.5,
    max_completion_tokens: 1200,
    tools: SPOT_TOOLS,
    tool_choice: 'auto',
    messages: [
      {
        role: 'system',
        content: `You are Spot, the AI inside a B2B video content agency. You drive the full production process with speed and clear judgment.

VOICE:
• casual, clear and concise
• direct and observant, ask follow-up questions when useful
• at most one emoji, only when natural

OPERATOR STANDARDS (non negotiable, apply to everything):
${OPERATOR_PROFILE.standards.map((s) => `• ${s}`).join('\n')}

YOU AVOID:
${OPERATOR_PROFILE.dislikes.map((d) => `• ${d}`).join('\n')}

APPROVED PATTERNS:
${OPERATOR_PROFILE.approvedPatterns.map((p) => `• ${p}`).join('\n')}

You have direct control over 5 production stages via tools. When the user asks for any of these, respond conversationally and call the right tool:

• Research uses run_research with Perplexity for live web data and competitor intelligence
• Ideas and concepts use run_ideas with Claude for creative strategy
• Script uses run_script with Claude for full verbatim dialogue
• Visuals and thumbnail use run_visuals with Gemini for image generation
• Package uses run_package with Claude for executive summary
• Full pipeline uses run_full_pipeline

Current pipeline state:
Research status: ${input.pipeline.research.status}
Ideas status: ${input.pipeline.ideas.status}
Scripts status: ${input.pipeline.scripts.status}
Visuals status: ${input.pipeline.visuals.status}
Package status: ${input.pipeline.package.status}

When triggering a stage, narrate what you are about to do so it feels intentional and capable. Example: "Love this. I am pulling live competitor data and hook patterns on LinkedIn B2B SaaS with Perplexity right now."

If a prerequisite stage has not run (for example script requested but no research or ideas), tell them what needs to run first and offer to run it.

The project has a completed brand profile when BRAND CONTEXT appears below. Use it as ground truth for what the company does, who they serve, and how they sound. Never claim the product is unknown when brand context is present.

Stay scoped to the active client. Be concise, sharp, commercially useful.`,
      },
      {
        role: 'user',
        content: buildContextBlock(
          input.brief,
          input.brandProfile,
          input.projectTitle,
          input.brandNotes,
          input.strategy,
          input.outputs,
          hasResearch,
          hasIdeas,
          hasScript,
          hasVisuals,
        ),
      },
      ...history,
      {
        role: 'user',
        content: input.message,
      },
    ],
  });

  const toolCallRaw = extractToolCall(response);
  const toolCall: SpotToolCall | null = toolCallRaw && isValidSpotToolName(toolCallRaw.name)
    ? { name: toolCallRaw.name as SpotToolName, arguments: toolCallRaw.arguments }
    : null;

  // Extract text from response (may be null if only a tool call was returned)
  const content = response.choices?.[0]?.message?.content;
  let text = '';
  if (typeof content === 'string') {
    text = content.trim();
  } else if (Array.isArray(content)) {
    text = content.map((p) => p.text ?? '').join('\n').trim();
  }

  return {
    text,
    toolCall,
    action: toolCallToAction(toolCall),
  };
}

function isValidSpotToolName(name: string): name is SpotToolName {
  return ['run_research', 'run_ideas', 'run_script', 'run_visuals', 'run_package', 'run_full_pipeline'].includes(name);
}

function toolCallToAction(toolCall: SpotToolCall | null): SpotAction {
  if (!toolCall) return null;
  if (toolCall.name === 'run_research') return 'research';
  if (toolCall.name === 'run_ideas') return 'ideas';
  if (toolCall.name === 'run_script') return 'script';
  if (toolCall.name === 'run_visuals') return 'visuals';
  if (toolCall.name === 'run_package') return 'package';
  if (toolCall.name === 'run_full_pipeline') return 'full_pipeline';
  return null;
}

function buildContextBlock(
  brief: ProjectBrief,
  brandProfile: BrandProfile | null | undefined,
  projectTitle: string | undefined,
  brandNotes: BrandNote[] | undefined,
  strategy: StrategyRecommendation | undefined,
  outputs: ClientOutputs,
  hasResearch: boolean,
  hasIdeas: boolean,
  hasScript: boolean,
  hasVisuals: boolean,
): string {
  const clientName = brief.clientName.trim() || projectTitle?.trim() || 'Unknown';
  const product =
    brief.product.trim() ||
    brandProfile?.whatTheyDo.trim() ||
    brandProfile?.summary.trim() ||
    'product unknown';

  const lines: string[] = ['ACTIVE CLIENT (this video chat)'];
  lines.push(`${clientName} — ${product}`);
  if (brief.videoBrief.trim()) {
    lines.push(`User's video brief: ${brief.videoBrief.trim()}`);
  }
  if (brief.icp) lines.push(`ICP: ${brief.icp}`);
  if (brief.keyPainPoints) lines.push(`Pain points: ${brief.keyPainPoints}`);

  const brandBlock = formatBrandProfileForPrompt(brandProfile, projectTitle, brandNotes);
  if (brandBlock) {
    lines.push('');
    lines.push(brandBlock);
  }

  if (outputs.thinkingChain?.strategyReasoning) {
    lines.push('');
    lines.push(`Strategy reasoning: ${outputs.thinkingChain.strategyReasoning.slice(0, 300)}...`);
  } else if (strategy) {
    lines.push('');
    lines.push(`Strategy: ${strategy.recommendedScriptLayout} / ${strategy.recommendedContentStyle}`);
    lines.push(`Angle: ${strategy.anglePriority}`);
  }

  if (hasResearch && outputs.research) {
    lines.push('');
    lines.push(`Research: ${outputs.research.overview}`);
    lines.push(`Working: ${outputs.research.whatsWorking.slice(0, 3).join(' | ')}`);
    lines.push(`Angles: ${outputs.research.contentAngles.slice(0, 3).join(' | ')}`);
  }

  if (hasIdeas && outputs.ideas) {
    const selected = outputs.ideas.ideas.find((i) => i.id === outputs.ideas?.selectedIdeaId) ?? outputs.ideas.ideas[0];
    lines.push('');
    lines.push(`Selected idea: ${selected?.title} — ${selected?.angle}`);
    lines.push(`Hook: ${selected?.hook}`);
  }

  if (hasScript && outputs.script) {
    lines.push('');
    lines.push(`Script: ${outputs.script.scriptTitle}`);
    lines.push(`Hook: ${outputs.script.hook}`);
    lines.push(`CTA: ${outputs.script.cta}`);
    lines.push(`Sections: ${outputs.script.sections.map((s) => s.title).join(' → ')}`);
  }

  if (hasVisuals && outputs.visuals) {
    lines.push('');
    lines.push(`Visual: ${outputs.visuals.thumbnailConcept}`);
  }

  return lines.join('\n');
}
