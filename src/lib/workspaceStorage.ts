import {
  DEFAULT_MODELS,
  DEFAULT_PROJECT_BRIEF,
  LEGACY_WORKSPACE_STORAGE_KEY,
  WORKSPACE_STORAGE_KEY,
} from '../config';
import {
  applyBrandProfileToBrief,
} from './brandOnboarding';
import {
  legacyHasProductionActivity,
  reconcileOnboardingStatus,
  repairProjectBrandChats,
  splitOnboardingMessages,
  syncProjectChatsWithBrandProfile,
} from './brandContext';
import { normalizeBrandNotes } from './brandNotes';
import {
  AssistantMessage,
  BrandColor,
  BrandProfile,
  ClarificationQuestion,
  ClientOutputs,
  EditProposal,
  LegacyClientWorkspaceV2,
  LegacyWorkspaceStoreV2,
  ModelConfig,
  OnboardingSource,
  OnboardingStatus,
  PipelineState,
  ProductionChat,
  ProjectBrief,
  ApprovedOutputMemory,
  ReferenceImage,
  SpotProject,
  StepState,
  StoredBriefFileMeta,
  WorkspaceStore,
  WorkspaceTab,
} from '../types';
import { normalizeOpenClawConnection } from './openclaw/connection';
import { createDefaultOpenClawConnection } from './openclaw/constants';
import { normalizeVisualDirection } from './thumbnailGeneration';
import { stitchScriptSeriesParts } from './scriptSeries';
import { analyzeScriptTiming } from './scriptTiming';
import { OpenClawActivityEntry, OpenClawPendingAction } from '../types';

export const STORAGE_VERSION = 3;

export const INITIAL_PIPELINE_STATE: PipelineState = {
  research: { status: 'idle' },
  ideas: { status: 'idle' },
  scripts: { status: 'idle' },
  visuals: { status: 'idle' },
  package: { status: 'idle' },
};

export function createInitialOnboardingMessages(projectName = 'this project'): AssistantMessage[] {
  return [
    {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: `Hey! I'm Spot. This is a fresh project — upload any brand media (logos, decks, screenshots) or paste a website URL and I'll learn the brand before we do anything else.`,
      createdAt: new Date().toISOString(),
    },
  ];
}

export function createProductionChatMessages(): AssistantMessage[] {
  return [
    {
      id: crypto.randomUUID(),
      role: 'assistant',
      content:
        "Hey! I'm Spot. Tell me what video we're making — platform, angle, or goal — and I'll help you build the strategy and production package.",
      createdAt: new Date().toISOString(),
      kind: 'engine_welcome',
    },
  ];
}

export function createProductionChat(project: SpotProject, title = 'Untitled video idea'): ProductionChat {
  const now = new Date().toISOString();
  let brief: ProjectBrief = {
    ...DEFAULT_PROJECT_BRIEF,
    clientName: project.title === 'Untitled project' ? '' : project.title,
  };

  if (project.brandProfile) {
    brief = applyBrandProfileToBrief(brief, project.brandProfile, project.title);
  }

  return {
    id: crypto.randomUUID(),
    title,
    activeTab: 'overview',
    brief,
    pipeline: { ...INITIAL_PIPELINE_STATE },
    outputs: {},
    chatMessages: createProductionChatMessages(),
    visualMessages: [
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Use the box below the thumbnail to request visual tweaks. Spot will keep this thread scoped to this chat only.',
        createdAt: now,
      },
    ],
    approvedOutputs: [],
    savedVariations: [],
    workspaceError: null,
    sourceDigest: '',
    updatedAt: now,
    pendingEngineClarifications: [],
    openClawPending: null,
  };
}

export function createSpotProject(name = 'Untitled project'): SpotProject {
  const now = new Date().toISOString();

  return {
    id: crypto.randomUUID(),
    title: name,
    updatedAt: now,
    brandNotes: [],
    onboardingStatus: 'not_started',
    brandProfile: null,
    onboardingSources: { media: [] },
    onboardingThinkingLog: [],
    pendingClarifications: [],
    onboardingMessages: createInitialOnboardingMessages(name),
    referenceImages: [],
    models: { ...DEFAULT_MODELS },
    chats: [],
  };
}

