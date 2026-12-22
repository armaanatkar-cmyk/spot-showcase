import {
  ChangeEvent,
  MouseEvent as ReactMouseEvent,
  ReactNode,
  useDeferredValue,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Search,
  Bot,
  BriefcaseBusiness,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  History,
  Download,
  Image as ImageIcon,
  Lightbulb,
  Maximize2,
  Minimize2,
  PackageOpen,
  Plus,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import { DEFAULT_PROJECT_BRIEF } from './config';
import { SpotThinkingBubble } from './components/SpotThinkingBubble';
import SpotChatInput, { AttachedFile, ChatInputSendData, SpotChatInputHandle } from './components/ui/claude-style-chat-input';
import { Badge } from './components/ui/badge';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Input } from './components/ui/input';
import { ScrollArea } from './components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Textarea } from './components/ui/textarea';
import { runSpotAssistant, SpotAction } from './lib/assistant';
import {
  clearWorkspaceStoreOnServer,
  flushWorkspaceStoreToServer,
  loadWorkspaceStoreFromServer,
  saveWorkspaceStoreToServer,
} from './lib/workspaceApi';
import {
  buildApprovalPackage,
  runApprovalPackage,
  runIdeasStage,
  runResearchStage,
  runScriptsStage,
  runVisualsStage,
} from './lib/pipeline';
import { applyEditProposalToClient, generateEditProposal } from './lib/edits';
import {
  getIdeasIssues,
  getPackageIssues,
  getResearchIssues,
  getScriptPanelIssues,
  getVisualIssues,
} from './lib/outputQuality';
import { renderScriptDocument } from './lib/scriptDocument';
import { ScriptSeriesPanel } from './components/engine/ScriptSeriesPanel';
import { ThumbnailOptionCard } from './components/engine/ThumbnailOptionCard';
import { ThumbnailPreviewLightbox } from './components/engine/ThumbnailPreviewLightbox';
import { ExpandableSection } from './components/ui/expandable-section';
import { FriendlyPipelineError } from './lib/openrouter';
import { describeApiSetupIssue, fetchSpotHealth, type SpotHealth } from './lib/spotHealth';
import {
  applySelectedThumbnailVariation,
  getThumbnailVariations,
} from './lib/thumbnailGeneration';
import { updateChatInStore, updateProjectInStore, updateStudioInStore } from './lib/appStoreUpdates';
import {
  clearWorkspaceStore,
  createInitialStore,
  loadWorkspaceStore,
  createProductionChat,
  createSpotProject,
  saveWorkspaceStore,
} from './lib/workspaceStorage';
import {
  getActiveChat,
  getActiveProject,
  getStudioSnapshot,
  resolveAppViewForProject,
  toStudioClient,
} from './lib/workspaceSelectors';
import { OpenClawSettingsCard } from './components/openclaw/OpenClawSettingsCard';
import { ProjectBoard } from './components/projects/ProjectBoard';
import { useOpenClawExecutor } from './hooks/useOpenClawExecutor';
import { useOpenClawNotifications } from './hooks/useOpenClawNotifications';
import { useOpenClawWorkspaceSync } from './hooks/useOpenClawWorkspaceSync';
import {
  getStageReadiness,
  hasStageArtifacts,
  stageArtifactFailureMessage,
} from './lib/stageReadiness';
import { ensureOpenClawSecret } from './lib/openclaw/connection';
import { ProjectHub } from './components/projects/ProjectHub';
import { OnboardingShell } from './components/projects/OnboardingShell';
import { ProjectsMenuShell } from './components/projects/ProjectsMenuShell';
import { StudioSidebar } from './components/projects/StudioSidebar';
import { StudioChatTransition, ViewTransition } from './components/ui/view-transition';
import {
  appViewTransitionKey,
  getNavigationDirection,
  type NavigationDirection,
} from './lib/appNavigation';
import {
  buildViewReturnPatch,
  captureViewReturn,
  DEFAULT_VIEW_RETURN,
  viewReturnBackLabel,
  type ViewReturnTarget,
} from './lib/viewReturn';
import { EditableTitleInput } from './components/ui/editable-title-input';
import { DEFAULT_CHAT_TITLE } from './lib/titleEditing';
import {
  ApprovedOutputMemory,
  AssistantMessage,
  BrandColor,
  BrandNote,
  BrandProfile,
  ClarificationQuestion,
  ClarificationPayload,
  BrandReviewPayload,
  EngineTimelinePayload,
  EngineCheckpointPayload,
  VisualReferencePayload,
  VideoBriefPayload,
  ThinkingPayload,
  ClientOutputs,
  ClientWorkspace,
  AppView,
  EditProposal,
  SpotProject,
  EditableArtifact,
  OnboardingSource,
  PipelineState,
  ProjectBrief,
  ReferenceImage,
  StepId,
  StepStatus,
  VideoIdea,
  VisualDirection,
  OpenClawConnection,
  WorkspaceStore,
  WorkspaceTab,
} from './types';
import { BrandThinkingCard } from './components/brand/BrandThinkingCard';
import { BrandClarificationCard } from './components/brand/BrandClarificationCard';
import { BrandProfileReviewCard } from './components/brand/BrandProfileReviewCard';
import {
  startBrandOnboarding,
  submitClarificationAnswer,
  finalizeBrandOnboarding,
  formatBrandProfileForPrompt,
} from './lib/brandOnboarding';
import { syncProjectChatsWithBrandProfile } from './lib/brandContext';
import { sanitizePastedContext, sanitizeProjectBrief } from './lib/briefContext';
import { compressDataUrl } from './lib/imageDataUrl';
import {
  applyClarificationToBrief,
  maybeGenerateProductionClarification,
  stageLabel as engineStageLabel,
  VIDEO_ENGINE_STAGES,
} from './lib/videoEngine';
import {
  alignTextToUserBrief,
  applyVideoIntentToBrief,
  clearStructuredVideoFields,
  getVideoSpecsFromUserBrief,
  parseVideoIntent,
  ensureBriefHasVideoIntent,
  resolveAuthoritativeVideoBrief,
} from './lib/videoIntent';
import { VideoEngineWelcomeCard } from './components/engine/VideoEngineWelcomeCard';
import { VideoBriefCard } from './components/engine/VideoBriefCard';
import { VideoEngineTimelineCard } from './components/engine/VideoEngineTimelineCard';
import { ProductionClarificationCard } from './components/engine/ProductionClarificationCard';
import { IdeaCheckpointCard } from './components/engine/IdeaCheckpointCard';
import { VisualReferencePromptCard } from './components/engine/VisualReferencePromptCard';
import { EngineActivityBatch } from './components/chat/EngineActivityBatch';
import { ArtifactReadyChip } from './components/chat/ArtifactReadyChip';
import { EngineCollapsedRow } from './components/chat/EngineCollapsedRow';
import { NewActivityPill } from './components/chat/NewActivityPill';
import {
  buildChatFeedSegments,
  getLatestEngineTimeline,
  getOpenEngineGate,
  getRunningTimelineStage,
  isEngineGateOpen,
  resolveStripFocusStage,
} from './lib/chatEngineLayout';
import { useChatScrollBehavior } from './hooks/useChatScrollBehavior';
import { normalizeChatTitle, normalizeProjectTitle } from './lib/titleEditing';
import { cn } from './lib/utils';
const UI_LAYOUT_STORAGE_KEY = 'spot-ui-layout-v1';

const OUTPUT_TABS: Array<{ key: WorkspaceTab; label: string; icon: typeof Search }> = [
  { key: 'strategy', label: 'Strategy', icon: BriefcaseBusiness },
  { key: 'research', label: 'Research', icon: Search },
  { key: 'ideas', label: 'Ideas', icon: Lightbulb },
  { key: 'scripts', label: 'Scripts', icon: Wand2 },
  { key: 'visuals', label: 'Visuals', icon: ImageIcon },
  { key: 'package', label: 'Package', icon: PackageOpen },
];

