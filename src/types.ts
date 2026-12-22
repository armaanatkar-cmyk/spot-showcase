export const STEP_ORDER = ['research', 'ideas', 'scripts', 'visuals', 'package'] as const;
export const WORKSPACE_TABS = [
  'overview',
  'strategy',
  'research',
  'ideas',
  'scripts',
  'visuals',
  'package',
  'chat',
] as const;

export type ThinkingChain = {
  strategyReasoning: string;
  researchDecision?: 'needed' | 'skip';
  strategySummary?: string;
  researchFindings?: string;
  insightSynthesis?: string;
  scriptDraft?: string;
  critiqueNotes?: CritiqueResult;
  rewriteInstructions?: string[];
  selectedOutputDirection?: string;
};

export type CritiqueResult = {
  hookStrength: string;
  platformFit: string;
  durationFit?: string;
  spokenNaturalness?: string;
  verbatimDialogueQuality?: string;
  operatorStandardsMet: string[];
  operatorStandardsMissed: string[];
  verdict: 'approve' | 'minor-fix' | 'rewrite';
  specificFixes: string[];
};

export type StepId = (typeof STEP_ORDER)[number];
export type WorkspaceTab = (typeof WORKSPACE_TABS)[number];
export type StepStatus = 'idle' | 'running' | 'success' | 'error';

export type ModelConfig = {
  extract: string;
  research: string;
  script: string;
  thumbnail: string;
  assistant: string;
};

export type VideoPlatform =
  | 'TikTok'
  | 'Instagram Reels'
  | 'YouTube Shorts'
  | 'YouTube'
  | 'LinkedIn'
  | 'Other';

export type VideoFormat = 'Short-form' | 'Long-form';

export type TargetLength =
  | '15 sec'
  | '30 sec'
  | '45 sec'
  | '60 sec'
  | '90 sec'
  | '3 min'
  | '5 min'
  | '8 min'
  | '12 min'
  | 'Custom';

export type ProjectBrief = {
  clientName: string;
  product: string;
  industry: string;
  targetPlatform: VideoPlatform | '';
  videoFormat: VideoFormat | '';
  targetLength: TargetLength | string;
  businessObjective: string;
  icp: string;
  keyPainPoints: string;
  brandColors: string;
  brandFonts: string;
  visualPreferences: string;
  editingStyle: string;
  constraints: string;
  /** Plain-English video request from the user — the visible brief for this chat. */
  videoBrief: string;
  pastedContext: string;
  briefSnapshot: string;
  briefFileMeta: StoredBriefFileMeta | null;
  scriptLayoutOverride: string;
  contentStyleOverride: string;
};

export type StrategyRecommendation = {
  recommendedScriptLayout: string;
  recommendedContentStyle: string;
  anglePriority: string;
  visualDirectionBias: string;
  rationale: string;
  platformPlaybook: string;
};

export type ExtractedBrief = {
  clientName: string;
  product: string;
  icp: string;
  businessObjective: string;
  keyPainPoints: string[];
  contentStylePreferences: string[];
  avoid: string[];
  brandContext: string;
};

export type ResearchSource = {
  title: string;
  url: string;
};

export type ResearchBoard = {
  overview: string;
  whatsWorking: string[];
  whatsNotWorking: string[];
  competitorPatterns: string[];
  algorithmSignals: string[];
  contentAngles: string[];
  keywords: string[];
  sources: ResearchSource[];
};

export type VideoIdea = {
  id: string;
  title: string;
  angle: string;
  hook: string;
  whyItWorks: string;
  conversionPath: string;
  platformFit: string;
  executionNotes: string;
};

export type IdeasBoard = {
  summary: string;
  ideas: VideoIdea[];
  selectedIdeaId: string;
};

export type ScriptOverlay = {
  timestamp: string;
  text: string;
};

export type ScriptLegendItem = {
  cue: string;
  meaning: string;
};

export type ScriptSectionBlock = {
  type: 'spoken' | 'broll' | 'stat-card' | 'delivery-note' | 'live-demo' | 'end-card';
  label: string;
  content: string;
};

export type ScriptDurationFit = 'short' | 'fit' | 'long';

export type ScriptSection = {
  id: string;
  title: string;
  timeRange: string;
  blocks: ScriptSectionBlock[];
  targetSeconds?: number;
  spokenWordCount?: number;
  estimatedSpokenSeconds?: number;
  durationFit?: ScriptDurationFit;
};

export type ScriptSourceNote = {
  stat: string;
  value: string;
  source: string;
  usageNote: string;
};

export type ScriptClipMapItem = {
  title: string;
  timeRange: string;
  summary: string;
  platformFit: string;
};