export function createInitialStore(): WorkspaceStore {
  return {
    version: STORAGE_VERSION,
    activeProjectId: '',
    activeChatId: '',
    appView: 'board',
    projects: [],
    openClawConnection: createDefaultOpenClawConnection(),
    openClawActivity: [],
  };
}

export function migrateLegacyClientToProject(legacy: LegacyClientWorkspaceV2): SpotProject {
  const onboardingComplete = legacy.onboardingStatus === 'complete';
  const { onboardingMessages: splitOnboarding, productionMessages } = splitOnboardingMessages(
    legacy.chatMessages,
  );

  const onboardingMessages = onboardingComplete
    ? splitOnboarding.length
      ? splitOnboarding
      : legacy.chatMessages
    : legacy.chatMessages;

  const chats: ProductionChat[] = [];
  if (onboardingComplete && legacyHasProductionActivity(legacy)) {
    chats.push({
      id: crypto.randomUUID(),
      title: 'First video idea',
      activeTab: legacy.activeTab,
      brief: legacy.brief,
      pipeline: legacy.pipeline,
      outputs: legacy.outputs,
      chatMessages:
        productionMessages.length > 0 ? productionMessages : createProductionChatMessages(),
      visualMessages: legacy.visualMessages,
      approvedOutputs: legacy.approvedOutputs,
      savedVariations: legacy.savedVariations,
      workspaceError: legacy.workspaceError,
      sourceDigest: legacy.sourceDigest,
      updatedAt: legacy.updatedAt,
      pendingEngineClarifications: [],
    });
  }

  return repairProjectBrandChats({
    id: legacy.id,
    title: legacy.title,
    updatedAt: legacy.updatedAt,
    brandNotes: [],
    onboardingStatus: legacy.onboardingStatus,
    brandProfile: legacy.brandProfile,
    onboardingSources: legacy.onboardingSources,
    onboardingThinkingLog: legacy.onboardingThinkingLog,
    pendingClarifications: legacy.pendingClarifications,
    onboardingMessages,
    referenceImages: legacy.referenceImages,
    models: legacy.models,
    chats,
  });
}

export function migrateV2StoreToV3(legacy: LegacyWorkspaceStoreV2): WorkspaceStore {
  const projects = legacy.clients.map(migrateLegacyClientToProject);
  const activeLegacy = legacy.clients.find((client) => client.id === legacy.activeClientId) ?? legacy.clients[0];
  const activeProject = projects.find((project) => project.id === activeLegacy?.id) ?? projects[0];

  if (!activeProject) {
    return createInitialStore();
  }

  const activeChat = activeProject.chats[0];
  const appView =
    activeProject.onboardingStatus !== 'complete'
      ? 'onboarding'
      : 'studio';

  return {
    version: STORAGE_VERSION,
    activeProjectId: activeProject.id,
    activeChatId: activeChat?.id ?? '',
    appView,
    projects,
    openClawConnection: createDefaultOpenClawConnection(),
    openClawActivity: [],
  };
}

export function loadWorkspaceStore(): WorkspaceStore {
  if (typeof window === 'undefined') {
    return createInitialStore();
  }

  try {
    const v3Raw = window.localStorage.getItem(WORKSPACE_STORAGE_KEY);
    if (v3Raw) {
      const parsed = JSON.parse(v3Raw);
      return normalizeWorkspaceStore(parsed);
    }

    const v2Raw = window.localStorage.getItem(LEGACY_WORKSPACE_STORAGE_KEY);
    if (v2Raw) {
      const parsed = JSON.parse(v2Raw) as LegacyWorkspaceStoreV2;
      if (parsed.version === 2 && Array.isArray(parsed.clients)) {
        const migrated = migrateV2StoreToV3(parsed);
        saveWorkspaceStore(migrated);
        return migrated;
      }
    }

    return createInitialStore();
  } catch {
    window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
    window.localStorage.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
    return createInitialStore();
  }
}

