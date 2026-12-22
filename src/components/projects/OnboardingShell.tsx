import { MutableRefObject } from 'react';
import {
  AssistantMessage,
  BrandColor,
  BrandProfile,
  BrandReviewPayload,
  ClarificationPayload,
  SpotProject,
  ThinkingPayload,
  WorkspaceStore,
} from '../../types';
import { DEFAULT_PROJECT_BRIEF } from '../../config';
import { BrandThinkingCard } from '../brand/BrandThinkingCard';
import { BrandClarificationCard } from '../brand/BrandClarificationCard';
import { BrandProfileReviewCard } from '../brand/BrandProfileReviewCard';
import { BrandNotesEditor } from '../brand/BrandNotesEditor';
import { BrandContextEditor } from './BrandContextEditor';
import { syncProjectChatsWithBrandProfile } from '../../lib/brandContext';
import SpotChatInput, { ChatInputSendData, SpotChatInputHandle } from '../ui/claude-style-chat-input';
import { ScrollArea } from '../ui/scroll-area';
import { finalizeBrandOnboarding, submitClarificationAnswer } from '../../lib/brandOnboarding';
import { cn } from '../../lib/utils';
import { ApiSetupBanner } from '../ui/ApiSetupBanner';
import type { SpotHealth } from '../../lib/spotHealth';

type OnboardingShellProps = {
  project: SpotProject;
  chatBottomRef: MutableRefObject<HTMLDivElement | null>;
  chatInputRef: MutableRefObject<SpotChatInputHandle | null>;
  isOnboardingRunning: boolean;
  spotHealth?: SpotHealth | null;
  onBack: () => void;
  backLabel?: string;
  mode?: 'setup' | 'brand';
  onSend: (data: ChatInputSendData) => void | Promise<void>;
  onComplete: () => void;
  updateProject: (updater: (project: SpotProject) => SpotProject) => void;
  storeRef: MutableRefObject<WorkspaceStore>;
};

export function OnboardingShell({
  project,
  chatBottomRef,
  chatInputRef,
  isOnboardingRunning,
  spotHealth = null,
  onBack,
  backLabel = '← All projects',
  mode = 'setup',
  onSend,
  onComplete,
  updateProject,
  storeRef,
}: OnboardingShellProps) {
  const empty = project.onboardingMessages.length <= 1;
  const isBrandReview = mode === 'brand';
  const allowInput = !isBrandReview && project.onboardingStatus !== 'complete';
  const historyMessages = isBrandReview
    ? project.onboardingMessages.filter((message) => message.kind !== 'brand_review')
    : project.onboardingMessages;

  return (
    <div className="flex min-h-full min-h-screen w-full flex-1 flex-col">
      <header className="flex shrink-0 items-center gap-4 border-b border-bg-300/80 bg-white/40 px-6 py-4 backdrop-blur-sm">
        <button type="button" onClick={onBack} className="text-sm text-text-300 hover:text-accent">
          {backLabel}
        </button>
        <span className="text-sm text-text-300">/{project.title}</span>
        <span
          className={cn(
            'rounded-full px-2 py-0.5 text-xs',
            isBrandReview
              ? 'bg-amber-500/15 text-amber-800'
              : 'bg-amber-500/15 text-amber-700',
          )}
        >
          {isBrandReview ? 'Brand context' : 'Brand setup'}
        </span>
      </header>
      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-5 py-5">
        <ApiSetupBanner health={spotHealth} className="mb-4 shrink-0" />
        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-5 pb-4">
            {isBrandReview ? <BrandContextEditor project={project} updateProject={updateProject} /> : null}
            {isBrandReview && historyMessages.length > 0 ? (
              <details className="rounded-2xl border border-bg-300/80 bg-white/50 px-4 py-3">
                <summary className="cursor-pointer text-sm font-medium text-text-300">
                  Onboarding history
                </summary>
                <div className="mt-4 flex flex-col gap-5">
                  {historyMessages.map((message) => (
                    <OnboardingMessage
                      key={message.id}
                      message={message}
                      project={project}
                      updateProject={updateProject}
                      storeRef={storeRef}
                      onComplete={onComplete}
                      readOnlyProfile
                    />
                  ))}
                </div>
              </details>
            ) : null}
            {isBrandReview ? (
              <BrandNotesEditor
                notes={project.brandNotes}
                onAddNote={(note) =>
                  updateProject((p) => ({ ...p, brandNotes: [note, ...p.brandNotes] }))
                }
                onDeleteNote={(id) =>
                  updateProject((p) => ({
                    ...p,
                    brandNotes: p.brandNotes.filter((n) => n.id !== id),
                  }))
                }
              />
            ) : null}
            {!isBrandReview && empty ? (
              <div className="flex min-h-[55vh] flex-col items-center justify-center text-center">
                <p className="text-xs font-semibold uppercase tracking-[0.22em] text-accent">Brand onboarding</p>
                <h2 className="mt-3 font-serif text-4xl text-text-100">Teach Spot your brand</h2>
                <p className="mt-3 max-w-2xl text-base leading-7 text-text-300">
                  Upload brand media, paste a website URL, or describe the business.
                </p>
              </div>
            ) : !isBrandReview ? (
              project.onboardingMessages.map((message) => (
                <OnboardingMessage
                  key={message.id}
                  message={message}
                  project={project}
                  updateProject={updateProject}
                  storeRef={storeRef}
                  onComplete={onComplete}
                />
              ))
            ) : null}
            <div ref={chatBottomRef} />
          </div>
        </ScrollArea>
        {allowInput ? (
          <div className="shrink-0 pt-3">
            <SpotChatInput
              ref={chatInputRef}
              onSendMessage={onSend}
              disabled={isOnboardingRunning}
              placeholder="Upload brand media, paste your website URL, or describe the business…"
            />
          </div>
        ) : null}
      </main>
    </div>
  );
}