export default function App() {
  const [store, setStore] = useState<WorkspaceStore>(() => createInitialStore());
  const [navDirection, setNavDirection] = useState<NavigationDirection>('forward');
  const [auxiliaryReturnTarget, setAuxiliaryReturnTarget] =
    useState<ViewReturnTarget>(DEFAULT_VIEW_RETURN);
  const [isWorkspaceReady, setIsWorkspaceReady] = useState(false);
  const [briefFiles, setBriefFiles] = useState<Record<string, File | null>>({});
  const [activeStage, setActiveStage] = useState<StepId | null>(null);
  const [completedStage, setCompletedStage] = useState<StepId | null>(null);
  const [activeTabPanel, setActiveTabPanel] = useState<WorkspaceTab>('research');
  const [isPanelOpen, setIsPanelOpen] = useState(() => readStoredLayoutState().isRightPanelOpen);
  const [isLeftRailCollapsed, setIsLeftRailCollapsed] = useState(() => readStoredLayoutState().isLeftRailCollapsed);
  const [isPanelFullscreen, setIsPanelFullscreen] = useState(false);
  const [isRunning, setIsRunning] = useState(false);
  const [isAssistantTyping, setIsAssistantTyping] = useState(false);
  const [isEditPanelOpen, setIsEditPanelOpen] = useState(false);
  const [activeEditProposal, setActiveEditProposal] = useState<EditProposal | null>(null);
  const [isGeneratingEditProposal, setIsGeneratingEditProposal] = useState(false);
  const [isOnboardingRunning, setIsOnboardingRunning] = useState(false);
  const [spotHealth, setSpotHealth] = useState<SpotHealth | null>(null);
  const [isEngineRunning, setIsEngineRunning] = useState(false);
  const [openClawSettingsOpen, setOpenClawSettingsOpen] = useState(false);
  const { emitOpenClawEvent } = useOpenClawNotifications(store, setStore);
  const guidedEngineRef = useRef(false);
  const workspaceSyncPausedRef = useRef(false);
  const engineGateRef = useRef<{
    resolveClarification?: (value: { answer: string; otherText?: string }) => void;
    resolveIdeaPick?: () => void;
    resolveVisualRef?: () => void;
  }>({});
  const hasHydratedServerStore = useRef(false);
  const referenceInputRef = useRef<HTMLInputElement | null>(null);
  const chatInputRef = useRef<SpotChatInputHandle | null>(null);
  const storeRef = useRef(store);
  const briefFilesRef = useRef(briefFiles);
  const onboardingThinkingIdRef = useRef<string | null>(null);
  const onboardingThinkingTextRef = useRef('');

  useEffect(() => {
    storeRef.current = store;
    if (!hasHydratedServerStore.current) return;
    saveWorkspaceStore(store);
    saveWorkspaceStoreToServer(store).catch(() => undefined);
  }, [store]);

  useEffect(() => {
    briefFilesRef.current = briefFiles;
  }, [briefFiles]);

  useEffect(() => {
    let cancelled = false;
    void fetchSpotHealth().then((health) => {
      if (!cancelled) setSpotHealth(health);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      UI_LAYOUT_STORAGE_KEY,
      JSON.stringify({
        isLeftRailCollapsed,
        isRightPanelOpen: isPanelOpen,
      }),
    );
  }, [isLeftRailCollapsed, isPanelOpen]);

  useEffect(() => {
    if (!isPanelFullscreen) return undefined;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsPanelFullscreen(false);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPanelFullscreen]);

  useEffect(() => {
    let cancelled = false;

    async function hydrateWorkspace() {
      const forceReset =
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('reset') === '1';

      if (forceReset) {
        clearWorkspaceStore();
        try {
          await clearWorkspaceStoreOnServer();
        } catch {
          // Server may be offline; local cache is still cleared.
        }
        if (cancelled) return;
        const empty = createInitialStore();
        setStore(empty);
        hasHydratedServerStore.current = true;
        setIsWorkspaceReady(true);
        window.history.replaceState({}, '', window.location.pathname);
        return;
      }

      try {
        const serverStore = await loadWorkspaceStoreFromServer();
        if (cancelled) return;
        const localStore = loadWorkspaceStore();
        const serverHasData = serverStore.projects.length > 0;
        const localHasData = localStore.projects.length > 0;

        if (serverHasData) {
          clearWorkspaceStore();
          setStore(serverStore);
          saveWorkspaceStore(serverStore);
        } else if (localHasData) {
          setStore(localStore);
        } else {
          clearWorkspaceStore();
          setStore(createInitialStore());
        }
      } catch {
        if (cancelled) return;
        const localStore = loadWorkspaceStore();
        if (localStore.projects.length > 0) {
          setStore(localStore);
        } else {
          clearWorkspaceStore();
          setStore(createInitialStore());
        }
      } finally {
        if (!cancelled) {
          hasHydratedServerStore.current = true;
          setIsWorkspaceReady(true);
        }
      }
    }

    void hydrateWorkspace();

    return () => {
      cancelled = true;
    };
  }, []);

  const activeProject = getActiveProject(store);
  const activeChat = getActiveChat(store, activeProject);
  const studioClient =
    activeProject && activeChat ? toStudioClient(activeProject, activeChat) : null;

  useEffect(() => {
    if (!studioClient) return;
    const preferredTab = isOutputTab(studioClient.activeTab) ? studioClient.activeTab : 'strategy';
    setActiveTabPanel(preferredTab);
    setCompletedStage(null);
    setActiveStage(null);
    setIsEditPanelOpen(false);
    setActiveEditProposal(null);
    setIsPanelFullscreen(false);
    setIsOnboardingRunning(false);
    onboardingThinkingIdRef.current = null;
    onboardingThinkingTextRef.current = '';
  }, [studioClient?.id]);

  const scrollMessages =
    store.appView === 'onboarding'
      ? activeProject?.onboardingMessages
      : studioClient?.chatMessages;

  const activeFile = activeChat ? briefFiles[activeChat.id] ?? null : null;
  const hasBriefContext = studioClient
    ? Boolean(studioClient.brief.videoBrief.trim()) ||
      Boolean(studioClient.brief.briefSnapshot.trim()) ||
      Boolean(studioClient.brief.pastedContext.trim()) ||
      Boolean(studioClient.brief.clientName.trim()) ||
      Boolean(studioClient.brief.product.trim()) ||
      Boolean(activeFile)
    : false;
  const artifactChips = studioClient ? buildArtifactChips(studioClient) : [];
  const editableArtifact = getEditableArtifact(activeTabPanel);
  const savedVariations =
    studioClient?.savedVariations.filter((variation) => variation.artifact === editableArtifact) ?? [];
  const readinessByStage = useMemo(
    () =>
      studioClient
        ? {
            research: getStageReadiness(studioClient, 'research'),
            ideas: getStageReadiness(studioClient, 'ideas'),
            scripts: getStageReadiness(studioClient, 'scripts'),
            visuals: getStageReadiness(studioClient, 'visuals'),
            package: getStageReadiness(studioClient, 'package'),
          }
        : {
            research: { ready: false, message: '' },
            ideas: { ready: false, message: '' },
            scripts: { ready: false, message: '' },
            visuals: { ready: false, message: '' },
            package: { ready: false, message: '' },
          },
    [studioClient],
  );
  const canExport = Boolean(studioClient?.outputs.package);
  const hasEngineWelcomeOnly =
    studioClient?.chatMessages.length === 1 && studioClient.chatMessages[0]?.kind === 'engine_welcome';
  const emptyState = studioClient
    ? !hasEngineWelcomeOnly && studioClient.chatMessages.length <= 1 && !hasBriefContext
    : false;

  const engineTimelineEntry = useMemo(
    () => (studioClient ? getLatestEngineTimeline(studioClient.chatMessages) : null),
    [studioClient?.chatMessages],
  );
  const openEngineGate = useMemo(
    () => (studioClient ? getOpenEngineGate(studioClient.chatMessages) : null),
    [studioClient?.chatMessages],
  );
  const chatFeedSegments = useMemo(
    () =>
      studioClient ? buildChatFeedSegments(studioClient.chatMessages, false) : [],
    [studioClient?.chatMessages],
  );
  const stripFocusStage = resolveStripFocusStage({
    isEngineRunning,
    runningStage: engineTimelineEntry
      ? getRunningTimelineStage(engineTimelineEntry.payload)
      : null,
    openGate: openEngineGate,
    activeStage,
  });
  const scrollFreeze = Boolean(studioClient && isEngineGateOpen(studioClient.chatMessages));

  const { chatBottomRef, bindScrollViewport, showNewActivityPill, scrollToBottom, handleScroll: handleChatScroll } =
    useChatScrollBehavior({
      scrollDeps: [
        scrollMessages,
        activeStage,
        completedStage,
        isAssistantTyping,
        chatFeedSegments.length,
        isEngineRunning,
      ],
      freezeScroll: scrollFreeze,
    });

  useEffect(() => {
    if (store.appView !== 'studio' || !studioClient) return;
    if (openEngineGate?.type !== 'idea_select') return;
    setActiveTabPanel('ideas');
    setIsPanelOpen(true);
    updateActiveClient((client) => ({ ...client, activeTab: 'ideas' }));
  }, [store.appView, studioClient?.id, openEngineGate?.message.id]);

  function setAppView(appView: AppView, patch: Partial<WorkspaceStore> = {}) {
    setStore((current) => {
      setNavDirection(getNavigationDirection(current.appView, appView));
      return { ...current, appView, ...patch };
    });
  }

  function rememberAuxiliaryReturn(target: ViewReturnTarget = captureViewReturn(storeRef.current)) {
    setAuxiliaryReturnTarget(target);
  }

  function restoreAuxiliaryReturn() {
    setAppView(auxiliaryReturnTarget.appView, buildViewReturnPatch(auxiliaryReturnTarget));
  }

  function goToAllProjects() {
    rememberAuxiliaryReturn({ appView: 'board', activeChatId: '' });
    setAppView('board', { activeProjectId: '', activeChatId: '' });
  }

  function handleCreateProject() {
    const project = createSpotProject();
    rememberAuxiliaryReturn({ appView: 'board', activeChatId: '' });
    setStore((current) => {
      setNavDirection(getNavigationDirection(current.appView, 'onboarding'));
      return {
        ...current,
        projects: [project, ...current.projects],
        activeProjectId: project.id,
        activeChatId: '',
        appView: 'onboarding',
      };
    });
  }

  function handleOpenProject(projectId: string) {
    const project = store.projects.find((p) => p.id === projectId);
    if (!project) return;
    const view = resolveAppViewForProject(project, project.chats.length ? 'hub' : 'hub');
    rememberAuxiliaryReturn({ appView: 'board', activeChatId: '' });
    setStore((current) => {
      setNavDirection(getNavigationDirection(current.appView, view));
      return {
        ...current,
        activeProjectId: projectId,
        activeChatId: project.chats[0]?.id ?? '',
        appView: view,
      };
    });
  }

  function handleDeleteProject(projectId: string) {
    setStore((current) => {
      setNavDirection(getNavigationDirection(current.appView, 'board'));
      const projects = current.projects.filter((p) => p.id !== projectId);
      rememberAuxiliaryReturn({ appView: 'board', activeChatId: '' });
      return {
        ...current,
        projects,
        activeProjectId: '',
        activeChatId: '',
        appView: 'board' as const,
      };
    });
    setBriefFiles({});
  }

  function handleCreateChat() {
    if (!activeProject) return;
    const chat = createProductionChat(activeProject);
    setIsLeftRailCollapsed(false);
    setStore((current) => {
      setNavDirection(getNavigationDirection(current.appView, 'studio'));
      return {
        ...updateProjectInStore(current, activeProject.id, (project) => ({
          ...project,
          chats: [chat, ...project.chats],
        })),
        activeChatId: chat.id,
        appView: 'studio',
      };
    });
  }

  function handleOpenChat(chatId: string) {
    setStore((current) => {
      if (current.appView !== 'studio') {
        setNavDirection(getNavigationDirection(current.appView, 'studio'));
      }
      return {
        ...current,
        activeChatId: chatId,
        appView: 'studio',
      };
    });
  }

  function handleOpenBrand() {
    if (!activeProject) return;
    rememberAuxiliaryReturn();
    if (activeProject.onboardingStatus !== 'complete') {
      setAppView('onboarding');
      return;
    }
    setAppView('brand');
  }

  function appendEngineChatMessage(clientId: string, message: AssistantMessage) {
    updateClientById(clientId, (client) => ({
      ...client,
      chatMessages: [...client.chatMessages, message],
    }));
  }

  function waitForEngineClarification() {
    return new Promise<{ answer: string; otherText?: string }>((resolve) => {
      engineGateRef.current.resolveClarification = resolve;
    });
  }

  function waitForIdeaCheckpoint() {
    return new Promise<void>((resolve) => {
      engineGateRef.current.resolveIdeaPick = resolve;
    });
  }

  function waitForVisualReference() {
    return new Promise<void>((resolve) => {
      engineGateRef.current.resolveVisualRef = resolve;
    });
  }

  async function runGuidedVideoEngine(clientId: string, videoIntent?: string) {
    if (!activeProject || activeProject.onboardingStatus !== 'complete') {
      updateClientById(clientId, (client) => ({
        ...client,
        chatMessages: [
          ...client.chatMessages,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: "Finish brand setup for this project first — then I can run the full video engine.",
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      return;
    }

    if (isRunning || isEngineRunning) return;

    setIsEngineRunning(true);
    guidedEngineRef.current = true;
    workspaceSyncPausedRef.current = true;

    if (videoIntent?.trim()) {
      const parsed = parseVideoIntent(videoIntent);
      appendEngineChatMessage(clientId, {
        id: crypto.randomUUID(),
        role: 'user',
        content: videoIntent.trim(),
        createdAt: new Date().toISOString(),
      });
      updateClientById(clientId, (client) => {
        const brief = sanitizeProjectBrief(
          applyVideoIntentToBrief(clearStructuredVideoFields(client.brief), parsed),
        );
        return { ...client, brief };
      });
      const afterIntent = getClientSnapshot(storeRef.current, clientId);
      if (afterIntent?.brief.videoBrief.trim()) {
        appendEngineChatMessage(clientId, {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString(),
          kind: 'video_brief',
          payload: { brief: afterIntent.brief } satisfies VideoBriefPayload,
        });
      }
    } else {
      updateClientById(clientId, (client) => ({
        ...client,
        brief: ensureBriefHasVideoIntent(
          sanitizeProjectBrief(clearStructuredVideoFields(client.brief)),
          client.chatMessages,
        ),
      }));
      const existing = getClientSnapshot(storeRef.current, clientId);
      if (!existing) {
        guidedEngineRef.current = false;
        workspaceSyncPausedRef.current = false;
        setIsEngineRunning(false);
        return;
      }
      if (!resolveAuthoritativeVideoBrief(existing.brief, existing.chatMessages)) {
        appendEngineChatMessage(clientId, {
          id: crypto.randomUUID(),
          role: 'assistant',
          content:
            'Describe the video first — use the production engine box (what you write becomes your brief), then start again.',
          createdAt: new Date().toISOString(),
        });
        guidedEngineRef.current = false;
        workspaceSyncPausedRef.current = false;
        setIsEngineRunning(false);
        return;
      }
      const hasBriefCard = existing.chatMessages.some((m) => m.kind === 'video_brief');
      if (!hasBriefCard) {
        appendEngineChatMessage(clientId, {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: '',
          createdAt: new Date().toISOString(),
          kind: 'video_brief',
          payload: { brief: existing.brief } satisfies VideoBriefPayload,
        });
      }
    }

    appendEngineChatMessage(clientId, {
      id: crypto.randomUUID(),
      role: 'assistant',
      content: "On it — I'll work through each stage and check in only when it helps.",
      createdAt: new Date().toISOString(),
    });

    let clarificationsAsked = 0;

    try {
      for (const stage of VIDEO_ENGINE_STAGES) {
        if (stage !== 'research') {
          const pre = getClientSnapshot(storeRef.current, clientId);
          if (pre) {
            const readiness = getStageReadiness(pre, stage);
            if (!readiness.ready) {
              const message = readiness.message || 'Spot needs an earlier stage before it can continue.';
              markStep(clientId, stage, 'error', message);
              appendEngineChatMessage(clientId, {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: `${engineStageLabel(stage)} hit a snag — ${message}`,
                createdAt: new Date().toISOString(),
              });
              break;
            }
          }
        }

        if (stage === 'visuals') {
          const snapshot = getClientSnapshot(storeRef.current, clientId);
          if (!snapshot?.referenceImages.length) {
            const visualMsgId = crypto.randomUUID();
            appendEngineChatMessage(clientId, {
              id: visualMsgId,
              role: 'assistant',
              content: '',
              createdAt: new Date().toISOString(),
              kind: 'visual_reference',
              payload: { resolved: false } satisfies VisualReferencePayload,
            });
            await waitForVisualReference();
            updateClientById(clientId, (client) => ({
              ...client,
              chatMessages: client.chatMessages.map((m) =>
                m.id === visualMsgId && m.kind === 'visual_reference'
                  ? {
                      ...m,
                      payload: { resolved: true } satisfies VisualReferencePayload,
                    }
                  : m,
              ),
            }));
          }
        }

        await executeStage(stage, clientId);

        try {
          await flushWorkspaceStoreToServer(storeRef.current);
        } catch {
          // Offline dev — local storeRef still has the latest outputs.
        }

        const after = getClientSnapshot(storeRef.current, clientId);
        if (after?.pipeline[stage].status === 'error') {
          appendEngineChatMessage(clientId, {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: `${engineStageLabel(stage)} hit a snag — check the panel or try again.`,
            createdAt: new Date().toISOString(),
          });
          break;
        }

        if (!after || !hasStageArtifacts(after, stage)) {
          const artifactMessage = stageArtifactFailureMessage(stage);
          markStep(clientId, stage, 'error', artifactMessage);
          appendEngineChatMessage(clientId, {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: `${engineStageLabel(stage)} hit a snag — ${artifactMessage}`,
            createdAt: new Date().toISOString(),
          });
          break;
        }

        appendEngineChatMessage(clientId, {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: `${engineStageLabel(stage)} stage complete.`,
          createdAt: new Date().toISOString(),
        });

        if (stage === 'ideas' && after?.outputs.ideas?.ideas.length) {
          const checkpointId = crypto.randomUUID();
          appendEngineChatMessage(clientId, {
            id: checkpointId,
            role: 'assistant',
            content: '',
            createdAt: new Date().toISOString(),
            kind: 'engine_checkpoint',
            payload: { type: 'idea_select', resolved: false } satisfies EngineCheckpointPayload,
          });
          if (!after.outputs.ideas.selectedIdeaId && after.outputs.ideas.ideas[0]) {
            handleSelectIdea(after.outputs.ideas.ideas[0].id);
          }
          await waitForIdeaCheckpoint();
          updateClientById(clientId, (client) => ({
            ...client,
            chatMessages: client.chatMessages.map((m) =>
              m.id === checkpointId && m.kind === 'engine_checkpoint'
                ? {
                    ...m,
                    payload: { type: 'idea_select', resolved: true } satisfies EngineCheckpointPayload,
                  }
                : m,
            ),
          }));
        }

        const clarClient = getClientSnapshot(storeRef.current, clientId);
        if (clarClient) {
          const syncedBrief = ensureBriefHasVideoIntent(
            clearStructuredVideoFields(clarClient.brief),
            clarClient.chatMessages,
          );
          const syncedClient = {
            ...clarClient,
            brief: syncedBrief,
          };
          updateClientById(clientId, (client) => ({
            ...client,
            brief: syncedBrief,
          }));
          const question = await maybeGenerateProductionClarification(
            stage,
            syncedClient,
            activeProject.title,
            clarificationsAsked,
          );
          if (question) {
            clarificationsAsked += 1;
            const clarMsgId = crypto.randomUUID();
            appendEngineChatMessage(clientId, {
              id: clarMsgId,
              role: 'assistant',
              content: '',
              createdAt: new Date().toISOString(),
              kind: 'production_clarification',
              payload: { question } satisfies ClarificationPayload,
            });
            const { answer, otherText } = await waitForEngineClarification();
            updateClientById(clientId, (client) => ({
              ...client,
              brief: applyClarificationToBrief(
                clearStructuredVideoFields(client.brief),
                { ...question, answer, otherText },
              ),
              chatMessages: client.chatMessages.map((m) =>
                m.id === clarMsgId && m.kind === 'production_clarification' && m.payload
                  ? {
                      ...m,
                      payload: {
                        question: { ...question, answer, otherText },
                      } satisfies ClarificationPayload,
                    }
                  : m,
              ),
            }));
          }
        }
      }

      const finalSnap = getClientSnapshot(storeRef.current, clientId);
      if (finalSnap?.pipeline.package.status === 'success') {
        appendEngineChatMessage(clientId, {
          id: crypto.randomUUID(),
          role: 'assistant',
          content:
            'Video engine finished — your full package is ready. Open the Package tab on the right, or tell me what to tweak.',
          createdAt: new Date().toISOString(),
        });
      }
    } finally {
      guidedEngineRef.current = false;
      workspaceSyncPausedRef.current = false;
      setIsEngineRunning(false);
      engineGateRef.current = {};
      setActiveStage(null);
      setCompletedStage(null);
    }
  }

  function handleDeleteChat(chatId: string) {
    if (!activeProject) return;
    setStore((current) => {
      const next = updateProjectInStore(current, activeProject.id, (project) => ({
        ...project,
        chats: project.chats.filter((c) => c.id !== chatId),
      }));
      const project = next.projects.find((p) => p.id === activeProject.id);
      const nextView: AppView = project?.chats.length ? next.appView : 'hub';
      if (nextView !== current.appView) {
        setNavDirection(getNavigationDirection(current.appView, nextView));
      }
      return {
        ...next,
        activeChatId: project?.chats[0]?.id ?? '',
        appView: nextView,
      };
    });
  }

  function handleRenameProject(projectId: string, title: string) {
    const normalized = normalizeProjectTitle(title);
    setStore((current) => {
      const project = current.projects.find((p) => p.id === projectId);
      if (!project || project.title === normalized) return current;
      const next = updateProjectInStore(current, projectId, (p) => ({ ...p, title: normalized }));
      storeRef.current = next;
      return next;
    });
  }

  function handleRenameChat(chatId: string, title: string) {
    if (!activeProject) return;
    const normalized = normalizeChatTitle(title);
    setStore((current) => {
      const project = current.projects.find((p) => p.id === activeProject.id);
      const chat = project?.chats.find((c) => c.id === chatId);
      if (!chat || chat.title === normalized) return current;
      const next = updateChatInStore(current, activeProject.id, chatId, (c) => ({
        ...c,
        title: normalized,
      }));
      storeRef.current = next;
      return next;
    });
  }

  function updateActiveProject(updater: (project: SpotProject) => SpotProject) {
    if (!activeProject) return;
    setStore((current) => {
      const nextStore = updateProjectInStore(current, activeProject.id, updater);
      storeRef.current = nextStore;
      return nextStore;
    });
  }

  function updateProjectById(projectId: string, updater: (project: SpotProject) => SpotProject) {
    setStore((current) => {
      const nextStore = updateProjectInStore(current, projectId, updater);
      storeRef.current = nextStore;
      return nextStore;
    });
  }

  async function submitOnboardingChat(data: ChatInputSendData) {
    if (!activeProject || isOnboardingRunning) return;

    const selectedModel = data.model || activeProject.models.assistant;
    const prompt =
      data.message.trim() ||
      (data.files.length > 0 && data.files.every((f) => f.file.type.startsWith('image/'))
        ? 'I uploaded brand images for analysis.'
        : '');
    if (!prompt && !data.files.length) return;

    const onlyImages = data.files.length > 0 && data.files.every((file) => file.file.type.startsWith('image/'));
    const websiteUrl = extractWebsiteUrl(prompt);
    const hasOnboardingImages = onlyImages && data.files.length > 0;

    const userMessage: AssistantMessage = {
      id: crypto.randomUUID(),
      role: 'user',
      content: prompt,
      createdAt: new Date().toISOString(),
    };
    if (activeProject.onboardingStatus === 'complete') {
      const note = prompt.trim();
      const assistantMessage: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: note
          ? 'Saved to your brand notes — Spot will use this in every video chat.'
          : 'Got it.',
        createdAt: new Date().toISOString(),
      };
      updateActiveProject((project) => ({
        ...project,
        brandNotes: note
          ? [{ id: crypto.randomUUID(), content: note, createdAt: new Date().toISOString() }, ...(project.brandNotes ?? [])]
          : project.brandNotes ?? [],
        onboardingMessages: [...project.onboardingMessages, userMessage, assistantMessage],
      }));
      return;
    }

    updateActiveProject((project) => ({
      ...project,
      onboardingMessages: [...project.onboardingMessages, userMessage],
    }));

    if (activeProject.onboardingStatus === 'not_started' && (hasOnboardingImages || websiteUrl)) {
      const onboardingImages: ReferenceImage[] = hasOnboardingImages
        ? await Promise.all(
            data.files
              .filter((f) => f.file.type.startsWith('image/') && f.preview)
              .map(async (f) => ({
                id: crypto.randomUUID(),
                name: f.file.name,
                dataUrl: await compressDataUrl(f.preview!),
                createdAt: new Date().toISOString(),
              })),
          )
        : [];
      const extraSources: Partial<OnboardingSource> = {};
      if (onboardingImages.length) extraSources.media = onboardingImages;
      if (websiteUrl) extraSources.websiteUrl = websiteUrl;
      void triggerOnboarding(activeProject.id, extraSources);
    }
  }

  async function submitChat(data: ChatInputSendData) {
    if (!studioClient || !activeChat || !activeProject || isRunning || isAssistantTyping) return;

    const activeClient = studioClient;
    const selectedModel = data.model || activeClient.models.assistant;
    let clientSnapshot = getClientSnapshot(storeRef.current, activeChat.id) ?? activeClient;

    try {
      if (data.files.length) {
        const processed = await processAttachedFiles(clientSnapshot, data.files);
        setBriefFiles((current) => ({
          ...current,
          [clientSnapshot.id]: processed.savedFile,
        }));
        updateActiveClient((client) => ({
          ...client,
          title: bestClientTitle(client.title, processed.brief.clientName),
          brief: processed.brief,
          referenceImages: processed.referenceImages,
          models: {
            ...client.models,
            assistant: selectedModel,
          },
          workspaceError: null,
        }));
        clientSnapshot = {
          ...clientSnapshot,
          title: bestClientTitle(clientSnapshot.title, processed.brief.clientName),
          brief: processed.brief,
          referenceImages: processed.referenceImages,
          models: {
            ...clientSnapshot.models,
            assistant: selectedModel,
          },
        };
      } else {
        updateActiveClient((client) => ({
          ...client,
          models: {
            ...client.models,
            assistant: selectedModel,
          },
          workspaceError: null,
        }));
        clientSnapshot = {
          ...clientSnapshot,
          models: {
            ...clientSnapshot.models,
            assistant: selectedModel,
          },
        };
      }

      const onlyImages = data.files.length > 0 && data.files.every((file) => file.file.type.startsWith('image/'));
      const shouldAutoRunFullPipeline = data.files.some((file) => !file.file.type.startsWith('image/'));
      const fallbackMessage = data.files.length
        ? onlyImages
          ? 'I uploaded brand images for analysis.'
          : `I've uploaded ${data.files.length} brief file${data.files.length > 1 ? 's' : ''}. Run the full pipeline and tell me what you're doing.`
        : '';
      const prompt = data.message.trim() || fallbackMessage;
      if (!prompt) {
        return;
      }

      // ── Onboarding intercept ──────────────────────────────────────────────
      const currentOnboardingStatus = clientSnapshot.onboardingStatus;
      const websiteUrl = extractWebsiteUrl(prompt);
      const hasOnboardingImages = onlyImages && data.files.length > 0;

      // ── Soft gate — pipeline trigger before onboarding complete ──────────
      const isPipelineTrigger = /run.*(full|pipeline)|give.*ideas?|research.*trends?|write.*script/i.test(prompt);
      if (isPipelineTrigger && currentOnboardingStatus !== 'complete') {
        const userMessage: AssistantMessage = {
          id: crypto.randomUUID(),
          role: 'user',
          content: prompt,
          createdAt: new Date().toISOString(),
        };
        const gateReply: AssistantMessage = {
          id: crypto.randomUUID(),
          role: 'assistant',
          content: "Let me finish learning your brand first — it'll make everything I produce much sharper. Almost there!",
          createdAt: new Date().toISOString(),
        };
        updateActiveClient((client) => ({
          ...client,
          chatMessages: [...client.chatMessages, userMessage, gateReply],
        }));
        return;
      }
      // ─────────────────────────────────────────────────────────────────────

      const userMessage: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'user',
        content: prompt,
        createdAt: new Date().toISOString(),
      };

      const nextHistory = [...clientSnapshot.chatMessages, userMessage];
      updateActiveClient((client) => ({
        ...client,
        chatMessages: nextHistory,
      }));

      setIsAssistantTyping(true);
      const reply = await runSpotAssistant({
        message: prompt,
        history: nextHistory,
        brief: clientSnapshot.brief,
        brandProfile: clientSnapshot.brandProfile,
        brandNotes: clientSnapshot.brandNotes,
        projectTitle: activeProject?.title,
        strategy: clientSnapshot.outputs.strategy,
        outputs: clientSnapshot.outputs,
        pipeline: clientSnapshot.pipeline,
        model: selectedModel,
      });

      const assistantMessage: AssistantMessage = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: reply.text,
        createdAt: new Date().toISOString(),
      };

      updateActiveClient((client) => ({
        ...client,
        chatMessages: [...client.chatMessages, assistantMessage],
      }));
      setIsAssistantTyping(false);

      if (reply.toolCall) {
        await executeAssistantTool(reply.toolCall.name, activeChat.id);
      } else if (shouldAutoRunFullPipeline) {
        await executeAssistantTool('run_full_pipeline', activeChat.id);
      } else if (reply.action) {
        const stage = actionToStage(reply.action);
        if (stage) await executeStage(stage, activeChat.id);
      }
    } catch (error) {
      const message = getErrorMessage(error);
      setIsAssistantTyping(false);
      updateActiveClient((client) => ({
        ...client,
        workspaceError: message,
        chatMessages: [
          ...client.chatMessages,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: message,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    }
  }

  async function triggerOnboarding(projectId: string, extraSources?: Partial<OnboardingSource>) {
    if (isOnboardingRunning) return;

    const health = spotHealth ?? (await fetchSpotHealth());
    if (!spotHealth) setSpotHealth(health);
    const setupIssue = describeApiSetupIssue(health);
    if (setupIssue) {
      updateProjectById(projectId, (project) => ({
        ...project,
        onboardingStatus: 'not_started',
        onboardingMessages: [
          ...project.onboardingMessages,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: setupIssue,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
      return;
    }

    const existing = storeRef.current.projects.find((p) => p.id === projectId);
    if (existing?.brandProfile && existing.onboardingStatus === 'complete') {
      return;
    }

    setIsOnboardingRunning(true);
    onboardingThinkingTextRef.current = '';

    const thinkingId = crypto.randomUUID();
    onboardingThinkingIdRef.current = thinkingId;

    const thinkingMsg: AssistantMessage = {
      id: thinkingId,
      role: 'assistant',
      content: '',
      createdAt: new Date().toISOString(),
      kind: 'thinking',
      payload: { steps: [], done: false } satisfies ThinkingPayload,
    };

    const currentProject = storeRef.current.projects.find((p) => p.id === projectId);
    if (!currentProject) {
      setIsOnboardingRunning(false);
      return;
    }

    const mergedSources: OnboardingSource = extraSources
      ? { ...currentProject.onboardingSources, ...extraSources }
      : currentProject.onboardingSources;

    updateProjectById(projectId, (project) => ({
      ...project,
      onboardingStatus: 'collecting',
      onboardingSources: mergedSources,
      onboardingMessages: [...project.onboardingMessages, thinkingMsg],
    }));

    const virtualStore: WorkspaceStore = {
      ...storeRef.current,
      projects: storeRef.current.projects.map((p) =>
        p.id === projectId ? { ...p, onboardingSources: mergedSources } : p,
      ),
    };

    try {
      await startBrandOnboarding({
        projectId,
        store: virtualStore,
        onThinkingChunk: (chunk) => {
          onboardingThinkingTextRef.current += chunk;
          const steps = onboardingThinkingTextRef.current
            .split('\n')
            .map((s) => s.trim())
            .filter(Boolean);
          updateProjectById(projectId, (project) => ({
            ...project,
            onboardingMessages: project.onboardingMessages.map((msg) =>
              msg.id === thinkingId
                ? { ...msg, payload: { steps, done: false } satisfies ThinkingPayload }
                : msg,
            ),
          }));
        },
        onStatusChange: (status) => {
          updateProjectById(projectId, (project) => ({ ...project, onboardingStatus: status }));
        },
        onClarificationReady: (q: ClarificationQuestion) => {
          const clarMsg: AssistantMessage = {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: '',
            createdAt: new Date().toISOString(),
            kind: 'clarification',
            payload: { question: q } satisfies ClarificationPayload,
          };
          updateProjectById(projectId, (project) => ({
            ...project,
            pendingClarifications: [...project.pendingClarifications, q],
            onboardingMessages: [...project.onboardingMessages, clarMsg],
          }));
        },
        onComplete: (profile: BrandProfile, clarifications: ClarificationQuestion[], crawledText: string) => {
          const needsClarification = clarifications.some((question) => !question.answer?.trim());
          const nextStatus = needsClarification ? 'clarifying' : 'complete';

          updateProjectById(projectId, (project) => {
            const hasReview = project.onboardingMessages.some((msg) => msg.kind === 'brand_review');
            let onboardingMessages = project.onboardingMessages.map((msg) =>
              msg.id === thinkingId
                ? { ...msg, payload: { ...(msg.payload as ThinkingPayload), done: true } satisfies ThinkingPayload }
                : msg,
            );

            if (nextStatus === 'complete' && !hasReview) {
              const reviewMsg: AssistantMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: '',
                createdAt: new Date().toISOString(),
                kind: 'brand_review',
                payload: { profile } satisfies BrandReviewPayload,
              };
              onboardingMessages = [...onboardingMessages, reviewMsg];
            }

            return syncProjectChatsWithBrandProfile({
              ...project,
              brandProfile: profile,
              onboardingStatus: nextStatus,
              pendingClarifications: clarifications,
              onboardingSources: {
                ...project.onboardingSources,
                crawledText: crawledText || project.onboardingSources.crawledText,
              },
              onboardingMessages,
            });
          });
        },
      });
    } catch (error) {
      updateProjectById(projectId, (project) => ({
        ...project,
        onboardingStatus: 'not_started',
        onboardingMessages: [
          ...project.onboardingMessages,
          {
            id: crypto.randomUUID(),
            role: 'assistant',
            content: `I hit an issue while analysing the brand: ${getErrorMessage(error)}. Please try again.`,
            createdAt: new Date().toISOString(),
          },
        ],
      }));
    } finally {
      setIsOnboardingRunning(false);
    }
  }

  async function generateArtifactEditProposal(instruction: string) {
    if (!editableArtifact) return;

    setIsGeneratingEditProposal(true);
    try {
      const proposal = await generateEditProposal({
        artifact: editableArtifact,
        instruction,
        brief: activeClient.brief,
        outputs: activeClient.outputs,
        model: editableArtifact === 'visuals' ? activeClient.models.thumbnail : activeClient.models.script,
        referenceImages: activeClient.referenceImages,
      });
      setActiveEditProposal(proposal);
    } catch (error) {
      updateActiveClient((client) => ({
        ...client,
        workspaceError: getErrorMessage(error),
      }));
    } finally {
      setIsGeneratingEditProposal(false);
    }
  }

  function applyCurrentProposal() {
    if (!activeEditProposal) return;
    updateActiveClient((client) => applyEditProposalToClient(client, activeEditProposal));
    setActiveEditProposal(null);
  }

  function saveCurrentVariation() {
    if (!activeEditProposal) return;
    updateActiveClient((client) => ({
      ...client,
      savedVariations: [activeEditProposal, ...client.savedVariations].slice(0, 12),
    }));
    setActiveEditProposal(null);
  }

  function useSavedVariation(variation: EditProposal) {
    updateActiveClient((client) => applyEditProposalToClient(client, variation));
  }

  function deleteSavedVariation(variationId: string) {
    updateActiveClient((client) => ({
      ...client,
      savedVariations: client.savedVariations.filter((variation) => variation.id !== variationId),
    }));
  }

  async function handleDownloadPackage() {
    if (!activeClient.outputs.package) return;

    try {
      const { downloadClientPackage } = await import('./lib/report');
      downloadClientPackage(activeClient, activeProject?.title);
    } catch (error) {
      updateActiveClient((client) => ({
        ...client,
        workspaceError: getErrorMessage(error),
      }));
    }
  }

  async function executeAssistantTool(
    toolName: 'run_research' | 'run_ideas' | 'run_script' | 'run_visuals' | 'run_package' | 'run_full_pipeline',
    clientId: string,
  ) {
    if (toolName === 'run_full_pipeline') {
      await runGuidedVideoEngine(clientId);
      return;
    }

    const stageMap = {
      run_research: 'research',
      run_ideas: 'ideas',
      run_script: 'scripts',
      run_visuals: 'visuals',
      run_package: 'package',
    } as const;

    await executeStage(stageMap[toolName], clientId);
  }

  async function executeStage(stage: StepId, clientId: string) {
    const initialClient = getClientSnapshot(storeRef.current, clientId);
    if (!initialClient) return;

    const pauseSyncForStage = !guidedEngineRef.current;
    if (pauseSyncForStage) {
      workspaceSyncPausedRef.current = true;
    }

    setIsRunning(true);
    setActiveStage(stage);
    setCompletedStage(null);
    if (!guidedEngineRef.current) {
      setActiveTabPanel(stage);
    }
    markStep(clientId, stage, 'running');

    try {
      if (stage === 'research') {
        let researchBrief = ensureBriefHasVideoIntent(
          clearStructuredVideoFields(
            sanitizeProjectBrief(
              injectApprovedMemory(initialClient.brief, initialClient.approvedOutputs),
            ),
          ),
          initialClient.chatMessages,
        );

        const briefText = await compileBriefText(
          researchBrief,
          briefFilesRef.current[clientId] ?? null,
          initialClient.brandProfile,
          activeProject?.title,
          initialClient.brandNotes,
        );
        const sourceDigest = buildSourceDigest(researchBrief, briefFilesRef.current[clientId] ?? null);

        updateClientById(clientId, (client) => ({
          ...client,
          brief: {
            ...researchBrief,
            briefSnapshot: briefText,
          },
          sourceDigest,
          outputs: prepareOutputsForRun(client.outputs, 'research'),
          pipeline: {
            ...preparePipelineForRun(client.pipeline, 'research'),
            research: {
              ...client.pipeline.research,
              status: 'running',
              error: undefined,
              startedAt: new Date().toISOString(),
            },
          },
          workspaceError: null,
        }));

        const result = await runResearchStage({
          brief: researchBrief,
          briefText,
          extractModel: initialClient.models.extract,
          researchModel: initialClient.models.research,
        });

        updateClientById(clientId, (client) => ({
          ...client,
          title: bestClientTitle(client.title, result.extract.clientName),
          brief: mergeBriefWithExtract(
            {
              ...client.brief,
              briefSnapshot: briefText,
            },
            result.extract,
          ),
          outputs: {
            ...client.outputs,
            extract: result.extract,
            strategy: result.strategy,
            research: result.research,
            thinkingChain: result.thinkingChain,
          },
          activeTab: 'strategy',
        }));
      }

      if (stage === 'ideas') {
        const client = requireStageReady(clientId, 'ideas');
        updateClientById(clientId, (current) => ({
          ...current,
          workspaceError: null,
          pipeline: {
            ...current.pipeline,
            ideas: {
              ...current.pipeline.ideas,
              status: 'running',
              error: undefined,
              startedAt: new Date().toISOString(),
            },
          },
        }));
        const ideas = await runIdeasStage({
          brief: sanitizeProjectBrief(injectApprovedMemory(client.brief, client.approvedOutputs)),
          extract: client.outputs.extract!,
          strategy: client.outputs.strategy!,
          research: client.outputs.research!,
          thinkingChain: client.outputs.thinkingChain,
          model: client.models.script,
        });
        updateClientById(clientId, (current) => ({
          ...current,
          outputs: {
            ...current.outputs,
            ideas,
          },
          activeTab: 'ideas',
        }));
      }

      if (stage === 'scripts') {
        const client = requireStageReady(clientId, 'scripts');
        updateClientById(clientId, (current) => ({
          ...current,
          workspaceError: null,
          outputs: {
            ...prepareOutputsForRun(current.outputs, 'scripts'),
          },
          pipeline: {
            ...current.pipeline,
            scripts: {
              ...current.pipeline.scripts,
              status: 'running',
              error: undefined,
              startedAt: new Date().toISOString(),
            },
          },
        }));
        const script = await runScriptsStage({
          brief: injectApprovedMemory(client.brief, client.approvedOutputs),
          extract: client.outputs.extract!,
          strategy: client.outputs.strategy!,
          research: client.outputs.research!,
          ideas: client.outputs.ideas!,
          thinkingChain: client.outputs.thinkingChain,
          model: client.models.script,
          onScriptPartProgress: (series) => {
            updateClientById(clientId, (current) => ({
              ...current,
              activeTab: 'scripts',
              outputs: {
                ...current.outputs,
                scriptSeries: series,
                ...(series.combinedScript ? { script: series.combinedScript } : {}),
              },
            }));
          },
        });
        updateClientById(clientId, (current) => ({
          ...current,
          outputs: {
            ...current.outputs,
            script: script.script,
            scriptSeries: script.scriptSeries,
            thinkingChain: script.thinkingChain,
          },
          activeTab: 'scripts',
        }));
      }

      if (stage === 'visuals') {
        const client = requireStageReady(clientId, 'visuals');
        updateClientById(clientId, (current) => ({
          ...current,
          workspaceError: null,
          pipeline: {
            ...current.pipeline,
            visuals: {
              ...current.pipeline.visuals,
              status: 'running',
              error: undefined,
              startedAt: new Date().toISOString(),
            },
          },
        }));
        const visualFeedback = client.visualMessages
          .filter((message) => message.role === 'user')
          .map((message) => message.content);
        const visuals = await runVisualsStage({
          brief: injectApprovedMemory(client.brief, client.approvedOutputs),
          strategy: client.outputs.strategy!,
          script: client.outputs.script!,
          thinkingChain: client.outputs.thinkingChain,
          model: client.models.thumbnail,
          visualFeedback,
          referenceImages: client.referenceImages,
        });
        updateClientById(clientId, (current) => ({
          ...current,
          outputs: {
            ...current.outputs,
            visuals,
          },
          activeTab: 'visuals',
        }));
      }

      if (stage === 'package') {
        const client = requireStageReady(clientId, 'package');
        const packageOutput = await runApprovalPackage(
          injectApprovedMemory(client.brief, client.approvedOutputs),
          client.outputs,
          client.models.script,
        );
        updateClientById(clientId, (current) => ({
          ...current,
          outputs: {
            ...current.outputs,
            package: packageOutput,
          },
          activeTab: 'package',
        }));
      }

      const finishedClient = getClientSnapshot(storeRef.current, clientId);
      if (!finishedClient || !hasStageArtifacts(finishedClient, stage)) {
        throw new FriendlyPipelineError(stageArtifactFailureMessage(stage));
      }

      try {
        await flushWorkspaceStoreToServer(storeRef.current);
      } catch {
        // Continue — guided engine will retry flush before advancing.
      }

      markStep(clientId, stage, 'success');
      emitStageCompleteForChat(clientId, stage);
      if (guidedEngineRef.current) {
        setActiveStage(null);
        setCompletedStage(null);
      } else {
        setCompletedStage(stage);
        setIsPanelOpen(true);
        setActiveTabPanel(stage);
      }
      updateClientById(clientId, (client) => ({
        ...client,
        activeTab: stage,
        ...(guidedEngineRef.current
          ? {}
          : {
              chatMessages: [
                ...client.chatMessages,
                {
                  id: crypto.randomUUID(),
                  role: 'assistant',
                  content: `${stageLabel(stage)} is ready. Open the ${stageLabel(stage)} tab on the right to review it.`,
                  createdAt: new Date().toISOString(),
                },
              ],
            }),
      }));
    } catch (error) {
      const message = getErrorMessage(error);
      markStep(clientId, stage, 'error', message);
      updateClientById(clientId, (client) => ({
        ...client,
        workspaceError: message,
        ...(guidedEngineRef.current
          ? {}
          : {
              chatMessages: [
                ...client.chatMessages,
                {
                  id: crypto.randomUUID(),
                  role: 'assistant',
                  content: message,
                  createdAt: new Date().toISOString(),
                },
              ],
            }),
      }));
    } finally {
      if (pauseSyncForStage) {
        workspaceSyncPausedRef.current = false;
      }
      setActiveStage(null);
      setIsRunning(false);
    }
  }

  function updateOpenClawConnection(connection: OpenClawConnection) {
    setStore((current) => {
      const next = { ...current, openClawConnection: connection };
      storeRef.current = next;
      return next;
    });
  }

  async function openOpenClawSettings() {
    try {
      const serverStore = await loadWorkspaceStoreFromServer();
      setStore(serverStore);
      storeRef.current = serverStore;
    } catch {
      // Keep local workspace if server read fails (offline dev).
    }
    setOpenClawSettingsOpen(true);
  }

  function emitStageCompleteForChat(chatId: string, stage: StepId) {
    const snap = storeRef.current;
    const project = snap.projects.find((p) => p.id === snap.activeProjectId);
    const chat = project?.chats.find((c) => c.id === chatId);
    if (!project || !chat) return;
    void emitOpenClawEvent('stage_complete', {
      project,
      chatId,
      chatTitle: chat.title,
      stage,
    });
  }

  function updateActiveClient(updater: (client: ClientWorkspace) => ClientWorkspace) {
    if (!activeProject || !activeChat) return;
    setStore((current) => {
      const nextStore = updateStudioInStore(current, activeProject.id, activeChat.id, updater);
      storeRef.current = nextStore;
      return nextStore;
    });
  }

  function updateClientById(chatId: string, updater: (client: ClientWorkspace) => ClientWorkspace) {
    const projectId = storeRef.current.activeProjectId;
    if (!projectId) return;
    setStore((current) => {
      const nextStore = updateStudioInStore(current, projectId, chatId, updater);
      storeRef.current = nextStore;
      return nextStore;
    });
  }

  function markStep(chatId: string, step: StepId, status: StepStatus, error?: string) {
    updateClientById(chatId, (client) => ({
      ...client,
      pipeline: {
        ...client.pipeline,
        [step]: {
          ...client.pipeline[step],
          status,
          error,
          startedAt: status === 'running' ? new Date().toISOString() : client.pipeline[step].startedAt,
          completedAt: status !== 'running' ? new Date().toISOString() : client.pipeline[step].completedAt,
        },
      },
    }));
  }

  useOpenClawWorkspaceSync(store, setStore, storeRef, workspaceSyncPausedRef);
  useOpenClawExecutor(store, setStore, storeRef, executeStage);

  function requireStageReady(chatId: string, stage: StepId) {
    const projectId = storeRef.current.activeProjectId;
    const client = projectId ? getStudioSnapshot(storeRef.current, projectId, chatId) : null;
    if (!client) {
      throw new FriendlyPipelineError('Spot lost the active chat context.');
    }

    const readiness = getStageReadiness(client, stage);
    if (!readiness.ready) {
      throw new FriendlyPipelineError(readiness.message || 'Spot needs an earlier stage before it can continue.');
    }

    return client;
  }


  useEffect(() => {
    if (!activeProject) return;

    if (activeProject.onboardingStatus === 'complete' && store.appView === 'onboarding') {
      setAppView('hub');
      return;
    }

    if (store.appView === 'hub' && activeProject.onboardingStatus !== 'complete') {
      setStore((current) => {
        setNavDirection(getNavigationDirection(current.appView, 'onboarding'));
        return { ...current, appView: 'onboarding' };
      });
    }
  }, [store.appView, activeProject?.id, activeProject?.onboardingStatus]);

  useEffect(() => {
    if (store.appView === 'studio' && activeProject && !activeChat) {
      setStore((current) => {
        setNavDirection(getNavigationDirection(current.appView, 'hub'));
        return { ...current, appView: 'hub', activeChatId: '' };
      });
    }
  }, [store.appView, activeProject?.id, activeChat?.id]);

  if (!isWorkspaceReady) {
    return (
      <div className="flex h-screen items-center justify-center bg-bg-000 text-sm text-text-300" role="status">
        Loading Spot…
      </div>
    );
  }

  const menuTransitionKey = appViewTransitionKey(store.appView, store.activeProjectId);

  function wrapMenuPage(content: ReactNode, tone: 'dark' | 'warm' = 'dark') {
    return (
      <ProjectsMenuShell variant="page" tone={tone}>
        <ViewTransition
          viewKey={menuTransitionKey}
          direction={navDirection}
          className="flex min-h-screen min-h-[100dvh] w-full flex-1 flex-col"
        >
          {content}
        </ViewTransition>
      </ProjectsMenuShell>
    );
  }

  if (store.appView === 'board') {
    return wrapMenuPage(
      <>
        <ProjectBoard
          projects={store.projects}
          onOpenOpenClawSettings={() => void openOpenClawSettings()}
          onCreateProject={handleCreateProject}
          onOpenProject={handleOpenProject}
          onRenameProject={handleRenameProject}
          onDeleteProject={handleDeleteProject}
        />
        {openClawSettingsOpen ? (
          <div
            className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/70 p-4 py-8 backdrop-blur-md sm:items-center"
            role="presentation"
            onClick={() => setOpenClawSettingsOpen(false)}
          >
            <div
              className="w-[min(1280px,calc(100vw-2rem))] shrink-0"
              role="dialog"
              aria-modal="true"
              aria-label="OpenClaw settings"
              onClick={(e) => e.stopPropagation()}
            >
              <OpenClawSettingsCard
                connection={store.openClawConnection}
                activity={store.openClawActivity}
                onChange={updateOpenClawConnection}
                onClose={() => setOpenClawSettingsOpen(false)}
              />
            </div>
          </div>
        ) : null}
      </>,
    );
  }

  if (
    activeProject &&
    activeProject.onboardingStatus !== 'complete' &&
    (store.appView === 'hub' || store.appView === 'onboarding')
  ) {
    return wrapMenuPage(
      <OnboardingShell
        project={activeProject}
        chatBottomRef={chatBottomRef}
        chatInputRef={chatInputRef}
        isOnboardingRunning={isOnboardingRunning}
        spotHealth={spotHealth}
        onBack={goToAllProjects}
        mode="setup"
        onSend={submitOnboardingChat}
        onComplete={() => setAppView('hub')}
        updateProject={updateActiveProject}
        storeRef={storeRef}
      />,
      'warm',
    );
  }

  if (store.appView === 'hub' && activeProject && activeProject.onboardingStatus === 'complete') {
    return wrapMenuPage(
      <ProjectHub
        project={activeProject}
        onBackToBoard={goToAllProjects}
        onTitleChange={(title) => handleRenameProject(activeProject.id, title)}
        onChatTitleChange={handleRenameChat}
        onOpenBrand={handleOpenBrand}
        onOpenChat={handleOpenChat}
        onCreateChat={handleCreateChat}
        onDeleteChat={handleDeleteChat}
      />,
    );
  }

  if (store.appView === 'brand' && activeProject) {
    return wrapMenuPage(
      <OnboardingShell
        project={activeProject}
        chatBottomRef={chatBottomRef}
        chatInputRef={chatInputRef}
        isOnboardingRunning={isOnboardingRunning}
        spotHealth={spotHealth}
        backLabel={viewReturnBackLabel(auxiliaryReturnTarget)}
        mode="brand"
        onBack={restoreAuxiliaryReturn}
        onSend={submitOnboardingChat}
        onComplete={restoreAuxiliaryReturn}
        updateProject={updateActiveProject}
        storeRef={storeRef}
      />,
      'warm',
    );
  }

  if (store.appView !== 'studio') {
    return wrapMenuPage(
      <ProjectBoard
        projects={store.projects}
        onCreateProject={handleCreateProject}
        onOpenProject={handleOpenProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
      />,
    );
  }

  if (!studioClient || !activeProject || !activeChat) {
    return wrapMenuPage(
      <ProjectBoard
        projects={store.projects}
        onCreateProject={handleCreateProject}
        onOpenProject={handleOpenProject}
        onRenameProject={handleRenameProject}
        onDeleteProject={handleDeleteProject}
      />,
    );
  }

  const activeClient = studioClient;
  const greeting = getTimeGreeting();
  const panelLiveStage =
    isEngineRunning || isRunning
      ? activeStage ?? stripFocusStage
      : null;

  const openEnginePanel = (stage: StepId) => {
    setActiveTabPanel(stage);
    setIsPanelOpen(true);
    updateActiveClient((client) => ({ ...client, activeTab: stage }));
  };

  return (
    <ProjectsMenuShell variant="studio">
      <ViewTransition
        viewKey={menuTransitionKey}
        direction={navDirection}
        className="flex h-screen min-h-[100dvh] w-full min-h-0"
      >
        <StudioSidebar
          project={activeProject}
          activeChatId={activeChat.id}
          collapsed={isLeftRailCollapsed}
          onToggleCollapsed={() => setIsLeftRailCollapsed((value) => !value)}
          onBackToBoard={goToAllProjects}
          onBackToHub={() => setAppView('hub', { activeChatId: '' })}
          onOpenBrand={handleOpenBrand}
          onCreateChat={handleCreateChat}
          onOpenChat={handleOpenChat}
          onRenameChat={handleRenameChat}
          onRenameProject={handleRenameProject}
          onDeleteChat={handleDeleteChat}
        />

        <StudioChatTransition chatKey={activeChat.id}>
          <main className="spot-studio-main flex h-screen min-w-0 flex-1 flex-col overflow-hidden">
        <div className="flex min-h-0 flex-1 flex-col px-5">
          <div className="flex shrink-0 items-center gap-3 border-b border-bg-300/60 py-3">
            <EditableTitleInput
              value={activeChat.title}
              onCommit={(title) => handleRenameChat(activeChat.id, title)}
              fallbackTitle={DEFAULT_CHAT_TITLE}
              aria-label="Video chat title"
              inputClassName="h-auto min-w-0 flex-1 border-0 bg-transparent p-0 font-serif text-xl text-text-100 shadow-none focus-visible:ring-1 focus-visible:ring-accent/40"
            />
            <span className="hidden shrink-0 text-xs text-text-400 sm:inline">
              Press Enter to save
            </span>
          </div>
          <div className="spot-studio-chat-column flex min-h-0 flex-1 flex-col">
          <div className="spot-studio-chat-scroll min-h-0 flex-1">
          <ScrollArea
            viewportRef={bindScrollViewport}
            onViewportScroll={handleChatScroll}
            className="h-full min-h-0"
          >
            <div className="spot-studio-chat-feed mx-auto flex w-full max-w-4xl flex-col gap-5 pt-5">
              {emptyState ? (
                <EmptyChatState
                  greeting={greeting}
                  onUploadClick={() => chatInputRef.current?.triggerFileUpload()}
                  onQuickAction={(message) => {
                    chatInputRef.current?.focusInput(message);
                  }}
                />
              ) : (
                <>
                  {chatFeedSegments.map((segment) => {
                    if (segment.kind === 'stage_complete_batch') {
                      return <EngineActivityBatch key={segment.id} labels={segment.labels} />;
                    }
                    if (segment.kind === 'collapsed_engine') {
                      return <EngineCollapsedRow key={segment.message.id} message={segment.message} />;
                    }
                    const message = segment.message;
                    if (message.kind === 'thinking' && message.payload) {
                      return (
                        <BrandThinkingCard
                          key={message.id}
                          payload={message.payload as ThinkingPayload}
                          brandProfile={activeProject.brandProfile}
                        />
                      );
                    }
                    if (message.kind === 'clarification' && message.payload) {
                      const clarPayload = message.payload as ClarificationPayload;
                      // Reflect answered state from persisted pendingClarifications
                      const answered = activeClient.pendingClarifications.find(
                        (q) => q.id === clarPayload.question.id,
                      );
                      return (
                        <BrandClarificationCard
                          key={message.id}
                          question={answered ?? clarPayload.question}
                          onAnswer={async (answer, otherText) => {
                            // Write answer into pendingClarifications
                            updateActiveClient((client) => ({
                              ...client,
                              pendingClarifications: client.pendingClarifications.map((q) =>
                                q.id === clarPayload.question.id ? { ...q, answer, otherText } : q,
                              ),
                            }));
                            // Get next question
                            const updatedStore: WorkspaceStore = {
                              ...storeRef.current,
                              projects: storeRef.current.projects.map((p) =>
                                p.id === activeProject.id
                                  ? {
                                      ...p,
                                      pendingClarifications: p.pendingClarifications.map((q) =>
                                        q.id === clarPayload.question.id ? { ...q, answer, otherText } : q,
                                      ),
                                    }
                                  : p,
                              ),
                            };
                            const next = await submitClarificationAnswer({
                              projectId: activeProject.id,
                              store: updatedStore,
                              questionId: clarPayload.question.id,
                              answer,
                              otherText,
                            });
                            if (next) {
                              // Inject the next clarification card into chat
                              const nextClarMsg: AssistantMessage = {
                                id: crypto.randomUUID(),
                                role: 'assistant',
                                content: '',
                                createdAt: new Date().toISOString(),
                                kind: 'clarification',
                                payload: { question: next } satisfies ClarificationPayload,
                              };
                              updateActiveClient((c) => ({
                                ...c,
                                chatMessages: [...c.chatMessages, nextClarMsg],
                              }));
                            } else {
                              // All clarifications done — finalize
                              const projectSnapshot = storeRef.current.projects.find(
                                (p) => p.id === activeProject.id,
                              );
                              if (projectSnapshot?.brandProfile) {
                                const { updatedProfile } = finalizeBrandOnboarding(
                                  projectSnapshot.brandProfile,
                                  updatedStore.projects.find((p) => p.id === activeProject.id)
                                    ?.pendingClarifications ?? [],
                                  activeClient.brief,
                                  activeProject.title,
                                );
                                const reviewMsg: AssistantMessage = {
                                  id: crypto.randomUUID(),
                                  role: 'assistant',
                                  content: '',
                                  createdAt: new Date().toISOString(),
                                  kind: 'brand_review',
                                  payload: { profile: updatedProfile } satisfies BrandReviewPayload,
                                };
                                updateActiveProject((p) =>
                                  syncProjectChatsWithBrandProfile({
                                    ...p,
                                    brandProfile: updatedProfile,
                                    onboardingStatus: 'complete',
                                  }),
                                );
                                updateActiveClient((c) => ({
                                  ...c,
                                  chatMessages: [...c.chatMessages, reviewMsg],
                                }));
                              }
                            }
                          }}
                        />
                      );
                    }
                    if (message.kind === 'engine_welcome') {
                      return (
                        <VideoEngineWelcomeCard
                          key={message.id}
                          content={message.content}
                          disabled={isEngineRunning || isRunning}
                          onStart={(intent) => {
                            if (activeChat) void runGuidedVideoEngine(activeChat.id, intent);
                          }}
                        />
                      );
                    }
                    if (message.kind === 'video_brief' && message.payload) {
                      const briefPayload = message.payload as VideoBriefPayload;
                      const liveBrief = activeClient.brief.videoBrief
                        ? activeClient.brief
                        : briefPayload.brief;
                      return (
                        <VideoBriefCard
                          key={message.id}
                          brief={liveBrief}
                          disabled={isEngineRunning || isRunning}
                          onUpdate={(nextBrief) => {
                            updateActiveClient((client) => ({
                              ...client,
                              brief: nextBrief,
                              chatMessages: client.chatMessages.map((m) =>
                                m.id === message.id && m.kind === 'video_brief'
                                  ? {
                                      ...m,
                                      payload: { brief: nextBrief } satisfies VideoBriefPayload,
                                    }
                                  : m,
                              ),
                            }));
                          }}
                        />
                      );
                    }
                    if (message.kind === 'engine_timeline' && message.payload) {
                      if (isEngineRunning) return null;
                      return (
                        <VideoEngineTimelineCard
                          key={message.id}
                          payload={message.payload as EngineTimelinePayload}
                          variant="feed"
                        />
                      );
                    }
                    if (message.kind === 'production_clarification' && message.payload) {
                      const clarPayload = message.payload as ClarificationPayload;
                      const normalizedPayload: ClarificationPayload = {
                        question: {
                          ...clarPayload.question,
                          question: alignTextToUserBrief(
                            clarPayload.question.question,
                            activeClient.brief.videoBrief,
                          ),
                          options: clarPayload.question.options.map((o) =>
                            alignTextToUserBrief(o, activeClient.brief.videoBrief),
                          ),
                        },
                      };
                      return (
                        <ProductionClarificationCard
                          key={message.id}
                          payload={normalizedPayload}
                          onAnswer={(answer, otherText) => {
                            updateActiveClient((client) => ({
                              ...client,
                              chatMessages: client.chatMessages.map((m) =>
                                m.id === message.id &&
                                m.kind === 'production_clarification' &&
                                m.payload
                                  ? {
                                      ...m,
                                      payload: {
                                        question: {
                                          ...(m.payload as ClarificationPayload).question,
                                          answer,
                                          otherText,
                                        },
                                      } satisfies ClarificationPayload,
                                    }
                                  : m,
                              ),
                            }));
                            engineGateRef.current.resolveClarification?.({ answer, otherText });
                          }}
                        />
                      );
                    }
                    if (message.kind === 'engine_checkpoint' && message.payload) {
                      const checkpoint = message.payload as EngineCheckpointPayload;
                      const ideas = activeClient.outputs.ideas?.ideas ?? [];
                      return (
                        <IdeaCheckpointCard
                          key={message.id}
                          payload={checkpoint}
                          ideas={ideas}
                          selectedIdeaId={activeClient.outputs.ideas?.selectedIdeaId}
                          onSelect={handleSelectIdea}
                          onContinue={() => {
                            engineGateRef.current.resolveIdeaPick?.();
                          }}
                        />
                      );
                    }
                    if (message.kind === 'visual_reference' && message.payload) {
                      const visualPayload = message.payload as VisualReferencePayload;
                      return (
                        <VisualReferencePromptCard
                          key={message.id}
                          payload={visualPayload}
                          referenceImages={activeClient.referenceImages}
                          disabled={isEngineRunning && visualPayload.resolved}
                          onUpload={async (files) => {
                            const prepared = await Promise.all(
                              Array.from(files)
                                .slice(0, 3)
                                .map((file) => prepareReferenceImage(file)),
                            );
                            updateActiveClient((client) => ({
                              ...client,
                              referenceImages: [...prepared, ...client.referenceImages].slice(0, 3),
                            }));
                          }}
                          onContinue={() => {
                            if (activeClient.referenceImages.length) {
                              engineGateRef.current.resolveVisualRef?.();
                            }
                          }}
                        />
                      );
                    }
                    if (message.kind === 'brand_review' && message.payload) {
                      const reviewPayload = message.payload as BrandReviewPayload;
                      // Use live profile from store if available so color edits reflect immediately
                      const liveProfile = activeClient.brandProfile ?? reviewPayload.profile;
                      return (
                        <BrandProfileReviewCard
                          key={message.id}
                          profile={liveProfile}
                          inlineEdit
                          onUpdateColors={(colors: BrandColor[]) => {
                            if (!activeProject) return;
                            const base = activeClient.brandProfile ?? reviewPayload.profile;
                            updateActiveProject((p) =>
                              syncProjectChatsWithBrandProfile({
                                ...p,
                                brandProfile: { ...base, colors },
                              }),
                            );
                          }}
                          onUpdateField={(field, value) => {
                            if (!activeProject) return;
                            const base = activeClient.brandProfile ?? reviewPayload.profile;
                            updateActiveProject((p) =>
                              syncProjectChatsWithBrandProfile({
                                ...p,
                                brandProfile: { ...base, [field]: value },
                              }),
                            );
                          }}
                        />
                      );
                    }
                    return <ChatBubble key={message.id} message={message} />;
                  })}
                  {isAssistantTyping ? <TypingBubble /> : null}
                  {activeStage && (isEngineRunning || isRunning) ? (
                    <SpotThinkingBubble
                      stage={activeStage}
                      onViewTab={() => {
                        setActiveTabPanel(activeStage);
                        setIsPanelOpen(true);
                        updateActiveClient((client) => ({ ...client, activeTab: activeStage }));
                      }}
                    />
                  ) : null}
                  {completedStage && !isEngineRunning && !isRunning ? (
                    <SpotThinkingBubble
                      stage={completedStage}
                      done
                      onViewTab={() => {
                        setActiveTabPanel(completedStage);
                        setIsPanelOpen(true);
                        updateActiveClient((client) => ({ ...client, activeTab: completedStage }));
                      }}
                    />
                  ) : null}
                  {activeClient.pipeline.package.status === 'success' ? (
                    <CompletionCard
                      client={activeClient}
                      onOpen={(tab) => {
                        setActiveTabPanel(tab);
                        setIsPanelOpen(true);
                        updateActiveClient((client) => ({ ...client, activeTab: tab }));
                      }}
                      onQuickAction={async (message) => {
                        await submitChat({ message, files: [] });
                      }}
                      onEdit={() => {
                        setIsPanelOpen(true);
                        setIsEditPanelOpen(true);
                      }}
                      onApprove={() => {
                        updateActiveClient((client) => ({
                          ...client,
                          approvedOutputs: [
                            buildApprovedOutputSnapshot(client),
                            ...client.approvedOutputs.filter((item) => item.scriptTitle !== client.outputs.script?.scriptTitle),
                          ].slice(0, 5),
                        }));
                      }}
                    />
                  ) : null}
                </>
              )}
              <div ref={chatBottomRef} className="h-px w-full shrink-0" aria-hidden />
            </div>
          </ScrollArea>
          <div className="spot-studio-chat-fade" aria-hidden />
          </div>

          <div className="spot-studio-composer">
            <div className="mx-auto w-full max-w-4xl">
              {artifactChips.length > 0 || showNewActivityPill ? (
                <div className="spot-studio-composer__chips">
                  {artifactChips.map((chip) => (
                    <ArtifactReadyChip
                      key={chip.stage}
                      stage={chip.stage}
                      label={chip.label}
                      onClick={() => {
                        setActiveTabPanel(chip.stage);
                        setIsPanelOpen(true);
                        updateActiveClient((client) => ({ ...client, activeTab: chip.stage }));
                      }}
                    />
                  ))}
                  {showNewActivityPill ? (
                    <NewActivityPill count={1} onClick={() => scrollToBottom()} />
                  ) : null}
                </div>
              ) : null}
              <div className="pb-4 pt-2">
                <SpotChatInput
                  ref={chatInputRef}
                  disabled={isRunning || isAssistantTyping || isEngineRunning}
                  onSendMessage={submitChat}
                  placeholder="Ask Spot to research, generate ideas, write the script, or build the package..."
                />
              </div>
            </div>
          </div>
          </div>
        </div>
          </main>
        </StudioChatTransition>

      <section
        className={cn(
          'hidden overflow-hidden border-l border-bg-300/50 bg-[#faf8f4]/95 backdrop-blur transition-[width,transform,opacity] duration-300 ease-out lg:flex',
          panelLiveStage && activeTabPanel === panelLiveStage && isPanelOpen && 'spot-panel-live',
          isPanelFullscreen
            ? 'fixed inset-3 z-40 h-[calc(100vh-24px)] w-[calc(100vw-24px)] rounded-[32px] border border-[rgba(117,82,57,0.14)] shadow-[0_28px_90px_rgba(31,30,29,0.16)]'
            : 'h-screen shrink-0',
          !isPanelFullscreen && (isPanelOpen ? 'w-[480px]' : 'w-[68px]'),
          isPanelFullscreen && 'border-l',
        )}
      >
        {isPanelOpen ? (
          <div className="flex h-full min-w-0 flex-1 flex-col">
          <Tabs value={activeTabPanel} onValueChange={(value) => {
            setActiveTabPanel(value as WorkspaceTab);
            updateActiveClient((client) => ({ ...client, activeTab: value as WorkspaceTab }));
          }} className="flex flex-col h-full min-h-0">
          <div className="flex items-center justify-between gap-3 border-b border-bg-300/70 px-4 py-3 flex-shrink-0">
            <TabsList className="spot-hide-scrollbar flex min-w-0 flex-1 justify-start overflow-x-auto">
              {OUTPUT_TABS.map((tab) => {
                const Icon = tab.icon;
                return (
                  <TabsTrigger key={tab.key} value={tab.key} className="min-w-fit gap-1.5 px-3">
                    <Icon className="h-3.5 w-3.5" />
                    <span className="text-xs">{tab.label}</span>
                  </TabsTrigger>
                );
              })}
            </TabsList>
            <div className="flex items-center gap-1 flex-shrink-0">
              <Button variant="ghost" size="sm" onClick={() => setIsEditPanelOpen(true)} disabled={!editableArtifact}>
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setIsPanelFullscreen((current) => !current)}
                title={isPanelFullscreen ? 'Exit full screen' : 'Full screen'}
              >
                {isPanelFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </Button>
              <Button disabled={!canExport} onClick={() => void handleDownloadPackage()} variant="ghost" size="sm">
                <Download className="h-3.5 w-3.5" />
              </Button>
              <button
                type="button"
                onClick={() => {
                  setIsPanelFullscreen(false);
                  setIsPanelOpen(false);
                }}
                className="rounded-md p-1.5 text-text-400 hover:text-text-100 hover:bg-bg-200 transition"
                aria-label="Collapse output panel"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-auto p-4">
              <TabsContent value="strategy">
                <StrategyPanel
                  strategy={activeClient.outputs.strategy}
                  thinkingChain={activeClient.outputs.thinkingChain}
                  brief={activeClient.brief}
                  variations={activeClient.savedVariations.filter((variation) => variation.artifact === 'strategy')}
                  onUseVariation={useSavedVariation}
                  onDeleteVariation={deleteSavedVariation}
                />
              </TabsContent>
              <TabsContent value="research">
                <ResearchPanel
                  output={activeClient.outputs.research}
                  error={activeClient.pipeline.research.error}
                  issues={getResearchIssues(activeClient.outputs.research)}
                  onRun={() => executeStage('research', activeChat.id)}
                  running={isRunning && activeStage === 'research'}
                  blockedReason={readinessByStage.research.message}
                />
              </TabsContent>
              <TabsContent value="ideas">
                <IdeasPanel
                  output={activeClient.outputs.ideas}
                  error={activeClient.pipeline.ideas.error}
                  issues={getIdeasIssues(activeClient.outputs.ideas)}
                  onRun={() => executeStage('ideas', activeChat.id)}
                  onSelectIdea={handleSelectIdea}
                  running={isRunning && activeStage === 'ideas'}
                  blockedReason={readinessByStage.ideas.ready ? undefined : readinessByStage.ideas.message}
                />
              </TabsContent>
              <TabsContent value="scripts">
                <ScriptsPanel
                  output={activeClient.outputs.script}
                  scriptSeries={activeClient.outputs.scriptSeries}
                  error={activeClient.pipeline.scripts.error}
                  issues={getScriptPanelIssues(activeClient.outputs)}
                  onRun={() => executeStage('scripts', activeChat.id)}
                  running={isRunning && activeStage === 'scripts'}
                  blockedReason={readinessByStage.scripts.ready ? undefined : readinessByStage.scripts.message}
                />
              </TabsContent>
              <TabsContent value="visuals">
                <VisualsPanel
                  client={activeClient}
                  variations={activeClient.savedVariations.filter((variation) => variation.artifact === 'visuals')}
                  error={activeClient.pipeline.visuals.error}
                  issues={getVisualIssues(activeClient.outputs.visuals)}
                  onRun={() => executeStage('visuals', activeChat.id)}
                  onUploadReference={() => referenceInputRef.current?.click()}
                  onRemoveReference={handleRemoveReferenceImage}
                  running={isRunning && activeStage === 'visuals'}
                  blockedReason={readinessByStage.visuals.ready ? undefined : readinessByStage.visuals.message}
                  onUseVariation={useSavedVariation}
                  onDeleteVariation={deleteSavedVariation}
                  onSelectThumbnailVariation={handleSelectThumbnailVariation}
                />
              </TabsContent>
              <TabsContent value="package">
                <PackagePanel
                  output={activeClient.outputs.package}
                  error={activeClient.pipeline.package.error}
                  issues={getPackageIssues(activeClient.outputs.package)}
                  onRun={() => executeStage('package', activeChat.id)}
                  running={isRunning && activeStage === 'package'}
                  blockedReason={readinessByStage.package.ready ? undefined : readinessByStage.package.message}
                />
              </TabsContent>
          </div>
          </Tabs>
          {isEditPanelOpen ? (
            <SpotEditPanel
              activeTab={activeTabPanel}
              client={activeClient}
              editableArtifact={editableArtifact}
              proposal={activeEditProposal}
              variations={savedVariations}
              isGeneratingProposal={isGeneratingEditProposal}
              onClose={() => setIsEditPanelOpen(false)}
              onRequest={generateArtifactEditProposal}
              onApply={applyCurrentProposal}
              onSaveVariation={saveCurrentVariation}
              onUseVariation={useSavedVariation}
              onDeleteVariation={deleteSavedVariation}
              onClearProposal={() => setActiveEditProposal(null)}
            />
          ) : null}
          </div>
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-between py-4">
            <button
              type="button"
              onClick={() => setIsPanelOpen(true)}
              className="rounded-2xl border border-bg-300 bg-white/80 p-2 text-text-300 shadow-sm transition hover:border-accent hover:text-accent"
              aria-label="Expand output panel"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <div className="flex -rotate-180 items-center [writing-mode:vertical-rl]">
              <span className="text-xs font-semibold uppercase tracking-[0.18em] text-text-300">Outputs</span>
            </div>
            <div />
          </div>
        )}
      </section>

      <input
        ref={referenceInputRef}
        type="file"
        multiple
        className="hidden"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleReferenceImageSelection}
      />
      </ViewTransition>
    </ProjectsMenuShell>
  );

  async function handleReferenceImageSelection(event: ChangeEvent<HTMLInputElement>) {
    const files = Array.from(event.target.files ?? []);
    if (!files.length) return;

    try {
      const prepared = await Promise.all(files.slice(0, 3).map((file) => prepareReferenceImage(file)));
      updateActiveClient((client) => ({
        ...client,
        referenceImages: [...prepared, ...client.referenceImages].slice(0, 3),
      }));
    } catch (error) {
      updateActiveClient((client) => ({
        ...client,
        workspaceError: getErrorMessage(error),
      }));
    } finally {
      event.target.value = '';
    }
  }

  function handleRemoveReferenceImage(referenceId: string) {
    updateActiveClient((client) => ({
      ...client,
      referenceImages: client.referenceImages.filter((image) => image.id !== referenceId),
    }));
  }

  function handleSelectThumbnailVariation(variationId: string) {
    updateActiveClient((client) => {
      if (!client.outputs.visuals) {
        return client;
      }
      return {
        ...client,
        outputs: {
          ...client.outputs,
          visuals: applySelectedThumbnailVariation(client.outputs.visuals, variationId),
        },
      };
    });
  }

  function handleSelectIdea(ideaId: string) {
    updateActiveClient((client) => ({
      ...client,
      outputs: client.outputs.ideas
        ? {
            ...client.outputs,
            ideas: {
              ...client.outputs.ideas,
              selectedIdeaId: ideaId,
            },
          }
        : client.outputs,
    }));
  }
}

function EmptyChatState({
  greeting,
  onQuickAction,
  onUploadClick,
}: {
  greeting: string;
  onQuickAction: (message: string) => void | Promise<void>;
  onUploadClick: () => void;
}) {
  const quickActions: Array<{ label: string; action: () => void }> = [
    { label: 'Upload brand media', action: onUploadClick },
    { label: 'Add a website URL', action: () => onQuickAction('Website: ') },
    { label: 'Describe your brand', action: () => onQuickAction('') },
  ];

  return (
    <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
      <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">Creative production engine</p>
      <h2 className="mt-3 font-serif text-4xl text-text-100">{greeting}</h2>
      <p className="mt-3 max-w-2xl text-base leading-7 text-text-300">
        I'm Spot. Drop in a logo, brand deck, or website URL and I'll learn the brand — then ask you a few questions to make sure I've got it right.
      </p>
      <div className="mt-7 flex flex-wrap justify-center gap-2.5">
        {quickActions.map(({ label, action }) => (
          <button
            key={label}
            onClick={action}
            className="rounded-full border border-[rgba(117,82,57,0.14)] bg-white/88 px-4 py-2 text-sm text-text-200 shadow-[0_10px_24px_rgba(31,30,29,0.05)] transition hover:-translate-y-[1px] hover:border-[rgba(217,119,87,0.28)] hover:text-accent"
            type="button"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}


function CompletionCard({
  client,
  onOpen,
  onQuickAction,
  onEdit,
  onApprove,
}: {
  client: ClientWorkspace;
  onOpen: (tab: WorkspaceTab) => void;
  onQuickAction: (message: string) => void | Promise<void>;
  onEdit: () => void;
  onApprove: () => void;
}) {
  const buttons: Array<{ label: string; tab: WorkspaceTab; primary?: boolean }> = [
    { label: 'View Script', tab: 'scripts', primary: true },
    { label: 'View Strategy', tab: 'strategy' },
    { label: 'View Package', tab: 'package' },
    { label: 'View Thumbnail', tab: 'visuals' },
  ];

  return (
    <Card className="border-accent/18 bg-[linear-gradient(180deg,rgba(255,255,255,0.96),rgba(255,247,241,0.92))] shadow-[0_26px_64px_rgba(31,30,29,0.09)]">
      <CardHeader className="pb-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.18em] text-accent">Run complete</p>
          <CardTitle className="mt-1">Everything is ready</CardTitle>
          <CardDescription>
            {client.outputs.script?.scriptTitle || client.title} is packaged and ready to review.
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap gap-2.5">
          {buttons.map((button) => (
            <Button
              key={button.label}
              variant={button.primary ? 'default' : 'secondary'}
              onClick={() => onOpen(button.tab)}
            >
              {button.label}
            </Button>
          ))}
        </div>
        <div className="border-t border-[rgba(117,82,57,0.12)] pt-4">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.16em] text-text-400">Quick actions</p>
          <div className="flex flex-wrap gap-2">
          {['Improve hook', 'Make more premium', 'New variation'].map((label) => (
            <Button key={label} variant="ghost" size="sm" onClick={() => onQuickAction(label)}>
              {label}
            </Button>
          ))}
          <Button variant="ghost" size="sm" onClick={onApprove}>Approve this run</Button>
          <Button variant="ghost" size="sm" onClick={onEdit}>Edit with AI</Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function ChatBubble({ message }: { message: AssistantMessage }) {
  if (message.role === 'user') {
    return (
      <div className="spot-fade-in flex justify-end">
        <div className="max-w-[85%] rounded-2xl rounded-br-sm bg-accent/10 px-4 py-3 text-sm leading-7 text-text-100">
          {message.content}
        </div>
      </div>
    );
  }

  return (
    <div className="spot-fade-in flex justify-start">
      <div className="max-w-[85%] rounded-2xl rounded-tl-sm border-l-2 border-accent/40 bg-bg-100 px-4 py-3 text-sm leading-7 text-text-100 shadow-sm">
        <SmoothRevealText text={message.content} className="whitespace-pre-wrap" />
      </div>
    </div>
  );
}

function TypingBubble() {
  return (
    <div className="spot-fade-in flex justify-start">
      <div className="rounded-2xl rounded-tl-sm border-l-2 border-accent/40 bg-bg-100 px-4 py-3 shadow-sm">
        <div className="flex items-center gap-1.5">
          {[0, 1, 2].map((dot) => (
            <span key={dot} className="h-1.5 w-1.5 rounded-full bg-text-400 animate-pulse" style={{ animationDelay: `${dot * 180}ms` }} />
          ))}
          <span className="ml-2 text-sm text-text-300">Spot is typing...</span>
        </div>
      </div>
    </div>
  );
}

function SmoothRevealText({
  text,
  className,
  streaming = false,
}: {
  text: string;
  className?: string;
  streaming?: boolean;
}) {
  const [displayed, setDisplayed] = useState('');

  useEffect(() => {
    if (!streaming && displayed === text) {
      return;
    }

    let timeoutId: number | null = null;

    const animate = () => {
      setDisplayed((current) => {
        if (current === text) {
          return current;
        }

        if (!text.startsWith(current)) {
          return text.slice(0, Math.max(1, Math.ceil(text.length / 8)));
        }

        const delta = text.length - current.length;
        const step = streaming ? Math.max(2, Math.ceil(delta / 10)) : Math.max(3, Math.ceil(delta / 6));
        return text.slice(0, current.length + step);
      });

      timeoutId = window.setTimeout(animate, streaming ? 20 : 16);
    };

    animate();

    return () => {
      if (timeoutId !== null) {
        window.clearTimeout(timeoutId);
      }
    };
  }, [displayed, streaming, text]);

  return <p className={className}>{displayed}</p>;
}

function SelectField({
  label,
  value,
  onValueChange,
  options,
}: {
  label: string;
  value: string;
  onValueChange: (value: string) => void;
  options: readonly string[];
}) {
  return (
    <label className="space-y-2">
      <span className="text-xs font-medium uppercase tracking-[0.14em] text-text-400">{label}</span>
      <Select value={value} onValueChange={onValueChange}>
        <SelectTrigger>
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option} value={option}>{option}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}

function PanelShell({
  title,
  description,
  error,
  issues,
  children,
  onRun,
  running,
  blockedReason,
}: {
  title: string;
  description: string;
  error?: string;
  issues: string[];
  children: ReactNode;
  onRun: () => void;
  running: boolean;
  blockedReason?: string;
}) {
  return (
    <div className="mt-4 space-y-4">
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>{title}</CardTitle>
            <CardDescription>{description}</CardDescription>
          </div>
          <Button onClick={onRun} disabled={running || Boolean(blockedReason)} size="sm">
            <Sparkles className="h-4 w-4" />
            {running ? 'Running' : blockedReason ? 'Blocked' : 'Run'}
          </Button>
        </CardHeader>
        <CardContent className="space-y-3">
          {error ? <AlertTone tone="danger">{error}</AlertTone> : null}
          {!error && blockedReason ? <AlertTone tone="danger">{blockedReason}</AlertTone> : null}
          {!error && issues.length ? <AlertTone tone="danger">{issues.join(' ')}</AlertTone> : null}
          {children}
        </CardContent>
      </Card>
    </div>
  );
}

function ResearchPanel({
  output,
  error,
  issues,
  onRun,
  running,
  blockedReason,
}: {
  output: ClientOutputs['research'];
  error?: string;
  issues: string[];
  onRun: () => void;
  running: boolean;
  blockedReason?: string;
}) {
  return (
    <PanelShell
      title="Research"
      description="Live platform intelligence, competitor signals, and current hooks."
      error={error}
      issues={issues}
      onRun={onRun}
      running={running}
      blockedReason={blockedReason}
    >
      {!output ? (
        <EmptyPanel text="Ask Spot to run research and the research board will show up here." />
      ) : (
        <div className="space-y-4">
          <MetricBlock label="Overview" value={output.overview} />
          <ListGrid
            items={[
              ['What is working now', output.whatsWorking],
              ['What is not working', output.whatsNotWorking],
              ['Competitor patterns', output.competitorPatterns],
              ['Algorithm signals', output.algorithmSignals],
              ['Priority angles', output.contentAngles],
              ['Keywords', output.keywords],
            ]}
          />
          <SimpleListCard
            label="Sources"
            items={output.sources.map((source) => `${source.title} — ${source.url}`)}
          />
        </div>
      )}
    </PanelShell>
  );
}

function StrategyPanel({
  strategy,
  thinkingChain,
  brief,
  variations,
  onUseVariation,
  onDeleteVariation,
}: {
  strategy: ClientOutputs['strategy'];
  thinkingChain: ClientOutputs['thinkingChain'];
  brief: ProjectBrief;
  variations: EditProposal[];
  onUseVariation: (variation: EditProposal) => void;
  onDeleteVariation: (variationId: string) => void;
}) {
  return (
    <div className="mt-4 space-y-4">
      <ExpandableSection
        title="Strategy summary"
        description={
          brief.videoBrief.trim()
            ? brief.videoBrief.trim()
            : 'No brief yet — add one to the chat to start.'
        }
      >
        <div className="space-y-4">
          <MetricBlock label="Summary" value={thinkingChain?.strategySummary || strategy?.rationale || 'No strategy yet.'} />
          {thinkingChain?.strategyReasoning ? (
            <MetricBlock label="Thinking chain" value={thinkingChain.strategyReasoning} />
          ) : null}
          {thinkingChain?.insightSynthesis ? (
            <MetricBlock label="Insight synthesis" value={thinkingChain.insightSynthesis} />
          ) : null}
          {strategy ? (
            <ListGrid
              items={[
                ['Layout and style', [strategy.recommendedScriptLayout, strategy.recommendedContentStyle]],
                ['Priority direction', [strategy.anglePriority, strategy.platformPlaybook]],
              ]}
            />
          ) : null}
        </div>
      </ExpandableSection>
      <ArtifactVariationsSection
        title="Strategy variations"
        description="Alternative angles and reframed strategy directions you can reuse or apply."
        variations={variations}
        onUseVariation={onUseVariation}
        onDeleteVariation={onDeleteVariation}
      />
    </div>
  );
}

function IdeasPanel({
  output,
  error,
  issues,
  onRun,
  onSelectIdea,
  running,
  blockedReason,
}: {
  output: ClientOutputs['ideas'];
  error?: string;
  issues: string[];
  onRun: () => void;
  onSelectIdea: (ideaId: string) => void;
  running: boolean;
  blockedReason?: string;
}) {
  return (
    <PanelShell
      title="Ideas"
      description="Specific, platform-aware concepts grounded in the research."
      error={error}
      issues={issues}
      onRun={onRun}
      running={running}
      blockedReason={blockedReason}
    >
      {!output ? (
        <EmptyPanel text="Ask Spot for ideas and they’ll land here." />
      ) : (
        <div className="space-y-4">
          <MetricBlock label="Summary" value={output.summary} />
          <div className="grid gap-3">
            {output.ideas.map((idea) => (
              <Card key={idea.id} className={cn(
                'border transition',
                output.selectedIdeaId === idea.id && 'border-accent bg-accent/5',
              )}>
                <CardContent className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-semibold text-text-100">{idea.title}</p>
                      <p className="mt-1 text-sm text-text-300">{idea.angle}</p>
                    </div>
                    <Badge className={cn(output.selectedIdeaId === idea.id && 'border-accent bg-white text-accent')}>
                      {output.selectedIdeaId === idea.id ? "Spot's pick" : 'Idea'}
                    </Badge>
                  </div>
                  <KeyValue label="Hook" value={idea.hook} />
                  <KeyValue label="Why it works" value={idea.whyItWorks} />
                  <KeyValue label="Conversion path" value={idea.conversionPath} />
                  <KeyValue label="Platform fit" value={idea.platformFit} />
                  {idea.executionNotes ? <KeyValue label="Execution notes" value={idea.executionNotes} /> : null}
                  <Button variant={output.selectedIdeaId === idea.id ? 'secondary' : 'default'} onClick={() => onSelectIdea(idea.id)}>
                    {output.selectedIdeaId === idea.id ? 'Using this idea' : 'Use this idea'}
                  </Button>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}
    </PanelShell>
  );
}

function ScriptsPanel({
  output,
  scriptSeries,
  error,
  issues,
  onRun,
  running,
  blockedReason,
}: {
  output: ClientOutputs['script'];
  scriptSeries?: ClientOutputs['scriptSeries'];
  error?: string;
  issues: string[];
  onRun: () => void;
  running: boolean;
  blockedReason?: string;
}) {
  const [selectedPartIndex, setSelectedPartIndex] = useState(0);
  const showSeriesTimeline =
    scriptSeries?.mode === 'series' && scriptSeries.partCount > 1;
  const activePart =
    scriptSeries?.parts.find((part) => part.partIndex === selectedPartIndex + 1) ??
    scriptSeries?.parts[scriptSeries.parts.length - 1];
  const displayScript =
    output ?? scriptSeries?.combinedScript ?? activePart?.script;

  return (
    <PanelShell
      title="Scripts"
      description="Shoot-ready script, overlays, clip map, and editing direction."
      error={error}
      issues={running && showSeriesTimeline ? [] : issues}
      onRun={onRun}
      running={running}
      blockedReason={blockedReason}
    >
      {!displayScript && !showSeriesTimeline ? (
        <EmptyPanel text="Ask Spot to write the script and the full package will show here." />
      ) : (
        <div className="space-y-4">
          {showSeriesTimeline && scriptSeries ? (
            <ScriptSeriesPanel
              series={scriptSeries}
              selectedPartIndex={selectedPartIndex}
              onSelectPart={setSelectedPartIndex}
              renderScriptDocument={(script) =>
                script.documentText || renderScriptDocument(script)
              }
              formatDuration={formatDuration}
            />
          ) : null}
          {!displayScript ? null : (
          <>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            <MetricBlock label="Script title" value={displayScript.scriptTitle} />
            <MetricBlock label="Presenter" value={displayScript.presenter} />
            <MetricBlock label="Target length" value={displayScript.targetLength} />
            <MetricBlock label="Estimated spoken runtime" value={formatDuration(displayScript.estimatedSpokenSeconds)} />
            <MetricBlock label="Spoken word count" value={`${displayScript.spokenWordCount} words`} />
            <MetricBlock label="Runtime fit" value={formatDurationFitLabel(displayScript.durationFit)} />
            <MetricBlock label="CTA" value={displayScript.cta} />
          </div>
          <MetricBlock label="Hook" value={displayScript.hook} />
          <MetricBlock label="Narrative structure" value={displayScript.narrativeStructure} />

          {!showSeriesTimeline ? (
            <>
          <ExpandableSection title="How to read the script" badge={String(displayScript.readingGuide.length)}>
            <div className="grid gap-3 md:grid-cols-2">
              {displayScript.readingGuide.map((item) => (
                <div key={item.cue} className="rounded-2xl border border-bg-300 bg-bg-100 px-4 py-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">{item.cue}</p>
                  <p className="mt-2 text-sm leading-6 text-text-200">{item.meaning}</p>
                </div>
              ))}
            </div>
          </ExpandableSection>

          <ExpandableSection title="Final script" badge="Doc view" defaultOpen>
            <div className="rounded-[30px] border border-[#eaded1] bg-[#fffdf9] p-6 shadow-[0_20px_50px_rgba(181,123,74,0.12)] md:p-8">
              <div className="mx-auto max-w-3xl space-y-6">
                <div className="border-b border-[#efe4d8] pb-5">
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-text-400">Final script</p>
                  <h3 className="mt-3 text-2xl font-semibold tracking-[-0.03em] text-text-100">{displayScript.scriptTitle}</h3>
                  <p className="mt-2 text-sm text-text-300">Presenter: {displayScript.presenter} · Target length: {displayScript.targetLength}</p>
                </div>
                <div className="whitespace-pre-wrap font-[Georgia,ui-serif,serif] text-[15px] leading-8 text-[#2e231b]">
                  {displayScript.documentText || renderScriptDocument(displayScript)}
                </div>
              </div>
            </div>
          </ExpandableSection>
            </>
          ) : null}
          </>
          )}
        </div>
      )}
    </PanelShell>
  );
}

function VisualsPanel({
  client,
  variations,
  error,
  issues,
  onRun,
  running,
  onUploadReference,
  onRemoveReference,
  onUseVariation,
  onDeleteVariation,
  onSelectThumbnailVariation,
  blockedReason,
}: {
  client: ClientWorkspace;
  variations: EditProposal[];
  error?: string;
  issues: string[];
  onRun: () => void;
  running: boolean;
  onUploadReference: () => void;
  onRemoveReference: (id: string) => void;
  onUseVariation: (variation: EditProposal) => void;
  onDeleteVariation: (variationId: string) => void;
  onSelectThumbnailVariation: (variationId: string) => void;
  blockedReason?: string;
}) {
  const output = client.outputs.visuals;
  const thumbnailOptions = output ? getThumbnailVariations(output) : [];
  const selectedThumbnailId = output?.selectedVariationId ?? thumbnailOptions[0]?.id;
  const [expandedThumbnailId, setExpandedThumbnailId] = useState<string | null>(null);
  const expandedThumbnail =
    thumbnailOptions.find((option) => option.id === expandedThumbnailId) ?? null;
  const videoFormat =
    getVideoSpecsFromUserBrief(client.brief).videoFormat || client.brief.videoFormat;
  const isVerticalThumbnail = videoFormat !== 'Long-form';

  return (
    <PanelShell
      title="Visuals"
      description="Thumbnail direction, reference photos, and supporting visual notes."
      error={error}
      issues={issues}
      onRun={onRun}
      running={running}
      blockedReason={blockedReason}
    >
      <Card>
        <CardHeader className="flex-row items-start justify-between gap-3">
          <div>
            <CardTitle>Reference photos</CardTitle>
            <CardDescription>Saved per client and reused for thumbnail composition.</CardDescription>
          </div>
          <Button variant="secondary" onClick={onUploadReference}>
            <Plus className="h-4 w-4" />
            Add photos
          </Button>
        </CardHeader>
        <CardContent>
          {client.referenceImages.length ? (
            <div className="flex flex-wrap gap-2">
              {client.referenceImages.map((image) => (
                <div
                  key={image.id}
                  className="flex items-center gap-2 rounded-xl border border-bg-300 bg-bg-100 py-1.5 pl-1.5 pr-2"
                >
                  <img
                    src={image.dataUrl}
                    alt={image.name}
                    className="h-12 w-12 shrink-0 rounded-lg object-cover"
                  />
                  <p className="max-w-[7rem] truncate text-xs text-text-300" title={image.name}>
                    {image.name}
                  </p>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="h-7 px-2 text-xs"
                    onClick={() => onRemoveReference(image.id)}
                  >
                    Remove
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <EmptyPanel text="Upload presenter photos here if you want Spot to composite them into thumbnails." />
          )}
        </CardContent>
      </Card>

      {!output ? (
        <EmptyPanel text="Ask Spot to generate visuals and the thumbnail workspace will appear here." />
      ) : (
        <div className="space-y-4">
          <ExpandableSection
            title="Thumbnail options"
            badge={String(thumbnailOptions.length)}
            defaultOpen
          >
            <p className="mb-3 text-sm text-text-300">
              Spot generated {thumbnailOptions.length} layout options. Click a preview to expand; use Select for your
              primary thumbnail.
            </p>
            <div
              className={cn(
                'grid gap-3',
                isVerticalThumbnail
                  ? 'grid-cols-3 max-w-none'
                  : 'grid-cols-1 sm:grid-cols-3',
              )}
            >
              {thumbnailOptions.map((option) => (
                <ThumbnailOptionCard
                  key={option.id}
                  option={option}
                  isSelected={option.id === selectedThumbnailId}
                  isVertical={isVerticalThumbnail}
                  onExpand={() => setExpandedThumbnailId(option.id)}
                  onSelect={() => onSelectThumbnailVariation(option.id)}
                />
              ))}
            </div>
          </ExpandableSection>
          <ThumbnailPreviewLightbox
            option={expandedThumbnail}
            isSelected={expandedThumbnail?.id === selectedThumbnailId}
            onClose={() => setExpandedThumbnailId(null)}
            onSelect={(variationId) => {
              onSelectThumbnailVariation(variationId);
              setExpandedThumbnailId(null);
            }}
          />
          <MetricBlock label="Thumbnail concept" value={output.thumbnailConcept} />
          <MetricBlock label="Generated caption" value={output.caption} />
          <MetricBlock label="Brand application" value={output.brandApplication} />
          <MetricBlock label="Generation prompt" value={output.prompt} />
          <ExpandableSection
            title="Visual notes"
            badge={String(
              (Array.isArray(output.visualMoments) ? output.visualMoments : []).length +
                (Array.isArray(output.overlayStyleNotes) ? output.overlayStyleNotes : []).length,
            )}
          >
            <ListGrid
              items={[
                ['Visual insert moments', Array.isArray(output.visualMoments) ? output.visualMoments : []],
                ['Overlay style notes', Array.isArray(output.overlayStyleNotes) ? output.overlayStyleNotes : []],
                ['Applied feedback', Array.isArray(output.appliedFeedback) ? output.appliedFeedback : []],
              ]}
            />
          </ExpandableSection>
          <MetricBlock label="Editing style adaptation" value={output.editingStyleAdaptation} />
          <ArtifactVariationsSection
            title="Thumbnail variations"
            description="Saved alternative thumbnail concepts and regenerated image directions."
            variations={variations}
            onUseVariation={onUseVariation}
            onDeleteVariation={onDeleteVariation}
          />
        </div>
      )}
    </PanelShell>
  );
}

function PackagePanel({
  output,
  error,
  issues,
  onRun,
  running,
  blockedReason,
}: {
  output: ClientOutputs['package'];
  error?: string;
  issues: string[];
  onRun: () => void;
  running: boolean;
  blockedReason?: string;
}) {
  return (
    <PanelShell
      title="Approval package"
      description="Client-ready executive summary, rationale, and approval checklist."
      error={error}
      issues={issues}
      onRun={onRun}
      running={running}
      blockedReason={blockedReason}
    >
      {!output ? (
        <EmptyPanel text="Ask Spot to create the approval package and it’ll show here." />
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>{output.title}</CardTitle>
            <CardDescription>Approval-ready narrative for internal review or client sign-off.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-6">
            <PackageSection title="Executive summary" value={output.executiveSummary} />
            <PackageSection title="Strategy summary" value={output.strategySummary} />
            <PackageSection title="Research highlights" list={output.researchHighlights} />
            <PackageSection title="Idea summary" value={output.ideaSummary} />
            <PackageSection title="Script summary" value={output.scriptSummary} />
            <PackageSection title="Visual summary" value={output.visualSummary} />
            <PackageSection title="Editing summary" value={output.editingSummary} />
            <PackageSection title="Approval checklist" list={output.approvalChecklist} />
          </CardContent>
        </Card>
      )}
    </PanelShell>
  );
}

function PackageSection({
  title,
  value,
  list,
}: {
  title: string;
  value?: string;
  list?: string[];
}) {
  return (
    <section className="space-y-3 border-t border-bg-300 pt-4 first:border-t-0 first:pt-0">
      <h3 className="font-semibold text-text-100">{title}</h3>
      {value ? <p className="text-sm leading-7 text-text-200 whitespace-pre-wrap">{value}</p> : null}
      {list ? (
        <ul className="space-y-2 pl-5 text-sm leading-6 text-text-200">
          {list.map((item) => (
            <li key={item} className="list-disc">{item}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function SpotEditPanel({
  activeTab,
  client,
  editableArtifact,
  proposal,
  variations,
  isGeneratingProposal,
  onClose,
  onRequest,
  onApply,
  onSaveVariation,
  onUseVariation,
  onDeleteVariation,
  onClearProposal,
}: {
  activeTab: WorkspaceTab;
  client: ClientWorkspace;
  editableArtifact: EditableArtifact | null;
  proposal: EditProposal | null;
  variations: EditProposal[];
  isGeneratingProposal: boolean;
  onClose: () => void;
  onRequest: (message: string) => void | Promise<void>;
  onApply: () => void;
  onSaveVariation: () => void;
  onUseVariation: (variation: EditProposal) => void;
  onDeleteVariation: (variationId: string) => void;
  onClearProposal: () => void;
}) {
  const [draft, setDraft] = useState('');
  const chips = getEditChips(activeTab);

  return (
    <div className="absolute inset-0 z-20 bg-black/20 backdrop-blur-sm">
      <div className="absolute right-0 top-0 h-full w-full max-w-[420px] border-l border-bg-300/70 bg-[#fffdf8] shadow-2xl">
        <div className="flex h-full flex-col">
          <div className="flex items-center justify-between border-b border-bg-300/70 px-4 py-4">
            <div>
              <p className="text-sm font-semibold text-text-100">Edit with AI</p>
              <p className="text-xs text-text-300">Scoped to {editableArtifact || activeTab}</p>
            </div>
            <Button variant="ghost" size="sm" onClick={onClose}>Close</Button>
          </div>
          <div className="flex-1 overflow-auto px-4 py-4">
            <div className="rounded-3xl border border-bg-300 bg-bg-100 p-4">
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">Current context</p>
              <p className="mt-2 text-sm leading-6 text-text-200 whitespace-pre-wrap">
                {getArtifactContext(activeTab, client)}
              </p>
            </div>
            <div className="mt-4 flex flex-wrap gap-2">
              {chips.map((chip) => (
                <Button key={chip} variant="secondary" size="sm" onClick={() => setDraft(chip)}>
                  {chip}
                </Button>
              ))}
            </div>
            {proposal ? (
              <div className="mt-4">
                <Card className="border-accent/30">
                  <CardHeader className="pb-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <CardTitle className="text-base">{proposal.label}</CardTitle>
                        <CardDescription>{proposal.summary}</CardDescription>
                      </div>
                      <Badge>{proposal.changeSize}</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="grid gap-4">
                      {proposal.patch.artifact === 'visuals' && proposal.patch.displayImageDataUrl ? (
                        <div className="overflow-hidden rounded-2xl border border-accent/30 bg-bg-100">
                          <img
                            src={proposal.patch.displayImageDataUrl}
                            alt="Proposed thumbnail variation"
                            className="aspect-video w-full object-cover"
                          />
                        </div>
                      ) : null}
                      <div className="rounded-2xl border border-bg-300 bg-bg-100 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">Before</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-200">{proposal.beforeText}</p>
                      </div>
                      <div className="rounded-2xl border border-accent/30 bg-accent/5 p-4">
                        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">After</p>
                        <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-200">{proposal.afterText}</p>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {proposal.applyMode === 'replace' ? (
                        <Button onClick={onApply}>Apply changes</Button>
                      ) : (
                        <Button onClick={onSaveVariation}>Save variation</Button>
                      )}
                      <Button variant="ghost" onClick={onClearProposal}>Dismiss</Button>
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : null}
            {variations.length ? (
              <ArtifactVariationsSection
                title="Saved variations"
                description="Browse, compare, reuse, or clean up the versions Spot has already saved."
                variations={variations}
                onUseVariation={onUseVariation}
                onDeleteVariation={onDeleteVariation}
                compact
              />
            ) : null}
          </div>
          <div className="border-t border-bg-300/70 px-4 py-4">
            <Textarea
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              rows={4}
              placeholder="Tell Spot exactly what to change..."
              disabled={!editableArtifact || isGeneratingProposal}
            />
            <div className="mt-3 flex items-center justify-between gap-3">
              <p className="text-xs text-text-300">Small changes should preview before applying. Bigger asks create a variation.</p>
              <Button
                onClick={() => {
                  if (!editableArtifact) return;
                  const prefix = `Edit the current ${editableArtifact} artifact.`;
                  void onRequest(`${prefix} ${draft}`.trim());
                }}
                disabled={!draft.trim() || !editableArtifact || isGeneratingProposal}
              >
                {isGeneratingProposal ? 'Thinking...' : 'Generate proposal'}
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function ArtifactVariationsSection({
  title,
  description,
  variations,
  onUseVariation,
  onDeleteVariation,
  compact = false,
}: {
  title: string;
  description: string;
  variations: EditProposal[];
  onUseVariation: (variation: EditProposal) => void;
  onDeleteVariation: (variationId: string) => void;
  compact?: boolean;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [showAll, setShowAll] = useState(false);

  if (!variations.length) {
    return null;
  }

  const visibleVariations = showAll ? variations : variations.slice(0, compact ? 3 : 2);

  return (
    <Card>
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 text-accent" />
              <CardTitle>{title}</CardTitle>
            </div>
            <CardDescription className="mt-1">{description}</CardDescription>
          </div>
          <Badge>{variations.length}</Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {visibleVariations.map((variation) => {
          const isExpanded = expandedId === variation.id;
          return (
            <div key={variation.id} className="rounded-2xl border border-bg-300 bg-bg-100 p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-text-100">{variation.label}</p>
                  <p className="mt-1 text-sm leading-6 text-text-300">{variation.summary}</p>
                  <p className="mt-2 text-xs uppercase tracking-[0.14em] text-text-400">
                    {variation.changeSize} change · {formatVariationDate(variation.createdAt)}
                  </p>
                </div>
                <Badge>variation</Badge>
              </div>

              {variation.patch.artifact === 'visuals' && variation.patch.displayImageDataUrl ? (
                <div className="mt-3 overflow-hidden rounded-2xl border border-bg-300 bg-white">
                  <img
                    src={variation.patch.displayImageDataUrl}
                    alt={variation.label}
                    className="aspect-video w-full object-cover"
                  />
                </div>
              ) : null}

              <div className={cn('mt-3 grid gap-3', isExpanded && 'md:grid-cols-2')}>
                <div className="rounded-2xl border border-bg-300 bg-white/70 p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">Before</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-200">
                    {truncateVariationText(variation.beforeText, isExpanded ? 1200 : compact ? 140 : 220)}
                  </p>
                </div>
                <div className="rounded-2xl border border-accent/20 bg-accent/5 p-3">
                  <p className="text-xs font-semibold uppercase tracking-[0.14em] text-accent">After</p>
                  <p className="mt-2 whitespace-pre-wrap text-sm leading-6 text-text-200">
                    {truncateVariationText(variation.afterText, isExpanded ? 1200 : compact ? 160 : 260)}
                  </p>
                </div>
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="secondary" onClick={() => onUseVariation(variation)}>
                  Use this variation
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setExpandedId(isExpanded ? null : variation.id)}
                >
                  {isExpanded ? 'Collapse' : 'Compare'}
                </Button>
                <Button size="sm" variant="ghost" onClick={() => onDeleteVariation(variation.id)}>
                  <Trash2 className="h-3.5 w-3.5" />
                  Delete
                </Button>
              </div>
            </div>
          );
        })}
        {variations.length > visibleVariations.length ? (
          <Button variant="ghost" size="sm" onClick={() => setShowAll(true)}>
            Show all variations
          </Button>
        ) : null}
        {showAll && variations.length > (compact ? 3 : 2) ? (
          <Button variant="ghost" size="sm" onClick={() => setShowAll(false)}>
            Show fewer
          </Button>
        ) : null}
      </CardContent>
    </Card>
  );
}

function MetricBlock({ label, value }: { label: string; value: string }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-sm uppercase tracking-[0.14em] text-text-400">{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <p className="text-sm leading-7 text-text-200 whitespace-pre-wrap">{value || 'Not available yet.'}</p>
      </CardContent>
    </Card>
  );
}

function SimpleListCard({ label, items }: { label: string; items: string[] }) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle>{label}</CardTitle>
      </CardHeader>
      <CardContent>
        <ul className="space-y-2 text-sm leading-6 text-text-200">
          {items.length ? items.map((item) => <li key={item} className="list-disc ml-5">{item}</li>) : <li className="text-text-300">No items yet.</li>}
        </ul>
      </CardContent>
    </Card>
  );
}

function ListGrid({ items }: { items: Array<[string, string[]]> }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {items.map(([label, list]) => (
        <SimpleListCard key={label} label={label} items={(list ?? []).filter(Boolean)} />
      ))}
    </div>
  );
}

function KeyValue({ label, value }: { label: string; value: string }) {
  return (
    <div className="space-y-1">
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-400">{label}</p>
      <p className="text-sm leading-6 text-text-200">{value}</p>
    </div>
  );
}

function AlertTone({ tone, children }: { tone: 'danger'; children: ReactNode }) {
  return (
    <div className={cn(
      'rounded-2xl border px-4 py-3 text-sm leading-6',
      tone === 'danger' && 'border-red-200 bg-red-50 text-red-700',
    )}>
      {children}
    </div>
  );
}

function EmptyPanel({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-bg-300 bg-bg-100/60 px-5 py-10 text-center text-sm leading-6 text-text-300">
      {text}
    </div>
  );
}

function isOutputTab(value: WorkspaceTab): value is 'strategy' | 'research' | 'ideas' | 'scripts' | 'visuals' | 'package' {
  return value === 'strategy' || value === 'research' || value === 'ideas' || value === 'scripts' || value === 'visuals' || value === 'package';
}

function actionToStage(action: SpotAction): StepId | null {
  if (action === 'research') return 'research';
  if (action === 'ideas') return 'ideas';
  if (action === 'script') return 'scripts';
  if (action === 'visuals') return 'visuals';
  if (action === 'package') return 'package';
  return null;
}

function buildArtifactChips(client: ClientWorkspace) {
  return OUTPUT_TABS.filter((tab) => {
    if (tab.key === 'strategy') return Boolean(client.outputs.strategy);
    if (tab.key === 'research') return Boolean(client.outputs.research);
    if (tab.key === 'ideas') return Boolean(client.outputs.ideas);
    if (tab.key === 'scripts') return Boolean(client.outputs.script);
    if (tab.key === 'visuals') return Boolean(client.outputs.visuals);
    if (tab.key === 'package') return Boolean(client.outputs.package);
    return false;
  }).map((tab) => ({
    stage: tab.key as Extract<WorkspaceTab, StepId | 'strategy'>,
    label: tab.label,
  }));
}

function getEditChips(activeTab: WorkspaceTab) {
  if (activeTab === 'scripts') return ['Stronger hook', 'Simplify', 'More direct', 'New variation', 'Change CTA'];
  if (activeTab === 'visuals') return ['Higher contrast', 'Different concept', 'New variation'];
  if (activeTab === 'strategy') return ['Sharpen angle', 'More emotional', 'More premium'];
  return ['Tighten this up', 'Make it clearer', 'More premium'];
}

function getEditableArtifact(activeTab: WorkspaceTab): EditableArtifact | null {
  if (activeTab === 'strategy') return 'strategy';
  if (activeTab === 'scripts') return 'scripts';
  if (activeTab === 'visuals') return 'visuals';
  return null;
}

function getArtifactContext(activeTab: WorkspaceTab, client: ClientWorkspace) {
  if (activeTab === 'scripts') {
    return `${client.outputs.script?.scriptTitle || 'No script yet'}\n\nHook:\n${client.outputs.script?.hook || 'No script yet.'}`;
  }
  if (activeTab === 'visuals') {
    return client.outputs.visuals?.thumbnailConcept || 'No thumbnail concept yet.';
  }
  if (activeTab === 'strategy') {
    return client.outputs.thinkingChain?.strategySummary || client.outputs.strategy?.rationale || 'No strategy yet.';
  }
  if (activeTab === 'package') {
    return client.outputs.package?.executiveSummary || 'No package yet.';
  }
  return 'Use this panel to scope a focused change.';
}

function readStoredLayoutState() {
  if (typeof window === 'undefined') {
    return { isLeftRailCollapsed: false, isRightPanelOpen: false };
  }

  try {
    const parsed = JSON.parse(window.localStorage.getItem(UI_LAYOUT_STORAGE_KEY) || '{}') as {
      isLeftRailCollapsed?: boolean;
      isRightPanelOpen?: boolean;
    };
    return {
      isLeftRailCollapsed: Boolean(parsed.isLeftRailCollapsed),
      isRightPanelOpen: typeof parsed.isRightPanelOpen === 'boolean' ? parsed.isRightPanelOpen : false,
    };
  } catch {
    return { isLeftRailCollapsed: false, isRightPanelOpen: false };
  }
}

function truncateVariationText(value: string, maxLength: number) {
  const normalized = value.trim();
  if (normalized.length <= maxLength) {
    return normalized || 'No preview available.';
  }
  return `${normalized.slice(0, maxLength).trimEnd()}...`;
}

function formatVariationDate(createdAt: string) {
  const date = new Date(createdAt);
  if (Number.isNaN(date.getTime())) {
    return 'saved recently';
  }

  const formatter = new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  return formatter.format(date);
}

function formatDuration(seconds: number) {
  if (!seconds) return '0s';
  const minutes = Math.floor(seconds / 60);
  const remainder = seconds % 60;
  if (!minutes) return `${remainder}s`;
  if (!remainder) return `${minutes}m`;
  return `${minutes}m ${remainder}s`;
}

function formatDurationFitLabel(fit: 'short' | 'fit' | 'long') {
  if (fit === 'short') return 'Too short';
  if (fit === 'long') return 'Too long';
  return 'On target';
}

function buildApprovedOutputSnapshot(client: ClientWorkspace): ApprovedOutputMemory {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    strategySummary: client.outputs.thinkingChain?.strategySummary || client.outputs.strategy?.rationale || 'Approved strategy snapshot',
    scriptTitle: client.outputs.script?.scriptTitle || 'Untitled script',
    scriptHook: client.outputs.script?.hook || '',
    thumbnailConcept: client.outputs.visuals?.thumbnailConcept,
  };
}

function injectApprovedMemory(brief: ProjectBrief, approvedOutputs: ApprovedOutputMemory[]): ProjectBrief {
  if (!approvedOutputs.length) {
    return brief;
  }

  const latest = approvedOutputs[0];
  const memoryContext = [
    'APPROVED REFERENCE EXAMPLE',
    `Strategy summary: ${latest.strategySummary}`,
    `Script title: ${latest.scriptTitle}`,
    `Hook: ${latest.scriptHook}`,
    latest.thumbnailConcept ? `Thumbnail concept: ${latest.thumbnailConcept}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return {
    ...brief,
    pastedContext: [brief.pastedContext, memoryContext].filter(Boolean).join('\n\n'),
  };
}

function getTimeGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning — what's the brand?";
  if (hour < 17) return "What's the brand?";
  return "Good evening — what's the brand?";
}

async function processAttachedFiles(client: ClientWorkspace, files: AttachedFile[]) {
  let nextBrief = { ...client.brief };
  let referenceImages = [...client.referenceImages];
  let savedFile: File | null = null;
  const extractedChunks: string[] = [];
  const { extractTextFromFile } = await import('./lib/pdf');

  for (const attached of files) {
    if (attached.file.type.startsWith('image/')) {
      referenceImages = [await prepareReferenceImage(attached.file), ...referenceImages].slice(0, 3);
      continue;
    }

    const extracted = await extractTextFromFile(attached.file);
    if (extracted.trim()) {
      extractedChunks.push(extracted.trim());
      savedFile = attached.file;
      nextBrief = {
        ...nextBrief,
        briefFileMeta: {
          name: attached.file.name,
          size: attached.file.size,
          type: attached.file.type,
        },
      };
    }
  }

  if (extractedChunks.length) {
    const combinedText = [nextBrief.briefSnapshot, ...extractedChunks].filter(Boolean).join('\n\n');
    nextBrief = mergeBriefAutofill(
      {
        ...nextBrief,
        briefSnapshot: combinedText,
        pastedContext: [nextBrief.pastedContext, extractedChunks[0]].filter(Boolean).join('\n\n').trim(),
      },
      deriveBriefAutofillFromText(combinedText),
    );
  }

  return {
    brief: nextBrief,
    referenceImages,
    savedFile,
  };
}

async function compileBriefText(
  brief: ProjectBrief,
  file: File | null,
  brandProfile?: BrandProfile | null,
  projectTitle?: string,
  brandNotes: BrandNote[] = [],
) {
  const parts: string[] = [];

  if (file) {
    const { extractTextFromFile } = await import('./lib/pdf');
    const extracted = await extractTextFromFile(file);
    if (extracted.trim()) parts.push(extracted.trim());
  }

  if (brief.videoBrief.trim()) {
    parts.push(
      [
        'VIDEO BRIEF (the user wrote this themselves — this is your single source of truth for what to make, on what platform, in what format, for what goal; do not assume anything not stated here):',
        brief.videoBrief.trim(),
      ].join('\n'),
    );
  }

  const contextLines = [
    `Client name: ${brief.clientName}`,
    `Product: ${brief.product}`,
    `Industry: ${brief.industry}`,
    `ICP: ${brief.icp}`,
    `Pain points: ${brief.keyPainPoints}`,
    `Brand colors: ${brief.brandColors}`,
    `Brand fonts: ${brief.brandFonts}`,
    `Visual preferences: ${brief.visualPreferences}`,
    `Editing style: ${brief.editingStyle}`,
    `Constraints: ${brief.constraints}`,
  ];

  if (!brief.videoBrief.trim()) {
    contextLines.push(`Additional context: ${sanitizePastedContext(brief.pastedContext)}`);
  }

  parts.push(
    contextLines
      .filter((line) => {
        const colon = line.indexOf(':');
        return colon < 0 || line.slice(colon + 1).trim().length > 0;
      })
      .join('\n'),
  );

  if (brief.briefSnapshot.trim()) parts.push(brief.briefSnapshot.trim());

  const brandBlock = formatBrandProfileForPrompt(brandProfile, projectTitle, brandNotes);
  if (brandBlock) parts.push(brandBlock);

  const combined = parts.map((item) => item.trim()).filter(Boolean).join('\n\n');
  if (!combined.trim()) {
    throw new FriendlyPipelineError('The active client does not have enough briefing context yet.');
  }
  return combined;
}

async function prepareReferenceImage(file: File): Promise<ReferenceImage> {
  const dataUrl = await fileToResizedDataUrl(file, 720, 0.82);
  return {
    id: crypto.randomUUID(),
    name: file.name,
    dataUrl,
    createdAt: new Date().toISOString(),
  };
}

function fileToResizedDataUrl(file: File, maxDimension: number, quality: number) {
  return new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const image = new Image();
      image.onload = () => {
        const scale = Math.min(1, maxDimension / Math.max(image.width, image.height));
        const width = Math.max(1, Math.round(image.width * scale));
        const height = Math.max(1, Math.round(image.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Spot could not prepare that reference image.'));
          return;
        }
        ctx.drawImage(image, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      image.onerror = () => reject(new Error('Spot could not read that reference image.'));
      image.src = typeof reader.result === 'string' ? reader.result : '';
    };
    reader.onerror = () => reject(new Error('Spot could not read that reference image.'));
    reader.readAsDataURL(file);
  });
}

function prepareOutputsForRun(current: ClientWorkspace['outputs'], startingStep: StepId) {
  const next = { ...current };
  const index = ['research', 'ideas', 'scripts', 'visuals', 'package'].indexOf(startingStep);

  if (startingStep === 'research') {
    delete next.extract;
    delete next.strategy;
    delete next.thinkingChain;
  }

  ['research', 'ideas', 'scripts', 'visuals', 'package'].slice(index).forEach((step) => {
    if (step === 'research') delete next.research;
    if (step === 'ideas') delete next.ideas;
    if (step === 'scripts') {
      delete next.script;
      delete next.scriptSeries;
    }
    if (step === 'visuals') delete next.visuals;
    if (step === 'package') delete next.package;
  });

  return next;
}

function preparePipelineForRun(current: PipelineState, startingStep: StepId): PipelineState {
  const next = { ...current };
  const order: StepId[] = ['research', 'ideas', 'scripts', 'visuals', 'package'];
  const index = order.indexOf(startingStep);
  order.slice(index).forEach((step) => {
    next[step] = { status: 'idle' };
  });
  return next;
}

function buildSourceDigest(brief: ProjectBrief, file: File | null) {
  return JSON.stringify({
    clientName: brief.clientName,
    product: brief.product,
    industry: brief.industry,
    platform: brief.videoBrief.trim() ? getVideoSpecsFromUserBrief(brief).targetPlatform : '',
    format: brief.videoBrief.trim() ? getVideoSpecsFromUserBrief(brief).videoFormat : '',
    targetLength: brief.videoBrief.trim() ? getVideoSpecsFromUserBrief(brief).targetLength : '',
    objective: brief.videoBrief.trim() ? getVideoSpecsFromUserBrief(brief).businessObjective : '',
    icp: brief.icp,
    painPoints: brief.keyPainPoints,
    brandColors: brief.brandColors,
    brandFonts: brief.brandFonts,
    visualPreferences: brief.visualPreferences,
    editingStyle: brief.editingStyle,
    constraints: brief.constraints,
    pastedContextLength: brief.pastedContext.length,
    fileName: file?.name ?? brief.briefFileMeta?.name ?? 'none',
    fileSize: file?.size ?? brief.briefFileMeta?.size ?? 0,
  });
}

function getErrorMessage(error: unknown) {
  if (error instanceof FriendlyPipelineError) {
    const detail = error.technicalMessage?.trim();
    if (detail && !error.publicMessage.includes(detail)) {
      return `${error.publicMessage} (${detail})`;
    }
    return error.publicMessage;
  }
  const raw = error instanceof Error ? error.message : String(error);
  const lower = raw.toLowerCase();
  if (/failed to fetch/i.test(raw)) {
    if (lower.includes('aborted') || lower.includes('timeout') || lower.includes('timed out')) {
      return 'This step timed out before the model finished. Rerun it — Ideas and scripts can take up to a couple of minutes.';
    }
    return 'Spot could not reach the AI API. Locally, run `npm run dev`. On Cloudflare, set OPENROUTER_API_KEY and redeploy (see CLOUDFLARE_MIGRATION.md).';
  }
  if (error instanceof Error) return error.message;
  return 'Spot hit something unexpected while working on this client.';
}

function getClientSnapshot(store: WorkspaceStore | null, chatId: string) {
  if (!store?.activeProjectId) return undefined;
  return getStudioSnapshot(store, store.activeProjectId, chatId);
}

function deriveClientHealth(pipeline: PipelineState) {
  if (Object.values(pipeline).some((step) => step.status === 'error')) return 'error';
  if (pipeline.package.status === 'success') return 'success';
  if (Object.values(pipeline).some((step) => step.status === 'running')) return 'running';
  return 'idle';
}

function deriveClientHealthLabel(pipeline: PipelineState) {
  const health = deriveClientHealth(pipeline);
  if (health === 'success') return 'Package ready';
  if (health === 'running') return 'Generating';
  if (health === 'error') return 'Needs attention';
  return 'Not started';
}

function deriveBriefAutofillFromText(text: string) {
  const clientName = captureHeadingValue(text, 'COMPANY NAME');
  const product = captureHeadingValue(text, 'WHAT DOES YOUR COMPANY DO?');
  const icp = captureHeadingValue(text, 'WHO IS YOUR TARGET CUSTOMER?');
  const painPoints = captureHeadingValue(text, "WHAT'S THE CORE PROBLEM YOUR CONTENT NEEDS TO SOLVE?");
  const objective = captureHeadingValue(text, 'WHAT ARE YOUR CONTENT GOALS FOR THE NEXT 90 DAYS?');
  const tone = captureHeadingValue(text, 'WHAT TONE ARE YOU GOING FOR?');

  return {
    clientName,
    product,
    icp,
    keyPainPoints: painPoints,
    businessObjective: inferObjectiveFromText(objective),
    industry: inferIndustryFromText(`${product} ${icp} ${text}`),
    visualPreferences: extractToneLead(tone),
    targetLength: inferTargetLengthFromText(text),
  };
}

function mergeBriefAutofill(brief: ProjectBrief, autofill: Partial<ProjectBrief>): ProjectBrief {
  return {
    ...brief,
    clientName: chooseAutoValue(brief.clientName, autofill.clientName),
    product: chooseAutoValue(brief.product, autofill.product),
    industry: chooseAutoValue(brief.industry, autofill.industry),
    icp: chooseAutoValue(brief.icp, autofill.icp),
    keyPainPoints: chooseAutoValue(brief.keyPainPoints, autofill.keyPainPoints),
    targetLength: chooseAutoValue(brief.targetLength, autofill.targetLength),
    businessObjective: chooseAutoValue(brief.businessObjective, autofill.businessObjective, true),
    visualPreferences: chooseAutoValue(brief.visualPreferences, autofill.visualPreferences),
  };
}

function mergeBriefWithExtract(
  brief: ProjectBrief,
  extract: {
    clientName: string;
    product: string;
    icp: string;
    businessObjective: string;
    keyPainPoints: string[];
    contentStylePreferences: string[];
    brandContext: string;
  },
): ProjectBrief {
  return {
    ...brief,
    clientName: chooseAutoValue(brief.clientName, extract.clientName),
    product: chooseAutoValue(brief.product, extract.product),
    industry: chooseAutoValue(brief.industry, inferIndustryFromText(extract.brandContext)),
    icp: chooseAutoValue(brief.icp, extract.icp),
    businessObjective: chooseAutoValue(brief.businessObjective, extract.businessObjective, true),
    keyPainPoints: chooseAutoValue(brief.keyPainPoints, extract.keyPainPoints.join(' | ')),
    visualPreferences: chooseAutoValue(brief.visualPreferences, extract.contentStylePreferences.join(' | ')),
  };
}

function chooseAutoValue(current: string, incoming: string | undefined, allowDefaultObjective = false) {
  const normalizedCurrent = current.trim();
  const normalizedIncoming = incoming?.trim() || '';
  if (!normalizedIncoming) return current;
  if (!normalizedCurrent) return normalizedIncoming;
  if (allowDefaultObjective && normalizedCurrent === DEFAULT_PROJECT_BRIEF.businessObjective) {
    return normalizedIncoming;
  }
  return current;
}

function extractWebsiteUrl(message: string): string | null {
  const withPrefix = message.match(/(?:website|url|site)\s*[:=]\s*(\S+)/i);
  if (withPrefix) return withPrefix[1];
  const bareUrl = message.match(/^(https?:\/\/\S+|(?:www\.)\S+|\S+\.[a-z]{2,}(?:\/\S*)?)\s*$/i);
  if (bareUrl) return bareUrl[1];
  return null;
}

function bestClientTitle(currentTitle: string, clientName: string) {
  const trimmedName = clientName.trim();
  if (!trimmedName) return currentTitle;
  if (!currentTitle.trim() || /^Client \d+$/i.test(currentTitle) || currentTitle === 'Untitled project') {
    return trimmedName;
  }
  return currentTitle;
}

function captureHeadingValue(text: string, heading: string) {
  const lines = text.split('\n');
  const headingIndex = lines.findIndex((line) => line.trim().toUpperCase() === heading);
  if (headingIndex === -1) return '';

  const collected: string[] = [];
  for (let index = headingIndex + 1; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!line) {
      if (collected.length) break;
      continue;
    }
    if (line === line.toUpperCase()) break;
    collected.push(line);
  }
  return collected.join(' ').trim();
}

function extractToneLead(value: string) {
  return value.split(/Words we like:/i)[0]?.trim() || value.trim();
}

function inferObjectiveFromText(value: string) {
  const normalized = value.toLowerCase();
  if (!normalized) return '';
  if (normalized.includes('demo') || normalized.includes('lead') || normalized.includes('pipeline')) return 'Leads';
  if (normalized.includes('sales') || normalized.includes('revenue')) return 'Sales';
  if (normalized.includes('awareness') || normalized.includes('reach')) return 'Awareness';
  return value.trim();
}

function inferTargetLengthFromText(value: string) {
  const normalized = value.toLowerCase();
  if (!normalized) return '';
  if (normalized.includes('15')) return '15 sec';
  if (normalized.includes('30')) return '30 sec';
  if (normalized.includes('45')) return '45 sec';
  if (normalized.includes('60') || normalized.includes('1 min')) return '60 sec';
  if (normalized.includes('90')) return '90 sec';
  if (normalized.includes('3 min')) return '3 min';
  if (normalized.includes('5 min')) return '5 min';
  if (normalized.includes('8 min')) return '8 min';
  if (normalized.includes('12 min')) return '12 min';
  return '';
}

function inferIndustryFromText(value: string) {
  const normalized = value.toLowerCase();
  if (normalized.includes('logistics')) return 'Logistics SaaS';
  if (normalized.includes('finance')) return 'Fintech';
  if (normalized.includes('healthcare')) return 'Healthcare SaaS';
  if (normalized.includes('operations')) return 'Operations software';
  if (normalized.includes('marketing')) return 'Marketing SaaS';
  if (normalized.includes('sales')) return 'Sales software';
  if (normalized.includes('hr')) return 'HR tech';
  if (normalized.includes('security')) return 'Cybersecurity';
  return '';
}

function humanize(value: string) {
  return value
    .replace(/[-_]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (match) => match.toUpperCase());
}

function stageLabel(stage: StepId) {
  if (stage === 'research') return 'Research';
  if (stage === 'ideas') return 'Ideas';
  if (stage === 'scripts') return 'Scripts';
  if (stage === 'visuals') return 'Visuals';
  return 'Package';
}