function stripHeavyBinaryFields(workspace: WorkspaceStore): WorkspaceStore {
  const projects = workspace.projects.map((project) => ({
    ...project,
    chats: project.chats.map((chat) => {
      const visuals = chat.outputs.visuals;
      if (!visuals) {
        return chat;
      }

      const variations = Array.isArray(visuals.variations) ? visuals.variations : [];
      const slimVariations = variations.map((item) => {
        const display = item.displayImageDataUrl || item.imageDataUrl;
        const sameImage = Boolean(item.imageDataUrl && display && item.imageDataUrl === display);
        return sameImage
          ? { ...item, imageDataUrl: display, displayImageDataUrl: display }
          : item;
      });

      const display = visuals.displayImageDataUrl || visuals.imageDataUrl;
      const sameImage =
        Boolean(visuals.imageDataUrl && display && visuals.imageDataUrl === display);

      return {
        ...chat,
        outputs: {
          ...chat.outputs,
          visuals: {
            ...visuals,
            variations: slimVariations,
            ...(sameImage ? { imageDataUrl: display, displayImageDataUrl: display } : {}),
          },
        },
      };
    }),
  }));

  return { ...workspace, projects };
}

export function saveWorkspaceStore(workspace: WorkspaceStore) {
  if (typeof window === 'undefined') {
    return;
  }

  const persist = (payload: WorkspaceStore) => {
    window.localStorage.setItem(WORKSPACE_STORAGE_KEY, JSON.stringify(payload));
  };

  try {
    persist(workspace);
  } catch (error) {
    const isQuota =
      error instanceof DOMException &&
      (error.name === 'QuotaExceededError' || error.code === 22);
    if (!isQuota) {
      throw error;
    }
    try {
      persist(stripHeavyBinaryFields(workspace));
    } catch {
      // Avoid crashing React when the browser storage is full.
      console.warn('Spot could not persist workspace to localStorage (storage full).');
    }
  }
}

export function clearWorkspaceStore() {
  if (typeof window === 'undefined') {
    return;
  }

  window.localStorage.removeItem(WORKSPACE_STORAGE_KEY);
  window.localStorage.removeItem(LEGACY_WORKSPACE_STORAGE_KEY);
}

/** @deprecated Use createSpotProject */
export function createClientWorkspace(name = 'Untitled project'): LegacyClientWorkspaceV2 {
  const project = createSpotProject(name);
  const chat = createProductionChat(project, 'First video idea');
  return legacyClientFromProject(project, chat);
}

/** @deprecated Use createInitialOnboardingMessages */
export function createInitialAssistantMessages(clientName = 'this project'): AssistantMessage[] {
  return createInitialOnboardingMessages(clientName);
}

function legacyClientFromProject(project: SpotProject, chat: ProductionChat): LegacyClientWorkspaceV2 {
  return {
    id: project.id,
    title: project.title,
    activeTab: chat.activeTab,
    brief: chat.brief,
    pipeline: chat.pipeline,
    outputs: chat.outputs,
    models: project.models,
    chatMessages: project.onboardingStatus === 'complete' ? chat.chatMessages : project.onboardingMessages,
    visualMessages: chat.visualMessages,
    referenceImages: project.referenceImages,
    approvedOutputs: chat.approvedOutputs,
    savedVariations: chat.savedVariations,
    workspaceError: chat.workspaceError,
    sourceDigest: chat.sourceDigest,
    updatedAt: chat.updatedAt,
    onboardingStatus: project.onboardingStatus,
    brandProfile: project.brandProfile,
    onboardingSources: project.onboardingSources,
    onboardingThinkingLog: project.onboardingThinkingLog,
    pendingClarifications: project.pendingClarifications,
  };
}