function OnboardingMessage({
  message,
  project,
  updateProject,
  storeRef,
  onComplete,
  readOnlyProfile = false,
}: {
  message: AssistantMessage;
  project: SpotProject;
  updateProject: (updater: (project: SpotProject) => SpotProject) => void;
  storeRef: MutableRefObject<WorkspaceStore>;
  onComplete: () => void;
  readOnlyProfile?: boolean;
}) {
  if (message.kind === 'thinking' && message.payload) {
    return (
      <BrandThinkingCard
        payload={message.payload as ThinkingPayload}
        brandProfile={project.brandProfile}
      />
    );
  }

  if (message.kind === 'clarification' && message.payload) {
    const clarPayload = message.payload as ClarificationPayload;
    const answered = project.pendingClarifications.find((q) => q.id === clarPayload.question.id);
    return (
      <BrandClarificationCard
        question={answered ?? clarPayload.question}
        onAnswer={async (answer, otherText) => {
          updateProject((p) => ({
            ...p,
            pendingClarifications: p.pendingClarifications.map((q) =>
              q.id === clarPayload.question.id ? { ...q, answer, otherText } : q,
            ),
          }));
          const updatedStore: WorkspaceStore = {
            ...storeRef.current,
            projects: storeRef.current.projects.map((p) =>
              p.id === project.id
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
            projectId: project.id,
            store: updatedStore,
            questionId: clarPayload.question.id,
            answer,
            otherText,
          });
          if (next) {
            const nextClarMsg: AssistantMessage = {
              id: crypto.randomUUID(),
              role: 'assistant',
              content: '',
              createdAt: new Date().toISOString(),
              kind: 'clarification',
              payload: { question: next } satisfies ClarificationPayload,
            };
            updateProject((p) => ({
              ...p,
              onboardingMessages: [...p.onboardingMessages, nextClarMsg],
            }));
          } else {
            const finalProject = storeRef.current.projects.find((p) => p.id === project.id);
            if (finalProject?.brandProfile) {
              const { updatedProfile } = finalizeBrandOnboarding(
                finalProject.brandProfile,
                updatedStore.projects.find((p) => p.id === project.id)?.pendingClarifications ?? [],
                DEFAULT_PROJECT_BRIEF,
                project.title,
              );
              const reviewMsg: AssistantMessage = {
                id: crypto.randomUUID(),
                role: 'assistant',
                content: '',
                createdAt: new Date().toISOString(),
                kind: 'brand_review',
                payload: { profile: updatedProfile } satisfies BrandReviewPayload,
              };
              updateProject((p) =>
                syncProjectChatsWithBrandProfile({
                  ...p,
                  brandProfile: updatedProfile,
                  onboardingStatus: 'complete',
                  onboardingMessages: [...p.onboardingMessages, reviewMsg],
                }),
              );
              onComplete();
            }
          }
        }}
      />
    );
  }

  if (message.kind === 'brand_review' && message.payload && !readOnlyProfile) {
    const reviewPayload = message.payload as BrandReviewPayload;
    const liveProfile = project.brandProfile ?? reviewPayload.profile;
    const baseProfile = project.brandProfile ?? reviewPayload.profile;
    return (
      <BrandProfileReviewCard
        profile={liveProfile}
        inlineEdit
        onUpdateColors={(colors: BrandColor[]) => {
          updateProject((p) =>
            syncProjectChatsWithBrandProfile({
              ...p,
              brandProfile: { ...baseProfile, colors },
            }),
          );
        }}
        onUpdateField={(field, value) => {
          updateProject((p) =>
            syncProjectChatsWithBrandProfile({
              ...p,
              brandProfile: { ...(p.brandProfile ?? baseProfile), [field]: value },
            }),
          );
        }}
      />
    );
  }

  if (message.kind === 'brand_review' && readOnlyProfile) {
    return null;
  }

  return (
    <div className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}>
      <div
        className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm leading-7 ${
          message.role === 'user' ? 'bg-accent text-white' : 'border border-bg-300 bg-white text-text-200'
        }`}
      >
        {message.content}
      </div>
    </div>
  );
}