export type ScriptSeriesPart = {
  partIndex: number;
  partCount: number;
  id: string;
  title: string;
  timeRange: string;
  startSeconds: number;
  endSeconds: number;
  script: ScriptPackage;
};

export type ScriptSeries = {
  mode: 'single' | 'series';
  targetDurationSeconds: number;
  targetLength: string;
  partCount: number;
  parts: ScriptSeriesPart[];
  combinedScript?: ScriptPackage;
};

export type ScriptPackage = {
  selectedIdeaId: string;
  selectedIdeaTitle: string;
  scriptTitle: string;
  presenter: string;
  targetLength: string;
  documentText?: string;
  targetDurationSeconds: number;
  spokenWordCount: number;
  estimatedSpokenSeconds: number;
  durationFit: ScriptDurationFit;
  formatLens: string;
  narrativeStructure: string;
  hook: string;
  cta: string;
  readingGuide: ScriptLegendItem[];
  sections: ScriptSection[];
  overlayText: ScriptOverlay[];
  visualMoments: string[];
  editingNotes: string[];
  sourceAppendix: ScriptSourceNote[];
  clipMap: ScriptClipMapItem[];
};

export type ThumbnailVariation = {
  id: string;
  label: string;
  direction: string;
  caption: string;
  imageDataUrl: string;
  displayImageDataUrl: string;
};

export type VisualDirection = {
  prompt: string;
  caption: string;
  imageDataUrl: string;
  displayImageDataUrl: string;
  thumbnailConcept: string;
  visualMoments: string[];
  brandApplication: string;
  overlayStyleNotes: string[];
  editingStyleAdaptation: string;
  appliedFeedback: string[];
  referenceImageId?: string;
  /** Three layout options generated per visuals run. */
  variations: ThumbnailVariation[];
  selectedVariationId: string;
};


export const OVERLAY_ANIMATIONS = [
  'scale-blur-in',
  'slide-up',
  'stagger-reveal',
  'word-swap',
  'highlight-flash',
  'punch-in',
] as const;

export const OVERLAY_SCENE_TYPES = [
  'punch-statement',
  'split-layout',
  'stat-card',
  'keyword-focus',
  'stacked-kinetic',
  'proof-demo',
  'cta',
] as const;

export const OVERLAY_LAYOUTS = [
  'full-bleed',
  'split-left',
  'split-right',
  'center-stack',
  'bottom-card',
  'floating-card',
] as const;

export const OVERLAY_POSITIONS = [
  'center',
  'top-left',
  'top-center',
  'middle-left',
  'middle-right',
  'bottom-left',
  'bottom-center',
] as const;

export const OVERLAY_INTENSITIES = ['low', 'medium', 'high'] as const;
export const OVERLAY_VISUAL_TYPES = [
  'phone-glow',
  'message-burst',
  'browser-workflow',
  'metric-pulse',
  'keyword-beam',
  'grid-panels',
  'cta-signal',
  'timeline-ripple',
] as const;

export type OverlayAnimation = (typeof OVERLAY_ANIMATIONS)[number];
export type OverlaySceneType = (typeof OVERLAY_SCENE_TYPES)[number];
export type OverlayLayout = (typeof OVERLAY_LAYOUTS)[number];
export type OverlayPosition = (typeof OVERLAY_POSITIONS)[number];
export type OverlayIntensity = (typeof OVERLAY_INTENSITIES)[number];
export type OverlayVisualType = (typeof OVERLAY_VISUAL_TYPES)[number];

export type OverlayScene = {
  sceneType: OverlaySceneType;
  start: string;
  end: string;
  timing: string;
  primaryText: string;
  secondaryText: string;
  eyebrow: string;
  emphasisWord: string;
  visualType: OverlayVisualType;
  visualCue: string;
  accentLabel: string;
  layout: OverlayLayout;
  position: OverlayPosition;
  animationIn: OverlayAnimation;
  animationOut: OverlayAnimation;
  visualTreatment: string;
  intensity: OverlayIntensity;
  styleNote: string;
};

export type OverlaySpec = {
  style: string;
  energy: string;
  creativeDirection: string;
  designPrinciples: string[];
  scenes: OverlayScene[];
};

export type OverlayScenePreview = {
  sceneId: string;
  label: string;
  html: string;
};

export type OverlayBundle = {
  summary: string;
  spec: OverlaySpec;
  html: string;
  scenePreviews: OverlayScenePreview[];
};

export type ApprovalPackage = {
  title: string;
  executiveSummary: string;
  strategySummary: string;
  researchHighlights: string[];
  ideaSummary: string;
  scriptSummary: string;
  visualSummary: string;
  editingSummary: string;
  approvalChecklist: string[];
};

export type ApprovedOutputMemory = {
  id: string;
  createdAt: string;
  strategySummary: string;
  scriptTitle: string;
  scriptHook: string;
  overlaySummary?: string;
  thumbnailConcept?: string;
};