export function normalizeWorkspaceStore(value: unknown): WorkspaceStore {
  if (!value || typeof value !== 'object') {
    return createInitialStore();
  }

  const parsed = value as Partial<WorkspaceStore>;

  if (parsed.version === 2 && Array.isArray((parsed as LegacyWorkspaceStoreV2).clients)) {
    return migrateV2StoreToV3(parsed as LegacyWorkspaceStoreV2);
  }

  if (parsed.version !== STORAGE_VERSION || !Array.isArray(parsed.projects)) {
    return createInitialStore();
  }

  const projects = parsed.projects
    .map(normalizeSpotProject)
    .filter((project): project is SpotProject => Boolean(project))
    .map(repairProjectBrandChats);

  let appView = isValidAppView(parsed.appView) ? parsed.appView : parsed.activeProjectId ? 'hub' : 'board';

  const activeProjectId =
    appView === 'board'
      ? ''
      : projects.some((project) => project.id === parsed.activeProjectId) && parsed.activeProjectId
        ? parsed.activeProjectId
        : projects[0]?.id ?? '';

  const activeProject = projects.find((project) => project.id === activeProjectId);

  if (activeProject?.onboardingStatus === 'complete' && appView === 'onboarding') {
    appView = 'hub';
  }

  const activeChatId =
    appView === 'studio' && activeProject?.chats.some((chat) => chat.id === parsed.activeChatId) && parsed.activeChatId
      ? parsed.activeChatId
      : appView === 'studio'
        ? activeProject?.chats[0]?.id ?? ''
        : '';

  return {
    version: STORAGE_VERSION,
    activeProjectId,
    activeChatId,
    appView,
    projects,
    openClawConnection: normalizeOpenClawConnection(parsed.openClawConnection),
    openClawActivity: normalizeOpenClawActivity(parsed.openClawActivity),
  };
}

function normalizeOpenClawActivity(value: unknown): OpenClawActivityEntry[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item): OpenClawActivityEntry | null => {
      if (!item || typeof item !== 'object') return null;
      const row = item as Partial<OpenClawActivityEntry>;
      if (typeof row.summary !== 'string' || typeof row.id !== 'string') return null;
      return {
        id: row.id,
        at: typeof row.at === 'string' ? row.at : new Date().toISOString(),
        direction: row.direction === 'inbound' ? 'inbound' : 'outbound',
        mode: row.mode === 'live' ? 'live' : 'off',
        summary: row.summary,
        payload: row.payload,
        ok: row.ok !== false,
        error: typeof row.error === 'string' ? row.error : undefined,
      };
    })
    .filter((entry): entry is OpenClawActivityEntry => Boolean(entry))
    .slice(0, 100);
}

function normalizeSpotProject(value: unknown): SpotProject | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const item = value as Partial<SpotProject>;
  const title = typeof item.title === 'string' && item.title.trim() ? item.title : 'Untitled project';
  const chats = Array.isArray(item.chats)
    ? item.chats.map(normalizeProductionChat).filter((chat): chat is ProductionChat => Boolean(chat))
    : [];

  const project = repairProjectBrandChats({
    id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
    title,
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    brandNotes: normalizeBrandNotes(item.brandNotes),
    onboardingStatus: isValidOnboardingStatus(item.onboardingStatus) ? item.onboardingStatus : 'not_started',
    brandProfile: normalizeBrandProfile(item.brandProfile),
    onboardingSources: normalizeOnboardingSources(item.onboardingSources),
    onboardingThinkingLog: Array.isArray(item.onboardingThinkingLog)
      ? item.onboardingThinkingLog.filter((s): s is string => typeof s === 'string')
      : [],
    pendingClarifications: normalizePendingClarifications(item.pendingClarifications),
    onboardingMessages: normalizeAssistantMessages(
      item.onboardingMessages,
      createInitialOnboardingMessages(title),
    ),
    referenceImages: normalizeReferenceImages(item.referenceImages),
    models: normalizeModels(item.models),
    chats,
  });
  return reconcileOnboardingStatus(syncProjectChatsWithBrandProfile(project));
}

function normalizeProductionChat(value: unknown): ProductionChat | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const item = value as Partial<ProductionChat>;
  const title = typeof item.title === 'string' && item.title.trim() ? item.title : 'Untitled video idea';
  const brief = normalizeBrief(item.brief);

  return {
    id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
    title,
    activeTab: isValidTab(item.activeTab) ? item.activeTab : 'overview',
    brief,
    pipeline: normalizePipeline(item.pipeline),
    outputs: normalizeOutputs(item.outputs, brief),
    chatMessages: normalizeAssistantMessages(item.chatMessages, createProductionChatMessages()),
    visualMessages: normalizeVisualMessages(item.visualMessages),
    approvedOutputs: normalizeApprovedOutputs(item.approvedOutputs),
    savedVariations: normalizeSavedVariations(item.savedVariations),
    workspaceError: typeof item.workspaceError === 'string' ? item.workspaceError : null,
    sourceDigest: typeof item.sourceDigest === 'string' ? item.sourceDigest : '',
    updatedAt: typeof item.updatedAt === 'string' ? item.updatedAt : new Date().toISOString(),
    pendingEngineClarifications: normalizePendingClarifications(item.pendingEngineClarifications),
    openClawPending: normalizeOpenClawPending(item.openClawPending),
  };
}

