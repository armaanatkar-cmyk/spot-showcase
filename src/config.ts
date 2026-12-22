import { ModelConfig, ProjectBrief, TargetLength, VideoFormat, VideoPlatform } from './types';

export const DEFAULT_MODELS: ModelConfig = {
  extract: __OPENROUTER_MODEL_EXTRACT__,
  research: __OPENROUTER_MODEL_RESEARCH__,
  script: __OPENROUTER_MODEL_SCRIPT__,
  thumbnail: __OPENROUTER_MODEL_THUMBNAIL__,
  assistant: __OPENROUTER_MODEL_ASSISTANT__,
};

export const OPENROUTER_SCRIPT_RESCUE_MODEL = 'anthropic/claude-opus-4.1';
export const OPENROUTER_SCRIPT_PRIMARY_MODEL = 'anthropic/claude-sonnet-4.6';

export const WORKSPACE_STORAGE_KEY = 'spot-workspaces-v3';
export const LEGACY_WORKSPACE_STORAGE_KEY = 'spot-client-workspaces-v2';

export const DEFAULT_PROJECT_BRIEF: ProjectBrief = {
  clientName: '',
  product: '',
  industry: '',
  targetPlatform: '',
  videoFormat: '',
  targetLength: '',
  businessObjective: '',
  icp: '',
  keyPainPoints: '',
  brandColors: '',
  brandFonts: '',
  visualPreferences: '',
  editingStyle: '',
  constraints: '',
  videoBrief: '',
  pastedContext: '',
  briefSnapshot: '',
  briefFileMeta: null,
  scriptLayoutOverride: '',
  contentStyleOverride: '',
};

export const VIDEO_PLATFORM_OPTIONS: VideoPlatform[] = [
  'TikTok',
  'Instagram Reels',
  'YouTube Shorts',
  'YouTube',
  'LinkedIn',
  'Other',
];

export const VIDEO_FORMAT_OPTIONS: VideoFormat[] = ['Short-form', 'Long-form'];

export const TARGET_LENGTH_OPTIONS: TargetLength[] = [
  '15 sec',
  '30 sec',
  '45 sec',
  '60 sec',
  '90 sec',
  '3 min',
  '5 min',
  '8 min',
  '12 min',
  'Custom',
] as const;

export const BUSINESS_OBJECTIVE_OPTIONS = [
  'Leads',
  'Demos',
  'Awareness',
  'Sales',
] as const;

export const SCRIPT_LAYOUT_OPTIONS = [
  'CEO authority narrative',
  'Authority explainer',
  'Punchy short-form',
  'Proof-driven short-form',
  'Founder talk-to-camera',
  'Cinematic case-study',
] as const;

export const CONTENT_STYLE_OPTIONS = [
  'Authority-led',
  'Algorithm-native',
  'Proof-heavy',
  'Narrative-led',
  'Editorial and cinematic',
] as const;

export const MODEL_OPTIONS = [
  {
    label: 'Claude Sonnet 4.6',
    value: 'anthropic/claude-sonnet-4.6',
  },
  {
    label: 'Perplexity Sonar',
    value: 'perplexity/sonar',
  },
  {
    label: 'Gemini 2.5 Flash',
    value: 'google/gemini-2.5-flash',
  },
  {
    label: 'Gemini 3.1 Flash Image Preview',
    value: 'google/gemini-3.1-flash-image-preview',
  },
  {
    label: 'Gemini 3 Pro Image (best quality)',
    value: 'google/gemini-3-pro-image-preview',
  },
] as const;

export const MODEL_OPTIONS_BY_STEP = {
  extract: ['anthropic/claude-sonnet-4.6', 'google/gemini-2.5-flash'],
  research: ['perplexity/sonar', 'anthropic/claude-sonnet-4.6', 'google/gemini-2.5-flash'],
  script: ['anthropic/claude-sonnet-4.6', 'google/gemini-2.5-flash'],
  thumbnail: [
    'google/gemini-3-pro-image-preview',
    'google/gemini-3.1-flash-image-preview',
  ],
  assistant: ['anthropic/claude-sonnet-4.6', 'google/gemini-2.5-flash', 'perplexity/sonar'],
} as const;