export type EditableArtifact = 'strategy' | 'scripts' | 'visuals';

export type EditChangeSize = 'small' | 'medium' | 'large';

export type EditApplyMode = 'replace' | 'variation';

export type StrategyEditPatch = {
  artifact: 'strategy';
  rationale: string;
  anglePriority: string;
  platformPlaybook: string;
  strategySummary: string;
};

export type ScriptEditPatch = {
  artifact: 'scripts';
  scope: 'hook' | 'cta' | 'section' | 'full';
  sectionId?: string;
  value: string;
  fullScript?: ScriptPackage;
};

export type VisualsEditPatch = {
  artifact: 'visuals';
  thumbnailConcept: string;
  caption: string;
  brandApplication: string;
  overlayStyleNotes: string[];
  imageDataUrl?: string;
  displayImageDataUrl?: string;
};

export type EditPatch =
  | StrategyEditPatch
  | ScriptEditPatch
  | VisualsEditPatch;

export type EditProposal = {
  id: string;
  artifact: EditableArtifact;
  createdAt: string;
  changeSize: EditChangeSize;
  applyMode: EditApplyMode;
  label: string;
  summary: string;
  beforeText: string;
  afterText: string;
  patch: EditPatch;
};

export type ClientOutputs = {
  extract?: ExtractedBrief;
  strategy?: StrategyRecommendation;
  research?: ResearchBoard;
  ideas?: IdeasBoard;
  script?: ScriptPackage;
  scriptSeries?: ScriptSeries;
  visuals?: VisualDirection;
  package?: ApprovalPackage;
  thinkingChain?: ThinkingChain;
};

export type StepState<T> = {
  status: StepStatus;
  output?: T;
  error?: string;
  startedAt?: string;
  completedAt?: string;
};

export type PipelineState = {
  research: StepState<ResearchBoard>;
  ideas: StepState<IdeasBoard>;
  scripts: StepState<ScriptPackage>;
  visuals: StepState<VisualDirection>;
  package: StepState<ApprovalPackage>;
};

export type PipelineContext = {
  brief: ProjectBrief;
  briefText: string;
  extract?: ExtractedBrief;
  strategy?: StrategyRecommendation;
  research?: ResearchBoard;
  ideas?: IdeasBoard;
  script?: ScriptPackage;
  visuals?: VisualDirection;
};

export type ThinkingPayload = { steps: string[]; done: boolean };
export type ClarificationPayload = { question: ClarificationQuestion };
export type BrandReviewPayload = { profile: BrandProfile };

export type EngineStageStatus = 'pending' | 'running' | 'complete' | 'error' | 'skipped';

export type EngineTimelineStage = {
  id: StepId;
  label: string;
  status: EngineStageStatus;
  detail?: string;
};

export type EngineTimelinePayload = {
  stages: EngineTimelineStage[];
};

export type EngineCheckpointPayload = {
  type: 'idea_select';
  resolved: boolean;
};

export type VisualReferencePayload = {
  resolved: boolean;
};

export type VideoBriefPayload = {
  brief: ProjectBrief;
};

export type AssistantMessageKind =
  | 'text'
  | 'thinking'
  | 'clarification'
  | 'brand_review'
  | 'engine_welcome'
  | 'video_brief'
  | 'engine_timeline'
  | 'production_clarification'
  | 'engine_checkpoint'
  | 'visual_reference';

export type AssistantMessage = {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  createdAt: string;
  kind?: AssistantMessageKind;
  payload?:
    | ThinkingPayload
    | ClarificationPayload
    | BrandReviewPayload
    | EngineTimelinePayload
    | EngineCheckpointPayload
    | VisualReferencePayload
    | VideoBriefPayload;
};

export type BrandColor = {
  hex: string;
  label?: string;
};

export type BrandProfile = {
  summary: string;
  whatTheyDo: string;
  audience: string;
  toneAndVoice: string;
  visualStyle: string;
  colors: BrandColor[];
  fonts: string[];
  differentiators: string;
  websiteInsights: string;
  confidence: 'low' | 'medium' | 'high';
  userOverrides: Record<string, string>;
};

export type OnboardingStatus =
  | 'not_started'
  | 'collecting'
  | 'analyzing'
  | 'clarifying'
  | 'review'
  | 'complete';

export type OnboardingSource = {
  media: ReferenceImage[];
  websiteUrl?: string;
  crawledText?: string;
  crawledAt?: string;
};

export type ClarificationQuestion = {
  id: string;
  question: string;
  field: keyof BrandProfile | string;
  /** Model-generated specific options. The last entry is always a free-text fallback like "Something else…". */
  options: string[];
  /** The chosen option text (exact string from options, or free text if the fallback was selected). */
  answer?: string;
  otherText?: string;
};