function normalizeOpenClawPending(value: unknown): OpenClawPendingAction | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<OpenClawPendingAction>;
  if (item.type !== 'run_stage' && item.type !== 'approve_output') return null;
  return {
    id: typeof item.id === 'string' ? item.id : crypto.randomUUID(),
    type: item.type,
    stage:
      item.stage === 'research' ||
      item.stage === 'ideas' ||
      item.stage === 'scripts' ||
      item.stage === 'visuals' ||
      item.stage === 'package'
        ? item.stage
        : undefined,
    artifact: item.artifact === 'idea' || item.artifact === 'package' ? item.artifact : undefined,
    ideaId: typeof item.ideaId === 'string' ? item.ideaId : undefined,
    requestedAt: typeof item.requestedAt === 'string' ? item.requestedAt : new Date().toISOString(),
  };
}

function normalizeAssistantMessages(
  value: unknown,
  fallback: AssistantMessage[],
): AssistantMessage[] {
  if (!Array.isArray(value)) {
    return fallback;
  }

  const messages = value
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const message = item as Partial<AssistantMessage>;
      if (
        typeof message.id !== 'string' ||
        (message.role !== 'assistant' && message.role !== 'user') ||
        typeof message.content !== 'string' ||
        typeof message.createdAt !== 'string'
      ) {
        return null;
      }

      const normalized: AssistantMessage = {
        id: message.id,
        role: message.role,
        content: message.content,
        createdAt: message.createdAt,
      };

      if (
        message.kind === 'thinking' ||
        message.kind === 'clarification' ||
        message.kind === 'brand_review' ||
        message.kind === 'text' ||
        message.kind === 'engine_welcome' ||
        message.kind === 'engine_timeline' ||
        message.kind === 'production_clarification' ||
        message.kind === 'engine_checkpoint' ||
        message.kind === 'visual_reference'
      ) {
        normalized.kind = message.kind;
      }

      if (message.payload && typeof message.payload === 'object') {
        normalized.payload = message.payload as AssistantMessage['payload'];
      }

      return normalized;
    })
    .filter((item): item is AssistantMessage => Boolean(item));

  return messages.length ? messages : fallback;
}

function extractLegacyVideoBrief(pastedContext: string): string {
  const match = pastedContext.match(/Video intent:\s*([^\n]+)/i);
  return match?.[1]?.trim() ?? '';
}

function normalizeBrief(value: unknown): ProjectBrief {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_PROJECT_BRIEF };
  }

  const item = value as Partial<ProjectBrief>;

  return {
    clientName: typeof item.clientName === 'string' ? item.clientName : '',
    product: typeof item.product === 'string' ? item.product : '',
    industry: typeof item.industry === 'string' ? item.industry : '',
    targetPlatform: isValidPlatform(item.targetPlatform) ? item.targetPlatform : '',
    videoFormat:
      item.videoFormat === 'Long-form'
        ? 'Long-form'
        : item.videoFormat === 'Short-form'
          ? 'Short-form'
          : ('' as ProjectBrief['videoFormat']),
    targetLength: typeof item.targetLength === 'string' ? item.targetLength : '',
    businessObjective: typeof item.businessObjective === 'string' ? item.businessObjective : '',
    icp: typeof item.icp === 'string' ? item.icp : '',
    keyPainPoints: typeof item.keyPainPoints === 'string' ? item.keyPainPoints : '',
    brandColors: typeof item.brandColors === 'string' ? item.brandColors : '',
    brandFonts: typeof item.brandFonts === 'string' ? item.brandFonts : '',
    visualPreferences: typeof item.visualPreferences === 'string' ? item.visualPreferences : '',
    editingStyle: typeof item.editingStyle === 'string' ? item.editingStyle : '',
    constraints: typeof item.constraints === 'string' ? item.constraints : '',
    videoBrief:
      typeof item.videoBrief === 'string' && item.videoBrief.trim()
        ? item.videoBrief
        : extractLegacyVideoBrief(typeof item.pastedContext === 'string' ? item.pastedContext : ''),
    pastedContext: typeof item.pastedContext === 'string' ? item.pastedContext : '',
    briefSnapshot: typeof item.briefSnapshot === 'string' ? item.briefSnapshot : '',
    briefFileMeta: normalizeBriefFileMeta(item.briefFileMeta),
    scriptLayoutOverride: typeof item.scriptLayoutOverride === 'string' ? item.scriptLayoutOverride : '',
    contentStyleOverride: typeof item.contentStyleOverride === 'string' ? item.contentStyleOverride : '',
  };
}

