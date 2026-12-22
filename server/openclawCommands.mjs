import { buildSpotAppUrl } from './openclawGateway.mjs';

const STEP_ORDER = ['research', 'ideas', 'scripts', 'visuals', 'package'];
const ACTIVITY_CAP = 100;

const DEFAULT_BRIEF = {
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

const INITIAL_PIPELINE = {
  research: { status: 'idle' },
  ideas: { status: 'idle' },
  scripts: { status: 'idle' },
  visuals: { status: 'idle' },
  package: { status: 'idle' },
};

function buildDeepLinkQuery(projectId, chatId, view = 'studio') {
  const params = new URLSearchParams();
  params.set('project', projectId);
  if (chatId) params.set('chat', chatId);
  params.set('view', view);
  return `?${params.toString()}`;
}

function hasUnanswered(questions) {
  return Array.isArray(questions) && questions.some((q) => q && !String(q.answer ?? '').trim());
}

function applyBrandProfileToBrief(brief, profile, projectTitle) {
  if (!profile) return brief;
  const colorString = Array.isArray(profile.colors)
    ? profile.colors.map((c) => c?.hex).filter(Boolean).join(', ')
    : '';
  const fontString = Array.isArray(profile.fonts) ? profile.fonts.join(', ') : '';
  const summaryBlock = [profile.summary, profile.whatTheyDo].filter(Boolean).join('\n');
  const pastedContext = brief.pastedContext?.trim()
    ? `${brief.pastedContext.trim()}\n\n${summaryBlock}`
    : summaryBlock;

  return {
    ...brief,
    clientName: brief.clientName?.trim() || projectTitle?.trim() || '',
    product: brief.product?.trim() || profile.whatTheyDo?.trim() || profile.summary?.trim() || '',
    brandColors: colorString || brief.brandColors,
    brandFonts: fontString || brief.brandFonts,
    icp: brief.icp || profile.audience || '',
    keyPainPoints: brief.keyPainPoints || profile.differentiators || '',
    visualPreferences: brief.visualPreferences || profile.visualStyle || '',
    pastedContext,
  };
}

function createProductionChat(project, title = 'Untitled video idea', seedMessage) {
  const now = new Date().toISOString();
  let brief = {
    ...DEFAULT_BRIEF,
    clientName: project.title === 'Untitled project' ? '' : project.title,
  };
  if (project.brandProfile) {
    brief = applyBrandProfileToBrief(brief, project.brandProfile, project.title);
  }
  if (seedMessage?.trim()) {
    brief = { ...brief, videoBrief: seedMessage.trim() };
  }

  const chatMessages = [
    {
      id: crypto.randomUUID(),
      role: 'assistant',
      content:
        "Hey! I'm Spot. Tell me what video we're making — platform, angle, or goal — and I'll help you build the strategy and production package.",
      createdAt: now,
      kind: 'engine_welcome',
    },
  ];

  if (seedMessage?.trim()) {
    chatMessages.push({
      id: crypto.randomUUID(),
      role: 'user',
      content: seedMessage.trim(),
      createdAt: now,
    });
  }

  return {
    id: crypto.randomUUID(),
    title,
    activeTab: 'overview',
    brief,
    pipeline: structuredClone(INITIAL_PIPELINE),
    outputs: {},
    chatMessages,
    visualMessages: [
      {
        id: crypto.randomUUID(),
        role: 'assistant',
        content:
          'Use the box below the thumbnail to request visual tweaks. Spot will keep this thread scoped to this chat only.',
        createdAt: now,
      },
    ],
    approvedOutputs: [],
    savedVariations: [],
    workspaceError: null,
    sourceDigest: '',
    updatedAt: now,
    pendingEngineClarifications: [],
  };
}

export function appendInboundActivity(store, { summary, ok, error, payload }) {
  const mode = store.openClawConnection?.mode ?? 'off';
  const entry = {
    id: crypto.randomUUID(),
    at: new Date().toISOString(),
    direction: 'inbound',
    mode,
    summary,
    payload,
    ok,
    error,
  };
  const prior = Array.isArray(store.openClawActivity) ? store.openClawActivity : [];
  return {
    ...store,
    openClawActivity: [entry, ...prior].slice(0, ACTIVITY_CAP),
  };
}

function findProject(store, { projectId, projectTitle }) {
  const projects = Array.isArray(store.projects) ? store.projects : [];
  if (projectId) {
    return projects.find((p) => p.id === projectId) ?? null;
  }
  if (projectTitle?.trim()) {
    const needle = projectTitle.trim().toLowerCase();
    return (
      projects.find((p) => p.title?.trim().toLowerCase() === needle) ??
      projects.find((p) => p.title?.trim().toLowerCase().includes(needle)) ??
      null
    );
  }
  return projects[0] ?? null;
}

function findChat(project, chatId) {
  if (!project?.chats) return null;
  if (chatId) return project.chats.find((c) => c.id === chatId) ?? null;
  return project.chats[0] ?? null;
}

function pipelineSummary(chat) {
  const pipeline = chat.pipeline ?? {};
  const steps = STEP_ORDER.map((id) => ({
    id,
    status: pipeline[id]?.status ?? 'idle',
  }));
  const running = steps.find((s) => s.status === 'running')?.id ?? null;
  const lastSuccess = [...steps].reverse().find((s) => s.status === 'success')?.id ?? null;
  return { steps, running, lastSuccess };
}

function pendingTasksForProject(project) {
  const tasks = [];
  if (hasUnanswered(project.pendingClarifications)) {
    tasks.push('Brand clarification needed');
  }
  if (project.onboardingStatus !== 'complete') {
    tasks.push('Brand onboarding incomplete');
  }
  return tasks;
}

function pendingTasksForChat(chat) {
  const tasks = [];
  if (hasUnanswered(chat.pendingEngineClarifications)) {
    tasks.push('Production clarification needed');
  }
  if (chat.workspaceError) {
    tasks.push(`Error: ${chat.workspaceError}`);
  }
  return tasks;
}

function cmdListProjects(store) {
  const projects = Array.isArray(store.projects) ? store.projects : [];
  return {
    ok: true,
    text: projects.length
      ? projects
          .map((p) => {
            const ready = p.onboardingStatus === 'complete';
            const chats = p.chats?.length ?? 0;
            return `• ${p.title} (${ready ? 'ready' : 'setup needed'}, ${chats} chat${chats === 1 ? '' : 's'}) [id: ${p.id}]`;
          })
          .join('\n')
      : 'No projects yet. Create one in Spot first.',
    data: {
      projects: projects.map((p) => ({
        id: p.id,
        title: p.title,
        onboardingStatus: p.onboardingStatus,
        chatCount: p.chats?.length ?? 0,
        ready: p.onboardingStatus === 'complete',
      })),
    },
  };
}

function cmdStatus(store, args) {
  const project = findProject(store, args);
  if (!project) {
    return { ok: false, error: 'No matching project. Use list_projects or pass projectId.' };
  }

  const lines = [`Project: ${project.title} (${project.onboardingStatus})`];
  const projectTasks = pendingTasksForProject(project);
  for (const t of projectTasks) lines.push(`  ⚠ ${t}`);

  const chats = project.chats ?? [];
  if (!chats.length) {
    lines.push('No video chats yet.');
  }

  for (const chat of chats) {
    const { steps, running, lastSuccess } = pipelineSummary(chat);
    const stepText = steps.map((s) => `${s.id}:${s.status}`).join(', ');
    lines.push(`\nChat: ${chat.title} [${chat.id}]`);
    lines.push(`  Pipeline: ${stepText}`);
    if (running) lines.push(`  Running: ${running}`);
    if (lastSuccess) lines.push(`  Last complete: ${lastSuccess}`);
    for (const t of pendingTasksForChat(chat)) lines.push(`  ⚠ ${t}`);
    lines.push(`  Open: ${buildSpotAppUrl(buildDeepLinkQuery(project.id, chat.id))}`);
  }

  return {
    ok: true,
    text: lines.join('\n'),
    data: {
      projectId: project.id,
      projectTitle: project.title,
      chats: chats.map((chat) => ({
        id: chat.id,
        title: chat.title,
        pipeline: pipelineSummary(chat),
        pending: pendingTasksForChat(chat),
        url: buildSpotAppUrl(buildDeepLinkQuery(project.id, chat.id)),
      })),
    },
  };
}

function cmdOpenChat(store, args) {
  const project = findProject(store, args);
  if (!project) {
    return { ok: false, error: 'Project not found.' };
  }
  const chat = findChat(project, args.chatId);
  if (!chat) {
    return { ok: false, error: 'Chat not found on that project.' };
  }

  const url = buildSpotAppUrl(buildDeepLinkQuery(project.id, chat.id));
  return {
    ok: true,
    text: `Open ${project.title} → ${chat.title}:\n${url}`,
    data: { projectId: project.id, chatId: chat.id, url },
  };
}

function cmdCreateChat(store, args) {
  const project = findProject(store, args);
  if (!project) {
    return { ok: false, error: 'Project not found.' };
  }
  if (project.onboardingStatus !== 'complete') {
    return {
      ok: false,
      error: `Brand setup is not complete for "${project.title}". Finish onboarding in Spot first.`,
    };
  }

  const seed = typeof args.seedMessage === 'string' ? args.seedMessage : '';
  const title =
    typeof args.title === 'string' && args.title.trim()
      ? args.title.trim().slice(0, 120)
      : seed.trim()
        ? seed.trim().slice(0, 60) + (seed.length > 60 ? '…' : '')
        : 'Untitled video idea';

  const chat = createProductionChat(project, title, seed);
  const projects = store.projects.map((p) =>
    p.id === project.id
      ? { ...p, chats: [chat, ...(p.chats ?? [])], updatedAt: new Date().toISOString() }
      : p,
  );

  const nextStore = {
    ...store,
    projects,
    activeProjectId: project.id,
    activeChatId: chat.id,
    appView: 'studio',
  };

  const url = buildSpotAppUrl(buildDeepLinkQuery(project.id, chat.id));
  return {
    ok: true,
    text: `Created chat "${chat.title}" under ${project.title}.\nOpen in Spot: ${url}`,
    data: { projectId: project.id, chatId: chat.id, chatTitle: chat.title, url },
    store: nextStore,
  };
}

function isConfirmed(args) {
  return args.confirmed === true || args.confirm === true;
}

function toStudioClient(project, chat) {
  return {
    ...chat,
    models: project.models,
    referenceImages: project.referenceImages ?? [],
    brandNotes: project.brandNotes ?? [],
    onboardingStatus: project.onboardingStatus,
    brandProfile: project.brandProfile,
    onboardingSources: project.onboardingSources,
    onboardingThinkingLog: project.onboardingThinkingLog ?? [],
    pendingClarifications: project.pendingClarifications ?? [],
  };
}

function getStageReadiness(client, stage) {
  const hasFoundation = Boolean(
    client.outputs?.extract &&
      client.outputs?.strategy &&
      client.outputs?.research &&
      client.outputs?.thinkingChain,
  );
  const brief = client.brief ?? {};
  const hasBriefContext = Boolean(
    String(brief.briefSnapshot ?? '').trim() ||
      String(brief.pastedContext ?? '').trim() ||
      String(brief.clientName ?? '').trim() ||
      String(brief.product ?? '').trim() ||
      brief.briefFileMeta,
  );

  if (stage === 'research') {
    return hasBriefContext
      ? { ready: true }
      : { ready: false, message: 'Add a brief or client context before running research.' };
  }
  if (stage === 'ideas') {
    return hasFoundation
      ? { ready: true }
      : { ready: false, message: 'Run research first before generating ideas.' };
  }
  if (stage === 'scripts') {
    if (!hasFoundation) return { ready: false, message: 'Run research first before scripts.' };
    if (!client.outputs?.ideas) return { ready: false, message: 'Generate or select an idea first.' };
    return { ready: true };
  }
  if (stage === 'visuals') {
    if (!client.outputs?.strategy) return { ready: false, message: 'Run research first before visuals.' };
    if (!client.outputs?.script) return { ready: false, message: 'Generate the script before visuals.' };
    return { ready: true };
  }
  if (!hasFoundation && !client.outputs?.script && !client.outputs?.visuals && !client.outputs?.ideas) {
    return { ready: false, message: 'Run research first before packaging.' };
  }
  return { ready: true };
}

function updateChatInStore(store, projectId, chatId, updater) {
  return {
    ...store,
    projects: store.projects.map((project) =>
      project.id === projectId
        ? {
            ...project,
            chats: project.chats.map((chat) =>
              chat.id === chatId ? updater(chat) : chat,
            ),
          }
        : project,
    ),
  };
}

function buildApprovedSnapshot(client) {
  return {
    id: crypto.randomUUID(),
    createdAt: new Date().toISOString(),
    strategySummary:
      client.outputs?.thinkingChain?.strategySummary ||
      client.outputs?.strategy?.rationale ||
      'Approved strategy snapshot',
    scriptTitle: client.outputs?.script?.scriptTitle || 'Untitled script',
    scriptHook: client.outputs?.script?.hook || '',
    thumbnailConcept: client.outputs?.visuals?.thumbnailConcept,
  };
}

function cmdRunStage(store, args) {
  const project = findProject(store, args);
  if (!project) return { ok: false, error: 'Project not found.' };
  const chat = findChat(project, args.chatId);
  if (!chat) return { ok: false, error: 'Chat not found.' };

  const stage = typeof args.stage === 'string' ? args.stage.trim() : '';
  if (!STEP_ORDER.includes(stage)) {
    return { ok: false, error: `Invalid stage. Use one of: ${STEP_ORDER.join(', ')}` };
  }

  if (chat.pipeline?.[stage]?.status === 'running') {
    return { ok: false, error: `${stage} is already running on this chat.` };
  }

  const client = toStudioClient(project, chat);
  const readiness = getStageReadiness(client, stage);
  if (!readiness.ready) {
    return { ok: false, error: readiness.message ?? 'Stage not ready.' };
  }

  if (!isConfirmed(args)) {
    return {
      ok: true,
      requiresConfirmation: true,
      text: [
        `Queue "${stage}" for "${chat.title}" (${project.title})?`,
        'This runs Spot AI pipeline work and may take 1–3 minutes.',
        'Requires the Spot app to be open (or reopen it) to execute.',
        'Call again with args.confirmed set to true to proceed.',
      ].join('\n'),
      data: {
        command: 'run_stage',
        stage,
        projectId: project.id,
        chatId: chat.id,
        confirmArgs: { ...args, confirmed: true },
      },
    };
  }

  const pending = {
    id: crypto.randomUUID(),
    type: 'run_stage',
    stage,
    requestedAt: new Date().toISOString(),
  };

  let nextStore = updateChatInStore(store, project.id, chat.id, (c) => ({
    ...c,
    openClawPending: pending,
    activeTab: stage,
  }));
  nextStore = {
    ...nextStore,
    activeProjectId: project.id,
    activeChatId: chat.id,
    appView: 'studio',
  };

  const url = buildSpotAppUrl(buildDeepLinkQuery(project.id, chat.id));
  return {
    ok: true,
    text: [
      `Queued "${stage}" for "${chat.title}".`,
      'Keep Spot open (or reopen it) — the stage will start automatically.',
      `Studio: ${url}`,
    ].join('\n'),
    data: { pending, projectId: project.id, chatId: chat.id, url },
    store: nextStore,
  };
}

function cmdApproveOutput(store, args) {
  const project = findProject(store, args);
  if (!project) return { ok: false, error: 'Project not found.' };
  const chat = findChat(project, args.chatId);
  if (!chat) return { ok: false, error: 'Chat not found.' };

  const artifact = args.artifact === 'idea' ? 'idea' : 'package';
  const client = toStudioClient(project, chat);

  if (artifact === 'package') {
    if (chat.pipeline?.package?.status !== 'success') {
      return { ok: false, error: 'Package stage is not complete yet — cannot approve.' };
    }

    if (!isConfirmed(args)) {
      return {
        ok: true,
        requiresConfirmation: true,
        text: `Approve the production package for "${chat.title}"? Call again with confirmed: true.`,
        data: {
          command: 'approve_output',
          artifact: 'package',
          projectId: project.id,
          chatId: chat.id,
          confirmArgs: { ...args, confirmed: true, artifact: 'package' },
        },
      };
    }

    const snap = buildApprovedSnapshot(client);
    const nextStore = updateChatInStore(store, project.id, chat.id, (c) => ({
      ...c,
      approvedOutputs: [
        snap,
        ...(c.approvedOutputs ?? []).filter(
          (item) => item.scriptTitle !== snap.scriptTitle,
        ),
      ].slice(0, 5),
      openClawPending: null,
    }));

    return {
      ok: true,
      text: `Approved package output for "${chat.title}".`,
      data: { artifact: 'package', chatId: chat.id },
      store: nextStore,
    };
  }

  const ideas = chat.outputs?.ideas?.ideas ?? [];
  if (!ideas.length) {
    return { ok: false, error: 'No ideas to select. Run the ideas stage first.' };
  }

  let ideaId = typeof args.ideaId === 'string' ? args.ideaId : '';
  if (!ideaId && typeof args.ideaIndex === 'number') {
    const idx = Math.max(0, Math.min(ideas.length - 1, Math.floor(args.ideaIndex)));
    ideaId = ideas[idx]?.id ?? '';
  }
  if (!ideaId) {
    ideaId = ideas[0]?.id ?? '';
  }
  const idea = ideas.find((i) => i.id === ideaId);
  if (!idea) {
    return { ok: false, error: 'Idea not found. Pass ideaId or ideaIndex (0-based).' };
  }

  if (!isConfirmed(args)) {
    return {
      ok: true,
      requiresConfirmation: true,
      text: `Select idea "${idea.title}" for "${chat.title}"? Call again with confirmed: true.`,
      data: {
        command: 'approve_output',
        artifact: 'idea',
        ideaId: idea.id,
        confirmArgs: { ...args, confirmed: true, artifact: 'idea', ideaId: idea.id },
      },
    };
  }

  const nextStore = updateChatInStore(store, project.id, chat.id, (c) => ({
    ...c,
    outputs: c.outputs?.ideas
      ? {
          ...c.outputs,
          ideas: { ...c.outputs.ideas, selectedIdeaId: idea.id },
        }
      : c.outputs,
    openClawPending: null,
  }));

  return {
    ok: true,
    text: `Selected idea "${idea.title}" for "${chat.title}".`,
    data: { artifact: 'idea', ideaId: idea.id, chatTitle: chat.title },
    store: nextStore,
  };
}

function cmdDigest(store) {
  const lines = ['Spot weekly digest', `Generated ${new Date().toLocaleString()}`, ''];
  const projects = Array.isArray(store.projects) ? store.projects : [];

  if (!projects.length) {
    return { ok: true, text: 'No Spot projects yet.', data: { projects: [] } };
  }

  for (const project of projects) {
    lines.push(`## ${project.title} (${project.onboardingStatus})`);
    for (const t of pendingTasksForProject(project)) lines.push(`- ${t}`);
    for (const chat of project.chats ?? []) {
      const { running, lastSuccess } = pipelineSummary(chat);
      lines.push(`- Chat: ${chat.title} — running: ${running ?? 'none'}, last done: ${lastSuccess ?? 'none'}`);
      for (const t of pendingTasksForChat(chat)) lines.push(`  - ${t}`);
    }
    lines.push('');
  }

  return {
    ok: true,
    text: lines.join('\n'),
    data: { projectCount: projects.length },
  };
}

export function executeOpenClawCommand(store, body) {
  const command = typeof body?.command === 'string' ? body.command.trim() : '';
  const args = body?.args && typeof body.args === 'object' ? body.args : {};

  switch (command) {
    case 'list_projects':
      return cmdListProjects(store);
    case 'status':
      return cmdStatus(store, args);
    case 'open_chat':
      return cmdOpenChat(store, args);
    case 'create_chat':
      return cmdCreateChat(store, args);
    case 'run_stage':
      return cmdRunStage(store, args);
    case 'approve_output':
      return cmdApproveOutput(store, args);
    case 'digest':
      return cmdDigest(store);
    default:
      return {
        ok: false,
        error: `Unknown command "${command}". Supported: list_projects, status, open_chat, create_chat, run_stage, approve_output, digest.`,
      };
  }
}

export function verifyCommandSecret(store, token) {
  if (store?.openClawConnection?.mode !== 'live') {
    return 'OpenClaw is off in Spot. Turn it on under OpenClaw settings.';
  }
  const expected = store?.openClawConnection?.spotCommandSecret?.trim();
  if (!expected) {
    return 'OpenClaw command secret is not set. Open Spot → OpenClaw settings and turn the integration on.';
  }
  if (!token?.trim() || token.trim() !== expected) {
    return 'Invalid Spot command secret.';
  }
  return null;
}