export type ReferenceImage = {
  id: string;
  name: string;
  dataUrl: string;
  createdAt: string;
};

export type StoredBriefFileMeta = {
  name: string;
  size: number;
  type: string;
};

export type AppView = 'board' | 'onboarding' | 'brand' | 'hub' | 'studio';

export type ProductionChat = {
  id: string;
  title: string;
  activeTab: WorkspaceTab;
  brief: ProjectBrief;
  pipeline: PipelineState;
  outputs: ClientOutputs;
  chatMessages: AssistantMessage[];
  visualMessages: AssistantMessage[];
  approvedOutputs: ApprovedOutputMemory[];
  savedVariations: EditProposal[];
  workspaceError: string | null;
  sourceDigest: string;
  updatedAt: string;
  pendingEngineClarifications: ClarificationQuestion[];
  openClawPending?: OpenClawPendingAction | null;
};

export type BrandNote = {
  id: string;
  content: string;
  createdAt: string;
};

export type SpotProject = {
  id: string;
  title: string;
  updatedAt: string;
  /** Saved notes Spot should remember across all video chats in this project. */
  brandNotes: BrandNote[];
  onboardingStatus: OnboardingStatus;
  brandProfile: BrandProfile | null;
  onboardingSources: OnboardingSource;
  onboardingThinkingLog: string[];
  pendingClarifications: ClarificationQuestion[];
  onboardingMessages: AssistantMessage[];
  referenceImages: ReferenceImage[];
  models: ModelConfig;
  chats: ProductionChat[];
};

/** Merged project + chat view for studio helpers (legacy pipeline shape). */
export type ClientWorkspace = ProductionChat & {
  models: ModelConfig;
  referenceImages: ReferenceImage[];
  brandNotes: BrandNote[];
  onboardingStatus: OnboardingStatus;
  brandProfile: BrandProfile | null;
  onboardingSources: OnboardingSource;
  onboardingThinkingLog: string[];
  pendingClarifications: ClarificationQuestion[];
};

export type OpenClawMode = 'off' | 'live';

export const OPENCLAW_EVENT_TYPES = [
  'clarification_needed',
  'stage_complete',
  'approval_needed',
  'pipeline_stuck',
  'onboarding_complete',
  'error',
] as const;

export type OpenClawEventType = (typeof OPENCLAW_EVENT_TYPES)[number];

export type OpenClawConnection = {
  mode: OpenClawMode;
  gatewayUrl: string;
  gatewayToken: string;
  spotCommandSecret: string;
  notifyOn: Record<OpenClawEventType, boolean>;
  lastTestAt?: string;
  lastTestOk?: boolean;
};

export type OpenClawEventPayload = {
  event: OpenClawEventType;
  timestamp: string;
  projectId: string;
  projectTitle: string;
  chatId?: string;
  chatTitle?: string;
  stage?: StepId;
  deepLink: string;
  summary: string;
};

export type OpenClawActivityEntry = {
  id: string;
  at: string;
  direction: 'outbound' | 'inbound';
  mode: OpenClawMode;
  summary: string;
  payload?: unknown;
  ok: boolean;
  error?: string;
};

/** Queued by OpenClaw command API; executed when Spot app is open. */
export type OpenClawPendingAction = {
  id: string;
  type: 'run_stage' | 'approve_output';
  stage?: StepId;
  artifact?: 'package' | 'idea';
  ideaId?: string;
  requestedAt: string;
};

export type WorkspaceStore = {
  version: number;
  activeProjectId: string;
  activeChatId: string;
  appView: AppView;
  projects: SpotProject[];
  openClawConnection: OpenClawConnection;
  openClawActivity: OpenClawActivityEntry[];
};

/** @deprecated v2 store shape — used only for migration. */
export type LegacyWorkspaceStoreV2 = {
  version: number;
  activeClientId: string;
  clients: LegacyClientWorkspaceV2[];
};

/** @deprecated v2 client shape — used only for migration. */
export type LegacyClientWorkspaceV2 = {
  id: string;
  title: string;
  activeTab: WorkspaceTab;
  brief: ProjectBrief;
  pipeline: PipelineState;
  outputs: ClientOutputs;
  models: ModelConfig;
  chatMessages: AssistantMessage[];
  visualMessages: AssistantMessage[];
  referenceImages: ReferenceImage[];
  approvedOutputs: ApprovedOutputMemory[];
  savedVariations: EditProposal[];
  workspaceError: string | null;
  sourceDigest: string;
  updatedAt: string;
  onboardingStatus: OnboardingStatus;
  brandProfile: BrandProfile | null;
  onboardingSources: OnboardingSource;
  onboardingThinkingLog: string[];
  pendingClarifications: ClarificationQuestion[];
};