function normalizeBriefFileMeta(value: unknown): StoredBriefFileMeta | null {
  if (!value || typeof value !== 'object') {
    return null;
  }

  const item = value as Partial<StoredBriefFileMeta>;
  if (
    typeof item.name !== 'string' ||
    typeof item.size !== 'number' ||
    typeof item.type !== 'string'
  ) {
    return null;
  }

  return { name: item.name, size: item.size, type: item.type };
}

function normalizePipeline(value: unknown): PipelineState {
  if (!value || typeof value !== 'object') {
    return { ...INITIAL_PIPELINE_STATE };
  }

  const item = value as Partial<PipelineState>;
  return {
    research: normalizeStepState(item.research),
    ideas: normalizeStepState(item.ideas),
    scripts: normalizeStepState(item.scripts),
    visuals: normalizeStepState(item.visuals),
    package: normalizeStepState(item.package),
  };
}

function normalizeStepState<T>(value: unknown): StepState<T> {
  if (!value || typeof value !== 'object') {
    return { status: 'idle' };
  }

  const item = value as Partial<StepState<T>>;
  return {
    status:
      item.status === 'running' ||
      item.status === 'success' ||
      item.status === 'error' ||
      item.status === 'idle'
        ? item.status
        : 'idle',
    output: item.output,
    error: typeof item.error === 'string' ? item.error : undefined,
    startedAt: typeof item.startedAt === 'string' ? item.startedAt : undefined,
    completedAt: typeof item.completedAt === 'string' ? item.completedAt : undefined,
  };
}

function normalizeOutputs(value: unknown, brief: ProjectBrief): ClientOutputs {
  if (!value || typeof value !== 'object') {
    return {};
  }

  const outputs = value as ClientOutputs;
  if (outputs.script && (!outputs.script.spokenWordCount || !outputs.script.targetDurationSeconds)) {
    const timing = analyzeScriptTiming(outputs.script, brief);
    outputs.script = {
      ...outputs.script,
      sections: timing.sections,
      spokenWordCount: timing.spokenWordCount,
      estimatedSpokenSeconds: timing.estimatedSpokenSeconds,
      targetDurationSeconds: timing.targetDurationSeconds,
      durationFit: timing.durationFit,
    };
  }

  if (outputs.scriptSeries?.parts?.length) {
    outputs.scriptSeries = {
      ...outputs.scriptSeries,
      parts: outputs.scriptSeries.parts.map((part) => {
        if (!part.script?.sections?.length) return part;
        if (part.script.spokenWordCount && part.script.targetDurationSeconds) return part;
        const timing = analyzeScriptTiming(part.script, brief);
        return {
          ...part,
          script: {
            ...part.script,
            sections: timing.sections,
            spokenWordCount: timing.spokenWordCount,
            estimatedSpokenSeconds: timing.estimatedSpokenSeconds,
            targetDurationSeconds: timing.targetDurationSeconds,
            durationFit: timing.durationFit,
          },
        };
      }),
    };
    if (
      outputs.scriptSeries.mode === 'series' &&
      !outputs.scriptSeries.combinedScript &&
      outputs.scriptSeries.parts.length >= outputs.scriptSeries.partCount
    ) {
      outputs.scriptSeries.combinedScript = stitchScriptSeriesParts(
        outputs.scriptSeries.parts,
        brief,
        outputs.scriptSeries.targetDurationSeconds,
      );
      if (!outputs.script) {
        outputs.script = outputs.scriptSeries.combinedScript;
      }
    }
  }

  if (outputs.visuals) {
    outputs.visuals = normalizeVisualDirection(outputs.visuals) ?? outputs.visuals;
  }

  return outputs;
}

function normalizeModels(value: unknown): ModelConfig {
  if (!value || typeof value !== 'object') {
    return { ...DEFAULT_MODELS };
  }

  const item = value as Partial<ModelConfig>;
  const thumbnail = normalizeThumbnailModel(
    typeof item.thumbnail === 'string' ? item.thumbnail : DEFAULT_MODELS.thumbnail,
  );

  return {
    extract: typeof item.extract === 'string' ? item.extract : DEFAULT_MODELS.extract,
    research: typeof item.research === 'string' ? item.research : DEFAULT_MODELS.research,
    script: typeof item.script === 'string' ? item.script : DEFAULT_MODELS.script,
    thumbnail,
    assistant: typeof item.assistant === 'string' ? item.assistant : DEFAULT_MODELS.assistant,
  };
}

function normalizeThumbnailModel(value: string) {
  if (
    value === 'google/gemini-flash-1.5' ||
    value === 'google/gemini-2.5-flash-image-preview'
  ) {
    return 'google/gemini-3.1-flash-image-preview';
  }

  return value;
}

function normalizeVisualMessages(value: unknown): AssistantMessage[] {
  if (!Array.isArray(value)) {
    return [
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: 'Use the box below the thumbnail to request visual tweaks. Spot will keep this thread scoped to this chat only.',
        createdAt: new Date().toISOString(),
      },
    ];
  }

  const messages = normalizeAssistantMessages(value, []);
  return messages.length
    ? messages
    : [
        {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: 'Use the box below the thumbnail to request visual tweaks. Spot will keep this thread scoped to this chat only.',
          createdAt: new Date().toISOString(),
        },
      ];
}

function normalizeReferenceImages(value: unknown): ReferenceImage[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const image = item as Partial<ReferenceImage>;
      if (
        typeof image.id !== 'string' ||
        typeof image.name !== 'string' ||
        typeof image.dataUrl !== 'string' ||
        typeof image.createdAt !== 'string'
      ) {
        return null;
      }

      return {
        id: image.id,
        name: image.name,
        dataUrl: image.dataUrl,
        createdAt: image.createdAt,
      };
    })
    .filter((item): item is ReferenceImage => Boolean(item));
}

function normalizeApprovedOutputs(value: unknown): ApprovedOutputMemory[] {
  if (!Array.isArray(value)) {
    return [];
  }

  const memories: Array<ApprovedOutputMemory | null> = value
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const memory = item as Partial<ApprovedOutputMemory>;
      if (
        typeof memory.id !== 'string' ||
        typeof memory.createdAt !== 'string' ||
        typeof memory.strategySummary !== 'string' ||
        typeof memory.scriptTitle !== 'string' ||
        typeof memory.scriptHook !== 'string'
      ) {
        return null;
      }

      return {
        id: memory.id,
        createdAt: memory.createdAt,
        strategySummary: memory.strategySummary,
        scriptTitle: memory.scriptTitle,
        scriptHook: memory.scriptHook,
        overlaySummary: typeof memory.overlaySummary === 'string' ? memory.overlaySummary : undefined,
        thumbnailConcept: typeof memory.thumbnailConcept === 'string' ? memory.thumbnailConcept : undefined,
      };
    });

  return memories.filter((item): item is ApprovedOutputMemory => item !== null);
}

function normalizeSavedVariations(value: unknown): EditProposal[] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value
    .map((item) => {
      if (!item || typeof item !== 'object') {
        return null;
      }

      const proposal = item as Partial<EditProposal>;
      if (
        typeof proposal.id !== 'string' ||
        typeof proposal.createdAt !== 'string' ||
        (proposal.artifact !== 'strategy' &&
          proposal.artifact !== 'scripts' &&
          proposal.artifact !== 'visuals') ||
        (proposal.changeSize !== 'small' &&
          proposal.changeSize !== 'medium' &&
          proposal.changeSize !== 'large') ||
        (proposal.applyMode !== 'replace' && proposal.applyMode !== 'variation') ||
        typeof proposal.label !== 'string' ||
        typeof proposal.summary !== 'string' ||
        typeof proposal.beforeText !== 'string' ||
        typeof proposal.afterText !== 'string' ||
        !proposal.patch ||
        typeof proposal.patch !== 'object'
      ) {
        return null;
      }

      return proposal as EditProposal;
    })
    .filter((item): item is EditProposal => item !== null);
}

function isValidTab(value: unknown): value is WorkspaceTab {
  return (
    value === 'overview' ||
    value === 'strategy' ||
    value === 'research' ||
    value === 'ideas' ||
    value === 'scripts' ||
    value === 'visuals' ||
    value === 'package' ||
    value === 'chat'
  );
}

function isValidAppView(value: unknown): value is WorkspaceStore['appView'] {
  return value === 'board' || value === 'onboarding' || value === 'brand' || value === 'hub' || value === 'studio';
}

function isValidPlatform(value: unknown): value is ProjectBrief['targetPlatform'] {
  return (
    value === '' ||
    value === 'TikTok' ||
    value === 'Instagram Reels' ||
    value === 'YouTube Shorts' ||
    value === 'YouTube' ||
    value === 'LinkedIn' ||
    value === 'Other'
  );
}

function isValidOnboardingStatus(value: unknown): value is OnboardingStatus {
  return (
    value === 'not_started' ||
    value === 'collecting' ||
    value === 'analyzing' ||
    value === 'clarifying' ||
    value === 'review' ||
    value === 'complete'
  );
}

function normalizeBrandProfile(value: unknown): BrandProfile | null {
  if (!value || typeof value !== 'object') return null;
  const item = value as Partial<BrandProfile>;
  return {
    summary: typeof item.summary === 'string' ? item.summary : '',
    whatTheyDo: typeof item.whatTheyDo === 'string' ? item.whatTheyDo : '',
    audience: typeof item.audience === 'string' ? item.audience : '',
    toneAndVoice: typeof item.toneAndVoice === 'string' ? item.toneAndVoice : '',
    visualStyle: typeof item.visualStyle === 'string' ? item.visualStyle : '',
    colors: Array.isArray(item.colors)
      ? item.colors.filter((c): c is BrandColor => !!c && typeof (c as BrandColor).hex === 'string')
      : [],
    fonts: Array.isArray(item.fonts) ? item.fonts.filter((f): f is string => typeof f === 'string') : [],
    differentiators: typeof item.differentiators === 'string' ? item.differentiators : '',
    websiteInsights: typeof item.websiteInsights === 'string' ? item.websiteInsights : '',
    confidence: item.confidence === 'low' || item.confidence === 'medium' || item.confidence === 'high'
      ? item.confidence
      : 'low',
    userOverrides: item.userOverrides && typeof item.userOverrides === 'object' && !Array.isArray(item.userOverrides)
      ? (item.userOverrides as Record<string, string>)
      : {},
  };
}

function normalizeOnboardingSources(value: unknown): OnboardingSource {
  if (!value || typeof value !== 'object') return { media: [] };
  const item = value as Partial<OnboardingSource>;
  return {
    media: normalizeReferenceImages(item.media),
    websiteUrl: typeof item.websiteUrl === 'string' ? item.websiteUrl : undefined,
    crawledText: typeof item.crawledText === 'string' ? item.crawledText : undefined,
    crawledAt: typeof item.crawledAt === 'string' ? item.crawledAt : undefined,
  };
}

function normalizePendingClarifications(value: unknown): ClarificationQuestion[] {
  if (!Array.isArray(value)) return [];
  const result: ClarificationQuestion[] = [];
  for (const item of value) {
    if (!item || typeof item !== 'object') continue;
    const q = item as Partial<ClarificationQuestion>;
    if (typeof q.id !== 'string' || typeof q.question !== 'string' || typeof q.field !== 'string') continue;
    const normalized: ClarificationQuestion = {
      id: q.id,
      question: q.question,
      field: q.field,
      options: Array.isArray(q.options) ? q.options.filter((o): o is string => typeof o === 'string') : [],
    };
    if (typeof q.answer === 'string') normalized.answer = q.answer;
    if (typeof q.otherText === 'string') normalized.otherText = q.otherText;
    result.push(normalized);
  }
  return result;
}
